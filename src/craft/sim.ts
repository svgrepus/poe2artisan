import { getPoolMods } from "../sources/poe2db.js";
import { MECHANICS } from "./mechanics.js";
import { applyCurrency, type PoolMap } from "./ops.js";
import { clone, hasOpenAffix, type ItemState } from "./state.js";
import { makeRng } from "./rng.js";

/** A target requirement: a mod must be present matching family and/or stat-text substring. */
export interface ModRequirement {
  family?: string;
  textIncludes?: string;
  /** Optional human label for reporting. */
  label?: string;
}

/** One step of a craft recipe. */
export interface CraftStep {
  /** Currency key from MECHANICS, e.g. "alchemy", "exalted", "essence", "desecration". */
  op: string;
  /** Apply this many times (default 1). */
  repeat?: number;
  /** For adders like exalt: keep applying until the item has no open affix. */
  untilFull?: boolean;
  /** Omens active for this step — they STACK. sinistral=prefix, dextral=suffix, greater=double,
   *  whittling=Chaos removes lowest mod, light=Annul removes only desecrated, echoes=desec reroll.
   *  e.g. ["greater","dextral"] = add 2 suffixes. */
  omens?: ("sinistral" | "dextral" | "greater" | "whittling" | "light" | "echoes")[];
  /** For essence ops: the guaranteed mod to place (from the essence catalog). */
  guarantee?: { text: string; slot: "prefix" | "suffix"; family?: string[]; level?: number };
  /** For desecration: bone-tier mod-level floor (Ancestral = 40). */
  minLevel?: number;
}

export interface SimRequest {
  classSlug: string;
  /** Starting item state (rarity, itemLevel, existing mods). */
  start: ItemState;
  recipe: CraftStep[];
  /**
   * Success criteria. `all` = every req present (default). `count` = >= min of a set present (e.g. any 3
   * resistances). `sum` = total of matched mods' values >= min (e.g. total resistance >= 150). The market
   * values multi-mod gear by count/sum, so these make the slam EV realistic.
   */
  target: { all?: ModRequirement[]; count?: { min: number; of: ModRequirement[] }; sum?: { min: number; of: ModRequirement[] } };
  trials?: number;
  seed?: number;
}

function matches(modText: string, modFamilies: string[], req: ModRequirement): boolean {
  if (req.family && !modFamilies.includes(req.family)) return false;
  if (req.textIncludes && !modText.toLowerCase().includes(req.textIncludes.toLowerCase()))
    return false;
  return Boolean(req.family || req.textIncludes);
}

/** Parse a representative numeric value from a mod's text (midpoint of a range, e.g. "(30-39)%" -> 34.5). */
function modValue(text: string): number {
  const nums = (text.match(/\d+/g) ?? []).map(Number);
  if (!nums.length) return 0;
  return nums.length >= 2 ? (nums[0] + nums[1]) / 2 : nums[0];
}

function targetMet(state: ItemState, target: SimRequest["target"]): boolean {
  if (target.all && !target.all.every((req) => state.mods.some((m) => matches(m.text, m.family, req)))) return false;
  if (target.count) {
    const n = state.mods.filter((m) => target.count!.of.some((req) => matches(m.text, m.family, req))).length;
    if (n < target.count.min) return false;
  }
  if (target.sum) {
    const total = state.mods
      .filter((m) => target.sum!.of.some((req) => matches(m.text, m.family, req)))
      .reduce((s, m) => s + modValue(m.text), 0);
    if (total < target.sum.min) return false;
  }
  return true;
}

export interface SimResult {
  trials: number;
  successRate: number;
  /** Per-requirement individual hit rate (independent of whether the FULL target was met). */
  requirementHitRate: { label: string; rate: number }[];
  /** Average number of each currency consumed per attempt. */
  avgCurrencySpent: Record<string, number>;
  /** Mechanics-confidence warnings for any non-"solid" currency used. */
  warnings: string[];
}

/** Collect the distinct pools a recipe will draw from, fetch + cache them once. */
async function loadPools(classSlug: string, recipe: CraftStep[]): Promise<PoolMap> {
  const poolNames = new Set<string>();
  for (const step of recipe) {
    const pool = MECHANICS[step.op]?.pool;
    if (pool) poolNames.add(pool);
  }
  if (poolNames.size === 0) poolNames.add("normal");
  const pools: PoolMap = {};
  for (const name of poolNames) pools[name] = await getPoolMods(classSlug, name);
  return pools;
}

export async function simulateCraft(req: SimRequest): Promise<SimResult> {
  const trials = req.trials ?? 20000;
  const pools = await loadPools(req.classSlug, req.recipe);
  const rng = makeRng(req.seed ?? 0x1234abcd);

  const warnings: string[] = [];
  for (const step of req.recipe) {
    const mech = MECHANICS[step.op];
    if (!mech) warnings.push(`Unknown currency "${step.op}" — step ignored.`);
    else if (mech.confidence !== "solid")
      warnings.push(`"${step.op}" mechanic is "${mech.confidence}": ${mech.note ?? "verify behavior"}`);
  }

  const reqLabels = (req.target.all ?? []).map(
    (r, i) => r.label ?? r.family ?? r.textIncludes ?? `req${i}`,
  );
  const reqHits = new Array((req.target.all ?? []).length).fill(0);
  const spend: Record<string, number> = {};
  let successes = 0;

  for (let t = 0; t < trials; t++) {
    const state = clone(req.start);
    for (const step of req.recipe) {
      // Desecration picks toward the target: prefer a candidate that satisfies a still-unmet requirement.
      const prefer = (m: { text: string; family: string[] }) =>
        (req.target.all ?? []).filter(
          (r) => matches(m.text, m.family, r) && !state.mods.some((x) => matches(x.text, x.family, r)),
        ).length;
      const opts = { omens: step.omens, guarantee: step.guarantee, minLevel: step.minLevel, prefer };

      if (step.untilFull) {
        let guard = 0;
        while (hasOpenAffix(state) && guard++ < 12) {
          const r = applyCurrency(state, step.op, pools, rng, opts);
          if (!r.applied) break;
          spend[step.op] = (spend[step.op] ?? 0) + 1;
        }
      } else {
        const reps = step.repeat ?? 1;
        for (let i = 0; i < reps; i++) {
          const r = applyCurrency(state, step.op, pools, rng, opts);
          if (r.applied) spend[step.op] = (spend[step.op] ?? 0) + 1;
        }
      }
    }
    (req.target.all ?? []).forEach((r, i) => {
      if (state.mods.some((m) => matches(m.text, m.family, r))) reqHits[i]++;
    });
    if (targetMet(state, req.target)) successes++;
  }

  const avgCurrencySpent: Record<string, number> = {};
  for (const [k, v] of Object.entries(spend)) avgCurrencySpent[k] = v / trials;

  return {
    trials,
    successRate: successes / trials,
    requirementHitRate: reqLabels.map((label, i) => ({ label, rate: reqHits[i] / trials })),
    avgCurrencySpent,
    warnings,
  };
}
