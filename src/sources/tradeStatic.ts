import { getJsonCached } from "../http.js";
import { TRADE_BASE } from "../config.js";

/**
 * Client for the OPEN (no-auth) static-data endpoints of the official PoE2 trade API.
 * These define the vocabulary every live query is built from: leagues, the full
 * stat/mod filter taxonomy, and the complete base-item list.
 */

export interface League {
  id: string;
  realm: string;
  text: string;
}

export interface StatEntry {
  id: string; // e.g. "explicit.stat_3299347043"
  text: string; // e.g. "+# to Level of all Spell Skills"
  type: string; // explicit | implicit | fractured | pseudo | enchant | rune ...
}
export interface StatGroup {
  id: string; // pseudo | explicit | implicit | fractured | ...
  label: string;
  entries: StatEntry[];
}

export interface ItemEntry {
  type: string; // base type, e.g. "Gold Amulet"
  text?: string;
  name?: string; // unique name, when applicable
  flags?: Record<string, boolean>;
}
export interface ItemGroup {
  id: string;
  label: string; // e.g. "Accessories"
  entries: ItemEntry[];
}

async function fetchResult<T>(path: string, ttlMs?: number): Promise<T[]> {
  const body = await getJsonCached<{ result: T[] }>(`${TRADE_BASE}${path}`, ttlMs);
  return body.result;
}

export const getLeagues = () => fetchResult<League>("/data/leagues");
export const getStatGroups = () => fetchResult<StatGroup>("/data/stats");
export const getItemGroups = () => fetchResult<ItemGroup>("/data/items");

/** Flatten all stat entries into one searchable list. */
export async function getAllStats(): Promise<StatEntry[]> {
  const groups = await getStatGroups();
  return groups.flatMap((g) => g.entries);
}

/**
 * Find stat filter ids by free-text. The probability/valuation layers need to turn
 * a human mod ("+1 to level of all spell skills") into the canonical filter id used
 * by live trade queries. Returns best matches, exact-substring first.
 */
export async function findStats(query: string, limit = 15): Promise<StatEntry[]> {
  const q = query.toLowerCase().trim();
  const stats = await getAllStats();
  const scored = stats
    .map((s) => {
      const text = s.text.toLowerCase();
      let score = -1;
      if (text === q) score = 1000;
      else if (text.includes(q)) score = 500 - text.length;
      else {
        const words = q.split(/\s+/).filter(Boolean);
        const hit = words.filter((w) => text.includes(w)).length;
        if (hit > 0) score = hit * 10 - text.length / 100;
      }
      return { s, score };
    })
    .filter((x) => x.score >= 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
  return scored.map((x) => x.s);
}

/** Find base item types by free-text (e.g. "amulet", "sceptre"). */
export async function findBases(query: string, limit = 30): Promise<ItemEntry[]> {
  const q = query.toLowerCase().trim();
  const groups = await getItemGroups();
  const out: ItemEntry[] = [];
  for (const g of groups) {
    for (const e of g.entries) {
      const hay = `${e.type ?? ""} ${e.name ?? ""}`.toLowerCase();
      if (hay.includes(q)) out.push(e);
    }
  }
  return out.slice(0, limit);
}
