/**
 * Phase-4 validation #2: Greater/Perfect tier floors, fracture, and omen targeting.
 * Run: npx tsx scripts/probe-craft2.ts
 */
import { getPoolMods } from "../src/sources/poe2db.js";
import { eligibleAdds, type ItemState } from "../src/craft/state.js";
import { simulateCraft } from "../src/craft/sim.js";

const CLASS = "Wands";
const ILVL = 82;
const pool = await getPoolMods(CLASS, "normal");
const rare: ItemState = { rarity: "rare", itemLevel: ILVL, mods: [] };

// 1) Tier floor: how many addable prefix tiers survive plain vs greater(35) vs perfect(50)?
for (const min of [undefined, 35, 50]) {
  const elig = eligibleAdds(rare, pool, { minLevel: min }).filter((m) => m.slot === "prefix");
  console.log(`prefix tiers with minLevel=${min ?? "none"}: ${elig.length}`);
}

// 2) Greater Exalted should raise the chance of hitting a HIGH-tier spell-damage roll vs plain exalt.
for (const op of ["exalted", "greater_exalted", "perfect_exalted"]) {
  const r = await simulateCraft({
    classSlug: CLASS,
    start: rare,
    recipe: [{ op }],
    target: { all: [{ textIncludes: "increased spell damage" }] },
    trials: 100000,
  });
  console.log(`P(${op} -> any 'increased spell damage') = ${(r.successRate * 100).toFixed(2)}%`);
}

// 3) Omen targeting: Sinistral Exaltation should ONLY ever add a prefix.
const omenTest = await simulateCraft({
  classSlug: CLASS,
  start: { rarity: "rare", itemLevel: ILVL, mods: [{ slot: "prefix", text: "seed prefix", family: ["seedP"], name: "seed", level: 1, weight: 0, pool: "normal" }] },
  recipe: [{ op: "exalted", omens: ["dextral"] }], // force a suffix
  target: { all: [{ textIncludes: "to maximum mana" }] }, // mana is a prefix -> should be ~0 via dextral
  trials: 30000,
});
console.log(`\nDextral exalt then look for a PREFIX mod (mana): ${(omenTest.successRate * 100).toFixed(2)}% (expect ~0, omen forced suffix)`);

// 4) Fracture needs >=4 mods: alch (4 mods) then fracture, confirm one mod gets locked.
const frac = await simulateCraft({
  classSlug: CLASS,
  start: { rarity: "normal", itemLevel: ILVL, mods: [] },
  recipe: [{ op: "alchemy" }, { op: "fracture" }],
  target: { all: [{ textIncludes: "increased spell damage" }] },
  trials: 20000,
});
console.log("fracture step avg spend:", frac.avgCurrencySpent, "(fracture should be ~1)");
