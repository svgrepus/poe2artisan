/**
 * Phase-4 validation: prove the Monte Carlo craft simulator agrees with analytic odds,
 * then run a realistic budget-relevant scenario. Run: npx tsx scripts/probe-craft.ts
 */
import { getPoolMods } from "../src/sources/poe2db.js";
import { eligibleAdds, type ItemState } from "../src/craft/state.js";
import { simulateCraft } from "../src/craft/sim.js";

const CLASS = "Wands";
const ILVL = 80;

// ---- 1) Analytic single-exalt: chance the next exalt on an EMPTY rare adds "increased Spell Damage"
const pool = await getPoolMods(CLASS, "normal");
const empty: ItemState = { rarity: "rare", itemLevel: ILVL, mods: [] };
const elig = eligibleAdds(empty, pool);
const total = elig.reduce((s, m) => s + m.weight, 0);
const spell = elig.filter((m) => m.text.toLowerCase().includes("increased spell damage"));
const spellW = spell.reduce((s, m) => s + m.weight, 0);
console.log(`ilvl ${ILVL} ${CLASS}: ${elig.length} addable tiers, total weight ${total}`);
console.log(`analytic P(one exalt -> 'increased Spell Damage' tier) = ${(spellW / total * 100).toFixed(2)}%`);

// Monte Carlo of the same single exalt:
const mc1 = await simulateCraft({
  classSlug: CLASS,
  start: empty,
  recipe: [{ op: "exalted" }],
  target: { all: [{ textIncludes: "increased spell damage", label: "spell dmg" }] },
  trials: 200000,
});
console.log(`MC      P(one exalt -> spell dmg)               = ${(mc1.successRate * 100).toFixed(2)}%`);

// ---- 2) Realistic: alchemy a fresh wand, exalt to full, want BOTH spell dmg AND +mana
const mc2 = await simulateCraft({
  classSlug: CLASS,
  start: { rarity: "normal", itemLevel: ILVL, mods: [] },
  recipe: [{ op: "alchemy" }, { op: "exalted", untilFull: true }],
  target: {
    all: [
      { textIncludes: "increased spell damage", label: "increased spell damage" },
      { textIncludes: "maximum mana", label: "maximum mana" },
    ],
  },
  trials: 50000,
});
console.log("\nScenario: alch + exalt-to-full, want spell dmg AND max mana");
console.log(`  full-target success: ${(mc2.successRate * 100).toFixed(2)}%`);
for (const r of mc2.requirementHitRate)
  console.log(`  each: ${r.label} -> ${(r.rate * 100).toFixed(2)}%`);
console.log("  avg currency:", mc2.avgCurrencySpent);
if (mc2.warnings.length) console.log("  warnings:", mc2.warnings);
