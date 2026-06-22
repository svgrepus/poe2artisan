/**
 * Validate essence (guaranteed mod) and desecration (choose-1-of-3 + Echoes reroll).
 * Run: npx tsx scripts/probe-essence-desec.ts
 */
import { getPoolMods } from "../src/sources/poe2db.js";
import { simulateCraft } from "../src/craft/sim.js";

const CLASS = "Wands";
const ILVL = 82;

// --- Essence: Perfect Essence of Sorcery guarantees "+Level of all Spell Skills" (a SUFFIX on wands).
// Model: magic item, essence places the guaranteed suffix, then fill.
const ess = await simulateCraft({
  classSlug: CLASS,
  start: { rarity: "magic", itemLevel: ILVL, mods: [{ slot: "prefix", text: "seed", family: ["seedP"], name: "s", level: 1, weight: 0, pool: "normal" }] },
  recipe: [
    { op: "essence", guarantee: { text: "+5 to Level of all Spell Skills", slot: "suffix", family: ["GlobalSkillGemLevel"] } },
    { op: "exalted", untilFull: true },
  ],
  target: { all: [{ textIncludes: "level of all spell skills", label: "+spell levels" }] },
  trials: 20000,
});
console.log(`Essence guarantees +spell levels: success ${(ess.successRate * 100).toFixed(1)}% (expect 100%)`);

// --- Desecration: how many desecrated mods exist, and does choose-1-of-3 beat a single draw?
const desPool = await getPoolMods(CLASS, "desecrated");
console.log(`\ndesecrated pool size for ${CLASS}: ${desPool.length}`);
const targetText = desPool[0]?.text?.toLowerCase().split(" ").slice(0, 3).join(" ") ?? "damage";
console.log(`(targeting a desecrated mod containing: "${targetText}")`);

const desecVariants: (("echoes")[] | undefined)[] = [undefined, ["echoes"]];
for (const omens of desecVariants) {
  const d = await simulateCraft({
    classSlug: CLASS,
    start: { rarity: "rare", itemLevel: ILVL, mods: [
      { slot: "prefix", text: "p1", family: ["a"], name: "p1", level: 1, weight: 0, pool: "normal" },
      { slot: "suffix", text: "s1", family: ["b"], name: "s1", level: 1, weight: 0, pool: "normal" },
    ] },
    recipe: [{ op: "desecration", omens, minLevel: 40 }],
    target: { all: [{ textIncludes: targetText }] },
    trials: 30000,
  });
  console.log(`desecration${omens ? " + Omen of Echoes" : "            "}: P(hit target) = ${(d.successRate * 100).toFixed(2)}%  warnings=${d.warnings.length}`);
}
