/**
 * Validate the newly-fixed omens: Whittling, Sinistral/Dextral Alchemy, Necromancy.
 * Run: npx tsx scripts/probe-omens.ts
 */
import { applyCurrency } from "../src/craft/ops.js";
import { getPoolMods } from "../src/sources/poe2db.js";
import { count, type ItemState } from "../src/craft/state.js";
import { makeRng } from "../src/craft/rng.js";

const pools = { normal: await getPoolMods("Wands", "normal"), desecrated: await getPoolMods("Wands", "desecrated") };
const rng = makeRng(42);

// 1) WHITTLING: build a rare with mods of known levels, Chaos+whittling must remove the LOWEST level one.
function whittleOnce() {
  const state: ItemState = { rarity: "rare", itemLevel: 82, mods: [
    { slot: "prefix", text: "lowlvl", family: ["a"], name: "low", level: 2, weight: 0, pool: "normal" },
    { slot: "prefix", text: "midlvl", family: ["b"], name: "mid", level: 40, weight: 0, pool: "normal" },
    { slot: "suffix", text: "hilvl", family: ["c"], name: "hi", level: 70, weight: 0, pool: "normal" },
  ] };
  applyCurrency(state, "chaos", pools, rng, { omens: ["whittling"] });
  return state.mods.some((m) => m.text === "lowlvl"); // the ORIGINAL lowest mod should be GONE
}
let lowSurvived = 0;
for (let i = 0; i < 1000; i++) if (whittleOnce()) lowSurvived++;
console.log(`Whittling: original lowest (lvl-2) mod survived ${lowSurvived}/1000 times (expect 0)`);

// 2) SINISTRAL ALCHEMY: should produce 3 prefixes + 1 suffix = 4 mods (not 3).
let pCount = 0, sCount = 0, total = 0;
for (let i = 0; i < 5000; i++) {
  const state: ItemState = { rarity: "normal", itemLevel: 82, mods: [] };
  applyCurrency(state, "alchemy", pools, rng, { omens: ["sinistral"] });
  pCount += count(state, "prefix"); sCount += count(state, "suffix"); total += state.mods.length;
}
console.log(`Sinistral Alchemy avg: ${(pCount/5000).toFixed(2)} prefix + ${(sCount/5000).toFixed(2)} suffix = ${(total/5000).toFixed(2)} mods (expect ~3 + ~1 = 4)`);

// 3) NECROMANCY: desecration + dextral must place the desecrated mod as a SUFFIX (never prefix).
let descPrefix = 0;
for (let i = 0; i < 3000; i++) {
  const state: ItemState = { rarity: "rare", itemLevel: 82, mods: [{ slot: "prefix", text: "p", family: ["p"], name: "p", level: 1, weight: 0, pool: "normal" }] };
  applyCurrency(state, "desecration", pools, rng, { omens: ["dextral"], minLevel: 40 });
  if (state.mods.some((m) => m.pool === "desecrated" && m.slot === "prefix")) descPrefix++;
}
console.log(`Dextral Necromancy: desecrated mod landed on a PREFIX ${descPrefix}/3000 times (expect 0)`);
