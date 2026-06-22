import { POESESSID, REALM, TRADE_BASE } from "../config.js";
import { RateLimiter } from "./rateLimiter.js";

/**
 * Live (authenticated) trade client. READ-ONLY: it searches and reads listings; it never whispers,
 * lists, or trades. Two-step like the website: POST /search -> ids, then GET /fetch -> listing data.
 * All requests pass through one shared, header-aware RateLimiter.
 */

const BROWSER_UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36";

export const limiter = new RateLimiter();

function authHeaders(post: boolean): Record<string, string> {
  const h: Record<string, string> = {
    "User-Agent": BROWSER_UA,
    Accept: "*/*",
    Origin: "https://www.pathofexile.com",
    Referer: "https://www.pathofexile.com/trade2",
    "X-Requested-With": "XMLHttpRequest",
    Cookie: `POESESSID=${POESESSID}`,
  };
  if (post) h["Content-Type"] = "application/json";
  return h;
}

async function api<T>(url: string, init: RequestInit = {}): Promise<T> {
  if (!POESESSID) {
    throw new Error("POESESSID is not set. Add it to .env to use live trade tools.");
  }
  await limiter.acquire();
  const res = await fetch(url, {
    ...init,
    headers: { ...authHeaders(init.method === "POST"), ...(init.headers as object) },
  });
  limiter.update(res.headers);
  if (res.status === 429) {
    const retry = Number(res.headers.get("retry-after") ?? 10);
    limiter.block(retry + 1);
    throw new Error(`Rate limited by trade API; backing off ${retry}s. Try again shortly.`);
  }
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`${init.method ?? "GET"} ${url} -> ${res.status} ${res.statusText} ${body.slice(0, 200)}`);
  }
  return res.json() as Promise<T>;
}

export interface StatFilter {
  id: string; // trade stat id, e.g. "explicit.stat_124131830"
  min?: number;
  max?: number;
}
/** Advanced stat group: count (>= N of these present) or weight (weighted sum >= min). */
export interface StatGroup {
  type: "and" | "count" | "weight";
  /** count: min number of matching filters. weight: min weighted sum. */
  min?: number;
  filters: Array<{ id: string; min?: number; max?: number; weight?: number }>;
}

export interface TradeQuery {
  type?: string; // base type, e.g. "Gold Amulet"
  name?: string; // unique name
  term?: string; // free-text search
  stats?: StatFilter[]; // simple ANDed exact filters (incl. pseudo.* total stats)
  /** Advanced groups: count-of / weighted-sum (how the market actually values multi-mod gear). */
  statGroups?: StatGroup[];
  /** "securable" = Instant Buyout (the real buyable price — DEFAULT). "online"/"onlineleague" = In Person. */
  status?: "securable" | "online" | "onlineleague" | "any";
  /** Only listings priced at least this much, in `priceCurrency` (default divine). For high-end discovery. */
  minPrice?: number;
  /** Only listings priced at most this much (price band when combined with minPrice). */
  maxPrice?: number;
  priceCurrency?: string; // e.g. "divine", "exalted"
  /** Sort direction by price (default asc). */
  sort?: "asc" | "desc";
  /** Item category, e.g. "weapon.wand", "weapon.sceptre", "armour.focus", "accessory.amulet". */
  category?: string;
  /** Rarity filter: "normal","magic","rare","unique","nonunique". A craftable BASE is usually "magic". */
  rarity?: string;
  /** Filter on corruption. Set false to EXCLUDE corrupted items (required for a craftable base). */
  corrupted?: boolean;
  /** Filter on sanctified. Set false to exclude sanctified (locked) items. */
  sanctified?: boolean;
}

interface SearchResponse {
  id: string;
  total?: number;
  result: string[];
}

export async function search(league: string, q: TradeQuery): Promise<SearchResponse> {
  // Default to "securable" (Instant Buyout) so prices reflect what you can ACTUALLY buy now, not stale/AFK listings.
  const query: Record<string, unknown> = { status: { option: q.status ?? "securable" } };
  if (q.type) query.type = q.type;
  if (q.name) query.name = q.name;
  if (q.term) query.term = q.term;
  const groups: unknown[] = [];
  if (q.stats?.length) {
    groups.push({ type: "and", filters: q.stats.map((s) => ({ id: s.id, value: { min: s.min, max: s.max } })) });
  }
  for (const g of q.statGroups ?? []) {
    // trade2 uses "weight2" for weighted-sum groups; "count" for count-of.
    const type = g.type === "weight" ? "weight2" : g.type;
    groups.push({
      type,
      value: g.min != null ? { min: g.min } : undefined,
      filters: g.filters.map((f) =>
        g.type === "weight"
          ? { id: f.id, value: { weight: f.weight ?? 1 } }
          : { id: f.id, value: { min: f.min, max: f.max } },
      ),
    });
  }
  if (groups.length) query.stats = groups;
  const filters: Record<string, unknown> = {};
  if (q.minPrice != null || q.maxPrice != null) {
    const price: Record<string, unknown> = { option: q.priceCurrency ?? "divine" };
    if (q.minPrice != null) price.min = q.minPrice;
    if (q.maxPrice != null) price.max = q.maxPrice;
    filters.trade_filters = { filters: { price } };
  }
  if (q.category || q.rarity) {
    const tf: Record<string, unknown> = {};
    if (q.category) tf.category = { option: q.category };
    if (q.rarity) tf.rarity = { option: q.rarity };
    filters.type_filters = { filters: tf };
  }
  // misc_filters: GGG expects string "true"/"false". Exclude corrupted/sanctified for craftable bases.
  const misc: Record<string, unknown> = {};
  if (q.corrupted !== undefined) misc.corrupted = { option: String(q.corrupted) };
  if (q.sanctified !== undefined) misc.sanctified = { option: String(q.sanctified) };
  if (Object.keys(misc).length) filters.misc_filters = { filters: misc };
  if (Object.keys(filters).length) query.filters = filters;
  const url = `${TRADE_BASE}/search/${REALM}/${encodeURIComponent(league)}`;
  return api<SearchResponse>(url, {
    method: "POST",
    body: JSON.stringify({ query, sort: { price: q.sort ?? "asc" } }),
  });
}

interface FetchResponse {
  result: Array<{
    id: string;
    item?: {
      name?: string;
      typeLine?: string;
      ilvl?: number;
      corrupted?: boolean;
      explicitMods?: string[];
      fracturedMods?: string[];
    };
    listing?: {
      price?: { amount: number; currency: string };
      account?: { name?: string; online?: unknown };
      indexed?: string;
    };
  } | null>;
}

export async function fetchListings(ids: string[], queryId: string): Promise<FetchResponse> {
  const slice = ids.slice(0, 10); // fetch endpoint allows max 10 ids per call
  const url = `${TRADE_BASE}/fetch/${slice.join(",")}?query=${queryId}&realm=${REALM}`;
  return api<FetchResponse>(url);
}

export interface PriceListing {
  price: string | null;
  amount: number | null;
  currency: string | null;
  account?: string;
  name: string;
  ilvl?: number;
  corrupted: boolean;
  mods?: string[];
}

export interface PriceCheckResult {
  league: string;
  totalListings: number;
  shown: number;
  searchId: string;
  listings: PriceListing[];
}

/** End-to-end price check: search -> fetch the cheapest `limit` listings -> parse prices. */
export async function priceCheck(
  league: string,
  q: TradeQuery,
  limit = 10,
): Promise<PriceCheckResult> {
  const s = await search(league, q);
  const total = s.total ?? s.result?.length ?? 0; // true match count (GGG caps display at 10000)
  if (!s.result?.length) {
    return { league, totalListings: total, shown: 0, searchId: s.id, listings: [] };
  }
  const data = await fetchListings(s.result.slice(0, Math.min(limit, 10)), s.id);
  const listings: PriceListing[] = (data.result ?? []).filter(Boolean).map((r) => {
    const p = r!.listing?.price;
    return {
      price: p ? `${p.amount} ${p.currency}` : null,
      amount: p?.amount ?? null,
      currency: p?.currency ?? null,
      account: r!.listing?.account?.name,
      name: [r!.item?.name, r!.item?.typeLine].filter(Boolean).join(" ").trim(),
      ilvl: r!.item?.ilvl,
      corrupted: r!.item?.corrupted ?? false,
      mods: r!.item?.explicitMods,
    };
  });
  return { league, totalListings: total, shown: listings.length, searchId: s.id, listings };
}

interface ExchangeResponse {
  total?: number;
  result?: Record<
    string,
    {
      listing?: {
        account?: { name?: string };
        offers?: Array<{
          exchange?: { currency: string; amount: number };
          item?: { currency: string; amount: number; stock?: number };
        }>;
      };
    }
  >;
}

export interface CurrencyRateResult {
  league: string;
  want: string;
  have: string;
  /** Best (cheapest) units of `have` per 1 `want`. */
  bestRate: number | null;
  medianRate: number | null;
  sampleSize: number;
  offers: Array<{ ratePerWant: number; have: number; want: number; stock?: number; account?: string }>;
}

/**
 * Bulk currency exchange rate: how many units of `have` to get 1 `want` (e.g. want=divine, have=exalted
 * -> exalted per divine). Currency ids are the trade ids: divine, exalted, chaos, regal, vaal, annul, ...
 */
export async function currencyRate(
  league: string,
  want: string,
  have: string,
  limit = 10,
): Promise<CurrencyRateResult> {
  const url = `${TRADE_BASE}/exchange/${REALM}/${encodeURIComponent(league)}`;
  const body = { query: { status: { option: "online" }, have: [have], want: [want] }, sort: { have: "asc" }, engine: "new" };
  const data = await api<ExchangeResponse>(url, { method: "POST", body: JSON.stringify(body) });

  const offers: CurrencyRateResult["offers"] = [];
  for (const entry of Object.values(data.result ?? {})) {
    for (const o of entry.listing?.offers ?? []) {
      const haveAmt = o.exchange?.amount;
      const wantAmt = o.item?.amount;
      if (haveAmt && wantAmt) {
        offers.push({
          ratePerWant: haveAmt / wantAmt,
          have: haveAmt,
          want: wantAmt,
          stock: o.item?.stock,
          account: entry.listing?.account?.name,
        });
      }
    }
  }
  offers.sort((a, b) => a.ratePerWant - b.ratePerWant);
  const top = offers.slice(0, limit);
  const rates = top.map((o) => o.ratePerWant);
  const median = rates.length ? rates[Math.floor(rates.length / 2)] : null;
  return { league, want, have, bestRate: rates[0] ?? null, medianRate: median, sampleSize: top.length, offers: top };
}
