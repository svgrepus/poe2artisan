import { getTextCached } from "../http.js";

/**
 * poe2db is the AUTHORITY for craftable modifier weights. Each item-class page
 * (e.g. https://poe2db.tw/us/Wands) embeds a `new ModsView({...})` JSON blob that
 * lists every modifier the class can roll, grouped by pool (normal, essence,
 * desecrated, corrupted, ...). Each entry is a single TIER with:
 *   - Level               required item level (the tier gate)
 *   - ModGenerationTypeID  "1" = Prefix, "2" = Suffix
 *   - DropChance           spawn weight
 *   - ModFamilyList        family (mods in the same family are mutually exclusive)
 *   - str                  stat text (HTML)
 *   - spawn_no             base tags the mod is allowed on
 *
 * Probability model (validated against an ilvl-1 Wand = 50/50 mana vs spell dmg):
 * at a given item level, filter a pool to tiers with Level <= ilvl, split by slot,
 * sum DropChance within the slot, and each tier's chance = its weight / slot sum.
 */

const BASE = "https://poe2db.tw/us";

export interface RawMod {
  Name: string;
  Level: string;
  ModGenerationTypeID: string; // "1" prefix | "2" suffix
  ModFamilyList: string[];
  DropChance: string;
  str: string;
  spawn_no?: string[];
  mod_no?: string[];
  hover?: string;
}

export interface ModsView {
  baseitem: unknown;
  config: Record<string, unknown>;
  gen: Record<string, string>; // { "1": "Prefix", "2": "Suffix" }
  opt: { ItemClassesCode?: string; ItemClassesID?: number; [k: string]: unknown };
  // pool arrays:
  normal: RawMod[];
  corrupted?: RawMod[];
  desecrated?: RawMod[];
  essence?: RawMod[];
  perfect_essence?: RawMod[];
  destruction?: RawMod[];
  [pool: string]: unknown;
}

/** Brace-match and parse the first `new ModsView({...})` argument out of a page. */
function extractModsView(html: string): ModsView {
  const start = html.indexOf("new ModsView(");
  if (start < 0) throw new Error("ModsView blob not found on page");
  let i = html.indexOf("{", start);
  const objStart = i;
  let depth = 0,
    inStr = false,
    esc = false;
  for (; i < html.length; i++) {
    const c = html[i];
    if (inStr) {
      if (esc) esc = false;
      else if (c === "\\") esc = true;
      else if (c === '"') inStr = false;
    } else if (c === '"') inStr = true;
    else if (c === "{") depth++;
    else if (c === "}") {
      depth--;
      if (depth === 0) {
        i++;
        break;
      }
    }
  }
  return JSON.parse(html.slice(objStart, i)) as ModsView;
}

/** Fetch + parse the ModsView for a poe2db class page slug (e.g. "Wands", "Amulets"). */
export async function getModsView(classSlug: string): Promise<ModsView> {
  const html = await getTextCached(`${BASE}/${classSlug}`);
  return extractModsView(html);
}

const SLOT: Record<string, "prefix" | "suffix"> = { "1": "prefix", "2": "suffix" };

function stripHtml(s: string): string {
  return s
    .replace(/<[^>]*>/g, "")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&")
    .replace(/—/g, "-")
    .replace(/\s+/g, " ")
    .trim();
}

/** A single craftable modifier tier, parsed from poe2db and reusable by the craft engine. */
export interface ParsedMod {
  name: string;
  text: string;
  family: string[]; // mods sharing a family are mutually exclusive on an item
  slot: "prefix" | "suffix";
  level: number; // required item level for this tier
  weight: number; // spawn weight (DropChance)
  pool: string; // generation pool this came from (normal, essence, ...)
}

/** Parse a poe2db pool array into clean ParsedMod tiers (no item-level / state filtering). */
export async function getPoolMods(classSlug: string, pool = "normal"): Promise<ParsedMod[]> {
  const mv = await getModsView(classSlug);
  const arr = mv[pool];
  if (!Array.isArray(arr)) {
    throw new Error(
      `Pool "${pool}" not present for ${classSlug}. Available: ${Object.keys(mv)
        .filter((k) => Array.isArray((mv as Record<string, unknown>)[k]))
        .join(", ")}`,
    );
  }
  return (arr as RawMod[]).map((m) => {
    // Some pools (e.g. desecrated) are choose-based and carry no DropChance -> model as uniform (weight 1).
    const w = Number(m.DropChance);
    return {
      name: m.Name,
      text: stripHtml(m.str),
      family: m.ModFamilyList ?? [],
      slot: SLOT[m.ModGenerationTypeID] ?? "prefix",
      level: Number(m.Level),
      weight: Number.isFinite(w) ? w : 1,
      pool,
    };
  });
}

export interface PooledMod {
  name: string;
  text: string;
  family: string[];
  slot: "prefix" | "suffix";
  level: number; // required item level
  weight: number;
  chance: number; // weight / slot-pool sum, as a fraction
}

export interface ModPoolResult {
  classSlug: string;
  pool: string;
  itemLevel: number;
  prefix: { totalWeight: number; mods: PooledMod[] };
  suffix: { totalWeight: number; mods: PooledMod[] };
}

/**
 * Compute the weighted, item-level-gated modifier pool for a class.
 * `pool` selects the generation method ("normal" = transmute/aug/chaos/alch craftable pool).
 * Mods are filtered to Level <= itemLevel, split by slot, and assigned chance = weight/slot-sum.
 */
export async function modPool(
  classSlug: string,
  itemLevel: number,
  pool = "normal",
): Promise<ModPoolResult> {
  const avail = (await getPoolMods(classSlug, pool)).filter((m) => m.level <= itemLevel);

  const build = (slot: "prefix" | "suffix") => {
    const mods = avail.filter((m) => m.slot === slot);
    const totalWeight = mods.reduce((s, m) => s + m.weight, 0);
    return {
      totalWeight,
      mods: mods
        .map((m) => ({ ...m, chance: totalWeight ? m.weight / totalWeight : 0 }))
        .sort((a, b) => b.weight - a.weight),
    };
  };

  return {
    classSlug,
    pool,
    itemLevel,
    prefix: build("prefix"),
    suffix: build("suffix"),
  };
}
