import type { ParsedMod } from "../sources/poe2db.js";
import { MECHANICS, RARITY_CAPS, type Omen } from "./mechanics.js";
import {
  caps,
  count,
  eligibleAdds,
  hasOpenAffix,
  openSlots,
  type AddFilter,
  type ItemState,
  type PlacedMod,
} from "./state.js";
import { weightedPick, uniformPick, weightedSample } from "./rng.js";

export type PoolMap = Record<string, ParsedMod[]>;

export interface OpResult {
  applied: boolean;
  reason?: string;
}

/** Add one weighted mod from a pool, respecting open slots, family exclusion, tier floor, omen slot. */
function addOne(
  state: ItemState,
  pools: PoolMap,
  poolName: string,
  rng: () => number,
  filter: AddFilter,
): boolean {
  const all = pools[poolName] ?? [];
  const elig = eligibleAdds(state, all, filter);
  const pick = weightedPick(elig, rng);
  if (!pick) return false;
  state.mods.push({ ...pick } as PlacedMod);
  return true;
}

/**
 * Remove one random non-fractured mod. Optional omen filters: `slot` (Sinistral/Dextral) and `pool`
 * (Omen of Light = only a desecrated mod). Fractured mods are never removable.
 */
function removeOne(
  state: ItemState,
  rng: () => number,
  filter: { slot?: "prefix" | "suffix"; pool?: string } = {},
): boolean {
  const removable = state.mods.filter(
    (m) => !m.fractured && (!filter.slot || m.slot === filter.slot) && (!filter.pool || m.pool === filter.pool),
  );
  const victim = uniformPick(removable, rng);
  if (!victim) return false;
  state.mods.splice(state.mods.indexOf(victim), 1);
  return true;
}

/** Remove the non-fractured mod with the LOWEST mod level (Omen of Whittling). */
function removeLowest(state: ItemState): boolean {
  const removable = state.mods.filter((m) => !m.fractured);
  if (!removable.length) return false;
  let lo = removable[0];
  for (const m of removable) if (m.level < lo.level) lo = m;
  state.mods.splice(state.mods.indexOf(lo), 1);
  return true;
}

/**
 * Fracture (lock) a random mod. Requires >= 4 total mods and no existing fracture.
 * IMPORTANT: desecrated mods are NOT eligible to be fractured — so adding a desecrated 4th mod
 * (omen-forced to the unwanted slot) lifts the odds of fracturing a target normal mod from 1/4 to 1/3.
 * They still COUNT toward the >=4 requirement; they're just excluded from the fracture pool.
 */
function doFracture(state: ItemState, rng: () => number): boolean {
  if (state.mods.length < 4) return false;
  if (state.mods.some((m) => m.fractured)) return false;
  const candidates = state.mods.filter((m) => m.pool !== "desecrated" && !m.fractured);
  const target = uniformPick(candidates, rng);
  if (!target) return false;
  target.fractured = true;
  return true;
}

/** A caller-supplied guaranteed mod (from the essence catalog). */
export interface Guarantee {
  text: string;
  slot: "prefix" | "suffix";
  family?: string[];
  level?: number;
}

export interface ApplyOpts {
  /** Omens active for this use. They STACK, e.g. ["greater","dextral"] = add 2 suffixes. */
  omens?: Omen[];
  /** Essence guaranteed mod to place. */
  guarantee?: Guarantee;
  /** Bone tier floor for desecration (e.g. Ancestral = 40). */
  minLevel?: number;
  /** Preference scorer for desecration's choose-of-N (higher = more wanted). */
  prefer?: (m: ParsedMod) => number;
}

/** Place a specific guaranteed mod (essence), if its slot is open and family free. */
function placeGuarantee(state: ItemState, g: Guarantee): boolean {
  const fam = g.family ?? [];
  const occ = new Set<string>();
  for (const m of state.mods) for (const f of m.family) occ.add(f);
  if (fam.some((f) => occ.has(f))) return false;
  if (state.mods.filter((m) => m.slot === g.slot).length >= caps(state)[g.slot]) return false;
  state.mods.push({ name: g.text, text: g.text, family: fam, slot: g.slot, level: g.level ?? 1, weight: 0, pool: "essence" });
  return true;
}

/** Desecration: draw `choose` candidates, pick the most-preferred (Omen of Echoes redraws once). */
function desecrate(
  state: ItemState,
  pools: PoolMap,
  poolName: string,
  rng: () => number,
  count: number,
  opts: ApplyOpts,
): boolean {
  if (!hasOpenAffix(state)) removeOne(state, rng); // bone makes room if full
  const all = pools[poolName] ?? [];
  const omens = opts.omens ?? [];
  // Omen of Sinistral/Dextral Necromancy forces the desecrated mod into a prefix/suffix.
  const slot: "prefix" | "suffix" | undefined =
    omens.includes("sinistral") ? "prefix" : omens.includes("dextral") ? "suffix" : undefined;
  const draw = () => weightedSample(eligibleAdds(state, all, { minLevel: opts.minLevel, slot }), count, rng);
  let candidates = draw();
  const score = opts.prefer ?? (() => 0);
  let best = candidates.reduce<ParsedMod | null>((b, c) => (!b || score(c) > score(b) ? c : b), null);
  if (omens.includes("echoes") && best && score(best) <= 0) {
    candidates = draw(); // reroll the 3
    best = candidates.reduce<ParsedMod | null>((b, c) => (!b || score(c) > score(b) ? c : b), null);
  }
  if (!best) return false;
  state.mods.push({ ...best } as PlacedMod);
  return true;
}

/**
 * Apply a named currency to the item state per the editable MECHANICS config.
 * Mutates `state`. Omen semantics: Sinistral=prefix, Dextral=suffix, Greater=double the effect.
 * For pure adders the omen constrains the ADD; for removers/Chaos it constrains the REMOVAL.
 */
export function applyCurrency(
  state: ItemState,
  currency: string,
  pools: PoolMap,
  rng: () => number,
  opts: ApplyOpts = {},
): OpResult {
  const m = MECHANICS[currency];
  if (!m) return { applied: false, reason: `unknown currency "${currency}"` };
  if (state.corrupted) return { applied: false, reason: "item is corrupted (immutable)" };
  if (m.requires) {
    const allowed = Array.isArray(m.requires) ? m.requires : [m.requires];
    if (!allowed.includes(state.rarity)) {
      return { applied: false, reason: `requires ${allowed.join("/")}, item is ${state.rarity}` };
    }
  }
  // Hard gate: a floored (Greater/Perfect) currency cannot be used below its floor item level.
  if (m.minModLevel && state.itemLevel < m.minModLevel) {
    return { applied: false, reason: `item level ${state.itemLevel} < required floor ${m.minModLevel}` };
  }
  // Pure adders (transmute/aug/regal/exalt) need an open affix on the POST-rarity caps; reject a full item.
  const pureAdder = (m.adds ?? 0) > 0 && !m.removes && !m.guarantees && !m.choose && !m.clears;
  if (pureAdder) {
    const effCaps = state.caps ?? RARITY_CAPS[m.setsRarity ?? state.rarity];
    const open = (effCaps.prefix - count(state, "prefix")) + (effCaps.suffix - count(state, "suffix"));
    if (open <= 0) return { applied: false, reason: "no open affix slot" };
  }

  if (m.fracture) return { applied: doFracture(state, rng) };

  // Desecration: set rarity, then choose-of-N from the desecrated pool.
  if (m.choose) {
    if (m.setsRarity) state.rarity = m.setsRarity;
    return { applied: desecrate(state, pools, m.pool ?? "desecrated", rng, m.choose, opts) };
  }

  // Omens stack (e.g. Greater + Dextral Exaltation = add 2 suffixes).
  const omens = opts.omens ?? [];
  const slot: "prefix" | "suffix" | undefined =
    omens.includes("sinistral") ? "prefix" : omens.includes("dextral") ? "suffix" : undefined;
  const isRemover = (m.removes ?? 0) > 0;
  const doubled = omens.includes("greater");
  const whittling = omens.includes("whittling");
  const light = omens.includes("light"); // Omen of Light: Annul removes only a desecrated mod

  if (m.clears) state.mods = state.mods.filter((x) => x.fractured); // Alchemy: wipe non-fractured mods
  if (m.setsRarity) state.rarity = m.setsRarity;

  // Removal (Chaos/Annul/Perfect-essence): omen slot targets removal; Whittling removes lowest mod-level;
  // Light restricts to desecrated mods; Greater doubles the removes.
  const removes = (m.removes ?? 0) * (doubled && isRemover ? 2 : 1);
  for (let i = 0; i < removes; i++) {
    if (whittling) removeLowest(state);
    else removeOne(state, rng, { slot, pool: light ? "desecrated" : undefined });
  }

  // Essence: place the caller-supplied guaranteed mod.
  if (m.guarantees) {
    if (!opts.guarantee) return { applied: false, reason: "essence requires a 'guarantee' mod (text+slot)" };
    return { applied: placeGuarantee(state, opts.guarantee) };
  }

  // Adds: omen slot targets the add. For single-add currencies it's STRICT (Sinistral Exaltation must
  // use an open prefix). For multi-add (Alchemy), it MAXIMIZES that slot then overflows to the other.
  const minLevel = m.minModLevel;
  const multiAdd = (m.adds ?? 0) > 1;
  const adds = (m.adds ?? 0) * (doubled && !isRemover ? 2 : 1);
  const addSlot = !isRemover ? slot : undefined;
  let addedAny = false;
  for (let i = 0; i < adds; i++) {
    if (!hasOpenAffix(state)) break;
    let iterSlot = addSlot;
    if (multiAdd && iterSlot && openSlots(state, iterSlot) === 0) iterSlot = undefined; // overflow
    const filter: AddFilter = { minLevel };
    if (iterSlot) filter.slot = iterSlot;
    if (addOne(state, pools, m.pool ?? "normal", rng, filter)) addedAny = true;
  }
  // A pure adder that placed NOTHING (e.g. dextral exalt with no open suffix) did not apply — so
  // untilFull loops stop and the currency isn't counted as spent.
  if ((m.adds ?? 0) > 0 && !isRemover && !addedAny) return { applied: false, reason: "no eligible slot to add" };
  return { applied: true };
}
