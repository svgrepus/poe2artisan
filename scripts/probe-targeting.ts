/**
 * Validate currency TARGETING rules: which rarities/states each currency may be used on.
 * Run: npx tsx scripts/probe-targeting.ts
 */
import { applyCurrency } from "../src/craft/ops.js";
import { getPoolMods } from "../src/sources/poe2db.js";
import type { ItemState, PlacedMod } from "../src/craft/state.js";
import { makeRng } from "../src/craft/rng.js";

const pools = { normal: await getPoolMods("Wands", "normal"), desecrated: await getPoolMods("Wands", "desecrated") };
const rng = makeRng(1);

const mod = (slot: "prefix" | "suffix", n: string, fractured = false): PlacedMod => ({
  slot, text: n, family: [n], name: n, level: 1, weight: 0, pool: "normal", fractured,
});

// Reusable item states (cloned per test so they aren't mutated).
const states: Record<string, () => ItemState> = {
  normal: () => ({ rarity: "normal", itemLevel: 82, mods: [] }),
  magic1: () => ({ rarity: "magic", itemLevel: 82, mods: [mod("prefix", "mp")] }),
  magicFull: () => ({ rarity: "magic", itemLevel: 82, mods: [mod("prefix", "mp"), mod("suffix", "ms")] }),
  rareOpen: () => ({ rarity: "rare", itemLevel: 82, mods: [mod("prefix", "rp"), mod("suffix", "rs")] }),
  rareFull: () => ({ rarity: "rare", itemLevel: 82, mods: [mod("prefix","a"),mod("prefix","b"),mod("prefix","c"),mod("suffix","d"),mod("suffix","e"),mod("suffix","f")] }),
  rareCorrupt: () => ({ rarity: "rare", itemLevel: 82, corrupted: true, mods: [mod("prefix", "rp")] }),
  unique: () => ({ rarity: "unique", itemLevel: 82, mods: [] }),
};

// [currency, stateKey, shouldApply]
const cases: [string, string, boolean][] = [
  ["transmutation", "normal", true], ["transmutation", "magic1", false], ["transmutation", "rareOpen", false],
  ["augmentation", "magic1", true], ["augmentation", "magicFull", false], ["augmentation", "normal", false],
  ["regal", "magic1", true], ["regal", "normal", false], ["regal", "rareOpen", false],
  ["alchemy", "normal", true], ["alchemy", "magic1", true], ["alchemy", "rareOpen", false],
  ["exalted", "rareOpen", true], ["exalted", "rareFull", false], ["exalted", "magic1", false],
  ["exalted", "normal", false], ["exalted", "unique", false], ["exalted", "rareCorrupt", false],
  ["chaos", "rareOpen", true], ["chaos", "rareFull", true], ["chaos", "magic1", false],
  ["annulment", "rareOpen", true], ["annulment", "magic1", true], ["annulment", "normal", false],
  ["fracture", "rareFull", true], ["fracture", "rareOpen", false], ["fracture", "magic1", false],
  ["desecration", "rareOpen", true], ["desecration", "normal", false],
  ["perfect_exalted", "rareOpen", true],
];

let pass = 0, fail = 0;
for (const [cur, key, expect] of cases) {
  const st = states[key]();
  const r = applyCurrency(st, cur, pools, rng, { guarantee: { text: "g", slot: "suffix" } });
  const ok = r.applied === expect;
  if (ok) pass++; else fail++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${cur.padEnd(16)} on ${key.padEnd(11)} -> applied=${r.applied}${r.reason ? ` (${r.reason})` : ""}  [expect ${expect}]`);
}
console.log(`\n${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
