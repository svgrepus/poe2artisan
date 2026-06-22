import { simulateCraft, type SimRequest, type SimResult } from "./sim.js";
import { currencyRate } from "../sources/tradeLive.js";
import { loadBudget } from "../config.js";

/**
 * Craft EV: combine the Monte Carlo simulator's currency consumption with LIVE exchange rates to get
 * an expected cost (in exalted + divines) and expected profit vs. a resale value and the bankroll.
 *
 * Cost model: the recipe is re-run from scratch until success, so expected cost to produce ONE keeper
 * = (cost per attempt) / successRate. Sale value is realized only on success.
 */

/** Map simulator currency keys -> official trade currency ids (from /api/trade2/data/static). */
export const CURRENCY_TRADE_ID: Record<string, string> = {
  transmutation: "transmute",
  greater_transmutation: "greater-orb-of-transmutation",
  perfect_transmutation: "perfect-orb-of-transmutation",
  augmentation: "aug",
  greater_augmentation: "greater-orb-of-augmentation",
  perfect_augmentation: "perfect-orb-of-augmentation",
  regal: "regal",
  greater_regal: "greater-regal-orb",
  perfect_regal: "perfect-regal-orb",
  exalted: "exalted",
  greater_exalted: "greater-exalted-orb",
  perfect_exalted: "perfect-exalted-orb",
  chaos: "chaos",
  greater_chaos: "greater-chaos-orb",
  perfect_chaos: "perfect-chaos-orb",
  alchemy: "alch",
  annulment: "annul",
  fracture: "fracturing-orb",
  divine: "divine",
  vaal: "vaal",
  // essence / perfect_essence / desecration are item-specific (which essence/bone) -> priced manually.
};

/** Price 1 unit of a sim currency key in exalted (1 for exalted itself, null if not priceable). */
async function priceExalted(
  league: string,
  key: string,
  cache: Map<string, number | null>,
): Promise<number | null> {
  if (key === "exalted") return 1;
  const id = CURRENCY_TRADE_ID[key];
  if (!id) return null;
  if (cache.has(id)) return cache.get(id)!;
  let price: number | null = null;
  try {
    const r = await currencyRate(league, id, "exalted", 10);
    price = r.medianRate ?? r.bestRate;
  } catch {
    price = null;
  }
  cache.set(id, price);
  return price;
}

export interface CraftEVRequest extends SimRequest {
  league: string;
  /** Expected resale value of a successful craft, in exalted. */
  saleExalted?: number;
  /** Cost of the starting base item, in exalted (paid each attempt). */
  baseCostExalted?: number;
  /** Resale value of a FAILED craft, in exalted (e.g. an essence-bricked item still sells). Defaults 0. */
  salvageExalted?: number;
}

export interface CraftEVResult {
  sim: Pick<SimResult, "trials" | "successRate" | "requirementHitRate" | "warnings">;
  exaltedPerDivine: number | null;
  costBreakdown: Array<{
    currency: string;
    avgPerAttempt: number;
    unitExalted: number | null;
    subtotalExalted: number | null;
  }>;
  unpriced: string[];
  expectedCostPerAttempt: { exalted: number; divines: number | null };
  expectedCostPerSuccess: { exalted: number; divines: number | null } | null;
  sale: { exalted: number; divines: number | null } | null;
  expectedProfit: { exalted: number; divines: number | null } | null;
  /** Per-attempt EV accounting for salvage on failure: p*sale + (1-p)*salvage - costPerAttempt. */
  expectedProfitPerAttempt: { exalted: number; divines: number | null } | null;
  roi: number | null;
  budget: {
    bankrollDivines: number;
    maxRiskDivines: number;
    minRoi: number;
    withinRisk: boolean | null;
    meetsRoi: boolean | null;
  };
  warnings: string[];
}

export async function craftEV(req: CraftEVRequest): Promise<CraftEVResult> {
  const sim = await simulateCraft(req);
  const cache = new Map<string, number | null>();
  const exaltedPerDivine = await priceExalted(req.league, "divine", cache);
  const toDiv = (ex: number | null): number | null =>
    ex != null && exaltedPerDivine ? ex / exaltedPerDivine : null;

  const costBreakdown: CraftEVResult["costBreakdown"] = [];
  const unpriced: string[] = [];
  let costPerAttempt = 0;
  for (const [currency, avg] of Object.entries(sim.avgCurrencySpent)) {
    const unit = await priceExalted(req.league, currency, cache);
    if (unit == null) {
      unpriced.push(currency);
      costBreakdown.push({ currency, avgPerAttempt: avg, unitExalted: null, subtotalExalted: null });
      continue;
    }
    const subtotal = avg * unit;
    costPerAttempt += subtotal;
    costBreakdown.push({ currency, avgPerAttempt: avg, unitExalted: unit, subtotalExalted: subtotal });
  }
  if (req.baseCostExalted) costPerAttempt += req.baseCostExalted;

  const p = sim.successRate;
  const costPerSuccessEx = p > 0 ? costPerAttempt / p : null;
  const saleEx = req.saleExalted ?? null;
  const salvageEx = req.salvageExalted ?? 0;
  const profitEx = saleEx != null && costPerSuccessEx != null ? saleEx - costPerSuccessEx : null;
  const roi = saleEx != null && costPerSuccessEx && costPerSuccessEx > 0 ? saleEx / costPerSuccessEx : null;
  // Per-attempt EV with salvage: you don't lose everything on failure.
  const evPerAttemptEx = saleEx != null ? p * saleEx + (1 - p) * salvageEx - costPerAttempt : null;

  const b = loadBudget();
  const maxRiskDivines = b.bankroll_divines * b.risk.max_craft_fraction;
  const costPerSuccessDiv = toDiv(costPerSuccessEx);

  const warnings = [...sim.warnings];
  if (unpriced.length) {
    warnings.push(
      `Currency cost NOT included for: ${unpriced.join(", ")} (essence/desecration/omen prices are item-specific — add manually).`,
    );
  }
  if (!req.baseCostExalted) warnings.push("Base-item cost not included (pass baseCostExalted).");
  if (saleEx == null) warnings.push("No sale value given (pass saleExalted) — profit not computed.");
  if (exaltedPerDivine == null) warnings.push("Could not fetch divine rate — divine figures unavailable.");

  return {
    sim: {
      trials: sim.trials,
      successRate: sim.successRate,
      requirementHitRate: sim.requirementHitRate,
      warnings: sim.warnings,
    },
    exaltedPerDivine,
    costBreakdown,
    unpriced,
    expectedCostPerAttempt: { exalted: costPerAttempt, divines: toDiv(costPerAttempt) },
    expectedCostPerSuccess:
      costPerSuccessEx == null ? null : { exalted: costPerSuccessEx, divines: costPerSuccessDiv },
    sale: saleEx == null ? null : { exalted: saleEx, divines: toDiv(saleEx) },
    expectedProfit: profitEx == null ? null : { exalted: profitEx, divines: toDiv(profitEx) },
    expectedProfitPerAttempt: evPerAttemptEx == null ? null : { exalted: evPerAttemptEx, divines: toDiv(evPerAttemptEx) },
    roi,
    budget: {
      bankrollDivines: b.bankroll_divines,
      maxRiskDivines,
      minRoi: b.risk.min_expected_roi,
      withinRisk: costPerSuccessDiv == null ? null : costPerSuccessDiv <= maxRiskDivines,
      meetsRoi: roi == null ? null : roi >= b.risk.min_expected_roi,
    },
    warnings,
  };
}
