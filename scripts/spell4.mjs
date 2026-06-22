import { findStats } from "../src/sources/tradeStatic.js";
// Find ALL stat variants related to spell skill levels + generic all-skills
console.log("=== 'Level of all Spell Skills' variants ===");
for (const s of await findStats("Level of all Spell Skills", 12)) console.log(`  [${s.type}] ${s.id} | ${s.text}`);
console.log("\n=== generic 'Level of all Skills' (stacks onto spells) ===");
for (const s of await findStats("to Level of all Skills", 8)) console.log(`  [${s.type}] ${s.id} | ${s.text}`);
console.log("\n=== pseudo totals (trade sums sources) ===");
for (const s of await findStats("total to Level", 10)) console.log(`  [${s.type}] ${s.id} | ${s.text}`);
process.exit(0);
