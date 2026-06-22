/**
 * Validate the soft-floor fallback: per-family, if the floor excludes all tiers of a family,
 * its highest tier is re-admitted (below floor). Run: npx tsx scripts/probe-softfloor.ts
 */
import { getPoolMods } from "../src/sources/poe2db.js";
import { eligibleAdds, type ItemState } from "../src/craft/state.js";

const pool = await getPoolMods("Wands", "normal");
const rare: ItemState = { rarity: "rare", itemLevel: 82, mods: [] };
const FLOOR = 50;

const soft = eligibleAdds(rare, pool, { minLevel: FLOOR });
// A naive hard filter for comparison:
const hard = eligibleAdds(rare, pool).filter((m) => m.level >= FLOOR);

const subThreshold = soft.filter((m) => m.level < FLOOR);
console.log(`Floor ${FLOOR}: soft-floor pool = ${soft.length} tiers, naive hard = ${hard.length} tiers`);
console.log(`Sub-threshold fallback tiers admitted by soft floor: ${subThreshold.length}`);
console.log("Examples of families that 'top out' below the floor (fallback rolled):");
for (const m of subThreshold.slice(0, 8))
  console.log(`  level ${m.level} (< ${FLOOR})  [${m.family.join(",")}]  ${m.text}`);

// Each such family must have NO tier >= floor in the base pool (the fallback condition).
const base = eligibleAdds(rare, pool);
const ok = subThreshold.every((m) => {
  const fam = m.family.join("|");
  return !base.some((b) => b.family.join("|") === fam && b.level >= FLOOR);
});
console.log(`\nFallback condition holds for every admitted sub-threshold tier: ${ok ? "YES ✓" : "NO ✗"}`);
