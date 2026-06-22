import type { ParsedMod } from "../sources/poe2db.js";
import { RARITY_CAPS, type Rarity } from "./mechanics.js";

/** A modifier currently on the item (a ParsedMod plus per-item flags). */
export interface PlacedMod extends ParsedMod {
  fractured?: boolean; // fractured mods can never be removed/replaced
}

export interface ItemState {
  rarity: Rarity;
  itemLevel: number;
  mods: PlacedMod[];
  corrupted?: boolean;
  /** Optional per-item slot caps (defaults to RARITY_CAPS for the rarity). */
  caps?: { prefix: number; suffix: number };
}

export function caps(state: ItemState): { prefix: number; suffix: number } {
  return state.caps ?? RARITY_CAPS[state.rarity];
}

export function count(state: ItemState, slot: "prefix" | "suffix"): number {
  return state.mods.filter((m) => m.slot === slot).length;
}

export function openSlots(state: ItemState, slot: "prefix" | "suffix"): number {
  return Math.max(0, caps(state)[slot] - count(state, slot));
}

export function hasOpenAffix(state: ItemState): boolean {
  return openSlots(state, "prefix") > 0 || openSlots(state, "suffix") > 0;
}

/** Families already occupied on the item (for mutual-exclusion filtering). */
export function occupiedFamilies(state: ItemState): Set<string> {
  const s = new Set<string>();
  for (const m of state.mods) for (const f of m.family) s.add(f);
  return s;
}

export interface AddFilter {
  /** Minimum mod level (Greater/Perfect tier floor). */
  minLevel?: number;
  /** Restrict to a single slot (omen targeting). */
  slot?: "prefix" | "suffix";
}

/** Group key used by the soft-floor fallback: tiers of one "modifier family". */
function groupKey(m: ParsedMod): string {
  return m.family.length ? m.family.join("|") : `text:${m.text.replace(/\d+/g, "#")}`;
}

/**
 * Mods that COULD be added right now, given open slots, item level, family exclusion, and rarity.
 * This is the state-aware extension of poe2db's static pool. `allMods` is the full parsed pool.
 * `filter` applies Greater/Perfect tier floors (minLevel) and omen slot-targeting.
 *
 * SOFT FLOOR (Greater/Perfect): the min mod level is applied PER FAMILY with a fallback — if the
 * floor would exclude every tier of a family, that family's single highest available tier is
 * re-admitted (it rolls below the floor). This reproduces the documented sub-threshold edge case.
 */
export function eligibleAdds(
  state: ItemState,
  allMods: ParsedMod[],
  filter: AddFilter = {},
): ParsedMod[] {
  const occ = occupiedFamilies(state);
  const openPrefix = openSlots(state, "prefix") > 0;
  const openSuffix = openSlots(state, "suffix") > 0;

  // Stage 1: base eligibility (ilvl ceiling, weight, open slot, omen slot, family exclusion).
  const base = allMods.filter((m) => {
    if (m.level > state.itemLevel) return false;
    if (m.weight <= 0) return false;
    if (filter.slot && m.slot !== filter.slot) return false;
    if (m.slot === "prefix" && !openPrefix) return false;
    if (m.slot === "suffix" && !openSuffix) return false;
    if (m.family.some((f) => occ.has(f))) return false;
    return true;
  });

  if (!filter.minLevel) return base;

  // Stage 2: per-family floor with fallback.
  const groups = new Map<string, ParsedMod[]>();
  for (const m of base) {
    const k = groupKey(m);
    (groups.get(k) ?? groups.set(k, []).get(k)!).push(m);
  }
  const out: ParsedMod[] = [];
  for (const tiers of groups.values()) {
    const qualifying = tiers.filter((m) => m.level >= filter.minLevel!);
    if (qualifying.length) {
      out.push(...qualifying);
    } else {
      // Fallback: re-admit only the single highest-level tier of this family.
      let best = tiers[0];
      for (const m of tiers) if (m.level > best.level) best = m;
      out.push(best);
    }
  }
  return out;
}

export function clone(state: ItemState): ItemState {
  return { ...state, mods: state.mods.map((m) => ({ ...m })), caps: state.caps && { ...state.caps } };
}
