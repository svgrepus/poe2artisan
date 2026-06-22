import { priceCheck, currencyRate, type TradeQuery } from "./tradeLive.js";

/**
 * Valuation + flip detection from live-trade COMPARABLES.
 * - valueItem: what a (crafted) item would sell for = cheapest comparable + median, normalized to exalted/div.
 * - findFlips: within a tight item profile, listings priced FAR below the typical price = mispriced -> flip.
 */

async function unitInExalted(
  league: string,
  currency: string,
  cache: Map<string, number | null>,
): Promise<number | null> {
  if (currency === "exalted") return 1;
  if (cache.has(currency)) return cache.get(currency)!;
  let price: number | null = null;
  try {
    const r = await currencyRate(league, currency, "exalted", 10);
    price = r.medianRate ?? r.bestRate;
  } catch {
    price = null;
  }
  cache.set(currency, price);
  return price;
}

export interface PricedListing {
  exalted: number;
  price: string | null;
  name: string;
  ilvl?: number;
  corrupted: boolean;
  mods?: string[];
  account?: string;
}

interface NormalizedSearch {
  totalListings: number;
  exPerDivine: number | null;
  priced: PricedListing[]; // sorted cheapest-first, in exalted
  warnings: string[];
}

/** Shared core: search comparables, normalize every listing's price to exalted, sort cheapest-first. */
async function normalize(league: string, query: TradeQuery, sampleSize: number): Promise<NormalizedSearch> {
  const pc = await priceCheck(league, query, Math.min(sampleSize, 10));
  const cache = new Map<string, number | null>();
  const exPerDivine = await unitInExalted(league, "divine", cache);
  const warnings: string[] = [];
  const priced: PricedListing[] = [];
  for (const l of pc.listings) {
    if (l.amount == null || !l.currency) continue;
    const unit = await unitInExalted(league, l.currency, cache);
    if (unit == null) {
      warnings.push(`Could not price currency "${l.currency}" — listing skipped.`);
      continue;
    }
    priced.push({
      exalted: l.amount * unit,
      price: l.price,
      name: l.name,
      ilvl: l.ilvl,
      corrupted: l.corrupted,
      mods: l.mods,
      account: l.account,
    });
  }
  priced.sort((a, b) => a.exalted - b.exalted);
  if (exPerDivine == null) warnings.push("Could not fetch divine rate — divine figures unavailable.");
  return { totalListings: pc.totalListings, exPerDivine, priced, warnings };
}

const round1 = (n: number) => Math.round(n * 10) / 10;

// ----- value_item -----

export interface ValueItemResult {
  league: string;
  liquidity: number;
  sampled: number;
  cheapest: { exalted: number; divines: number | null } | null;
  median: { exalted: number; divines: number | null } | null;
  listings: Array<{ exalted: number; price: string | null; name: string; ilvl?: number; corrupted: boolean }>;
  warnings: string[];
}

export async function valueItem(league: string, query: TradeQuery, sampleSize = 10): Promise<ValueItemResult> {
  const { totalListings, exPerDivine, priced, warnings } = await normalize(league, query, sampleSize);
  const toDiv = (ex: number | null) => (ex != null && exPerDivine ? ex / exPerDivine : null);
  const vals = priced.map((p) => p.exalted);
  const cheapest = vals[0] ?? null;
  const median = vals.length ? vals[Math.floor(vals.length / 2)] : null;

  if (totalListings === 0) warnings.push("No comparable listings — item rare/unpriced or query too strict.");
  else if (totalListings < 5) warnings.push(`Thin market (${totalListings} listings) — estimate unreliable.`);

  return {
    league,
    liquidity: totalListings,
    sampled: priced.length,
    cheapest: cheapest == null ? null : { exalted: round1(cheapest), divines: toDiv(cheapest) },
    median: median == null ? null : { exalted: round1(median), divines: toDiv(median) },
    listings: priced.map((p) => ({ exalted: round1(p.exalted), price: p.price, name: p.name, ilvl: p.ilvl, corrupted: p.corrupted })),
    warnings,
  };
}

// ----- price_drivers (marginal analysis) -----

/** Cheapest listing for a query, normalized to exalted (the price FLOOR). */
async function floorExalted(league: string, query: TradeQuery): Promise<{ exalted: number | null; listings: number }> {
  const { totalListings, priced } = await normalize(league, query, 3);
  return { exalted: priced[0]?.exalted ?? null, listings: totalListings };
}

export interface NamedStat {
  id: string;
  min?: number;
  max?: number;
  label: string; // human label for reporting
}

export interface PriceDriversResult {
  league: string;
  /** Floor with ALL mods required. */
  loadedFloor: { exalted: number | null; divines: number | null; listings: number };
  /** Floor of the raw base (no mod filters) — roughly what the base costs to buy. */
  baseFloor: { exalted: number | null; divines: number | null; listings: number };
  /** Per-mod marginal analysis (leave-one-out): how much the floor DROPS when this mod is removed. */
  drivers: Array<{
    label: string;
    floorWithoutExalted: number | null;
    floorWithoutListings: number;
    marginalExalted: number | null; // loadedFloor - floorWithout (value this mod adds)
    marginalDivines: number | null;
  }>;
  warnings: string[];
}

/**
 * Marginal price analysis: which mods actually DRIVE an item's price. Searches the floor with all mods,
 * then leaves each mod out one at a time. The mod whose removal drops the floor most is the value driver.
 * Mods with ~zero marginal value are not worth crafting/paying for. Also reports the raw base floor.
 */
export async function priceDrivers(
  league: string,
  baseQuery: { type?: string; name?: string; category?: string; status?: TradeQuery["status"] },
  stats: NamedStat[],
): Promise<PriceDriversResult> {
  const toStat = (s: NamedStat) => ({ id: s.id, min: s.min, max: s.max });
  const all = stats.map(toStat);

  const loaded = await floorExalted(league, { ...baseQuery, stats: all });
  const base = await floorExalted(league, { ...baseQuery });

  // divine anchor (reuse currencyRate)
  let exPerDivine: number | null = null;
  try {
    const r = await currencyRate(league, "divine", "exalted", 10);
    exPerDivine = r.medianRate ?? r.bestRate;
  } catch {
    exPerDivine = null;
  }
  const toDiv = (ex: number | null) => (ex != null && exPerDivine ? ex / exPerDivine : null);

  const drivers: PriceDriversResult["drivers"] = [];
  for (let i = 0; i < stats.length; i++) {
    const without = all.filter((_, j) => j !== i);
    const f = await floorExalted(league, { ...baseQuery, stats: without });
    const marginal = loaded.exalted != null && f.exalted != null ? loaded.exalted - f.exalted : null;
    drivers.push({
      label: stats[i].label,
      floorWithoutExalted: f.exalted,
      floorWithoutListings: f.listings,
      marginalExalted: marginal,
      marginalDivines: toDiv(marginal),
    });
  }
  drivers.sort((a, b) => (b.marginalExalted ?? -1) - (a.marginalExalted ?? -1));

  const warnings = ["Floors are LISTED prices, not sold prices — a high floor can be a seller asking too much. Cross-check liquidity."];
  if ((loaded.listings ?? 0) < 5) warnings.push(`Loaded profile has only ${loaded.listings} listings — thin, unreliable.`);

  return {
    league,
    loadedFloor: { exalted: loaded.exalted, divines: toDiv(loaded.exalted), listings: loaded.listings },
    baseFloor: { exalted: base.exalted, divines: toDiv(base.exalted), listings: base.listings },
    drivers,
    warnings,
  };
}

// ----- breakpoint scanner -----

export interface BreakpointResult {
  label: string;
  category: string;
  statId: string;
  buyTier: number;
  buyFloorDivines: number | null;
  sellFloorDivines: number | null;
  gapMultiple: number | null;
  sellLiquidity: number;
  score: number; // gap x capped-liquidity, for ranking
}

/**
 * Built-in preset: the validated amulet skill-level family (the only clean breakpoint craft found across
 * an exhaustive 2026-06-18 sweep). One call rescans all four members + the high-budget +4->+5 tier.
 */
export const PRESET_AMULET_SKILLS: Array<{ label: string; category: string; statId: string; buyTier: number }> = [
  { label: "amulet melee +3->4", category: "accessory.amulet", statId: "explicit.stat_9187492", buyTier: 3 },
  { label: "amulet projectile +3->4", category: "accessory.amulet", statId: "explicit.stat_1202301673", buyTier: 3 },
  { label: "amulet spell +3->4", category: "accessory.amulet", statId: "explicit.stat_124131830", buyTier: 3 },
  { label: "amulet minion +3->4", category: "accessory.amulet", statId: "explicit.stat_2162097452", buyTier: 3 },
  { label: "amulet melee +4->5", category: "accessory.amulet", statId: "explicit.stat_9187492", buyTier: 4 },
  { label: "amulet spell +4->5", category: "accessory.amulet", statId: "explicit.stat_124131830", buyTier: 4 },
];

/**
 * Breakpoint scanner: for each (category, mod, tier), price an item at exactly +tier (the cheap base)
 * vs +(tier+1) (the sale). A big gap = a craft: buy +N cheap, cross the breakpoint, sell +N+1.
 * This is the automated version of the manual hunt that found the amulet skill-level family.
 */
export async function scanBreakpoints(
  league: string,
  candidates: Array<{ label: string; category: string; statId: string; buyTier: number }>,
): Promise<BreakpointResult[]> {
  const out: BreakpointResult[] = [];
  for (const c of candidates) {
    try {
      const buy = await valueItem(league, { category: c.category, corrupted: false, stats: [{ id: c.statId, min: c.buyTier, max: c.buyTier }] }, 2);
      const sell = await valueItem(league, { category: c.category, corrupted: false, stats: [{ id: c.statId, min: c.buyTier + 1 }] }, 2);
      const b = buy.cheapest?.divines ?? null;
      const s = sell.cheapest?.divines ?? null;
      const gap = b != null && s != null && b > 0 ? s / b : null;
      out.push({
        label: c.label, category: c.category, statId: c.statId, buyTier: c.buyTier,
        buyFloorDivines: b, sellFloorDivines: s, gapMultiple: gap,
        sellLiquidity: sell.liquidity, score: (gap ?? 0) * Math.min(sell.liquidity, 500),
      });
    } catch {
      out.push({ label: c.label, category: c.category, statId: c.statId, buyTier: c.buyTier, buyFloorDivines: null, sellFloorDivines: null, gapMultiple: null, sellLiquidity: 0, score: 0 });
    }
  }
  return out.sort((a, b) => b.score - a.score);
}

// ----- find_flips -----

export interface Flip {
  listedExalted: number;
  listedDivines: number | null;
  fairExalted: number;
  estProfitExalted: number;
  estProfitDivines: number | null;
  roi: number; // fair / listed
  name: string;
  ilvl?: number;
  corrupted: boolean;
  modCount: number;
  /** True if this listing has fewer mods than the profile's typical — likely fairly priced, not a flip. */
  fewerModsThanTypical: boolean;
  mods?: string[];
  account?: string;
  rawPrice: string | null;
}

export interface FindFlipsResult {
  league: string;
  liquidity: number;
  sampled: number;
  /** Typical price of this item profile (median of the sampled comparables), in exalted. */
  fairExalted: number | null;
  fairDivines: number | null;
  minRoi: number;
  flips: Flip[];
  warnings: string[];
}

/**
 * Find underpriced listings within an item PROFILE (so listings are comparable). A listing priced at or
 * below fair/minRoi is flagged as a flip. Returns each flip's mods so the caller can verify it's genuinely
 * comparable (not cheap due to a missing mod, low roll, or corruption).
 */
export async function findFlips(
  league: string,
  query: TradeQuery,
  minRoi: number,
  sampleSize = 10,
): Promise<FindFlipsResult> {
  const { totalListings, exPerDivine, priced, warnings } = await normalize(league, query, sampleSize);
  const toDiv = (ex: number | null) => (ex != null && exPerDivine ? ex / exPerDivine : null);

  if (priced.length < 3) {
    warnings.push(`Only ${priced.length} priced comparables — too few to judge a fair price. Loosen the profile.`);
    return { league, liquidity: totalListings, sampled: priced.length, fairExalted: null, fairDivines: null, minRoi, flips: [], warnings };
  }

  const vals = priced.map((p) => p.exalted);
  const fair = vals[Math.floor(vals.length / 2)]; // median of comparables = typical price
  const modCounts = priced.map((p) => p.mods?.length ?? 0).sort((a, b) => a - b);
  const typicalMods = modCounts[Math.floor(modCounts.length / 2)]; // median mod count

  const flips: Flip[] = priced
    .filter((p) => p.exalted > 0 && fair / p.exalted >= minRoi)
    .map((p) => {
      const modCount = p.mods?.length ?? 0;
      return {
        listedExalted: round1(p.exalted),
        listedDivines: toDiv(p.exalted),
        fairExalted: round1(fair),
        estProfitExalted: round1(fair - p.exalted),
        estProfitDivines: toDiv(fair - p.exalted),
        roi: round1(fair / p.exalted),
        name: p.name,
        ilvl: p.ilvl,
        corrupted: p.corrupted,
        modCount,
        fewerModsThanTypical: modCount < typicalMods,
        mods: p.mods,
        account: p.account,
        rawPrice: p.price,
      };
    })
    .sort((a, b) => b.roi - a.roi);

  if (totalListings < 5) warnings.push(`Thin market (${totalListings}) — fair price unreliable.`);
  if (!flips.length) warnings.push("No underpriced outliers — prices are consistent for this profile (efficient market).");
  warnings.push("VERIFY each flip's mods before buying: cheap can mean a worse roll, missing mod, or corruption — not always a mispricing. Resale is not guaranteed.");

  return { league, liquidity: totalListings, sampled: priced.length, fairExalted: round1(fair), fairDivines: toDiv(fair), minRoi, flips, warnings };
}
