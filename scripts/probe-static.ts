/**
 * Phase 0 sanity check: hit the real (open) trade2 static endpoints and prove the
 * caching client + lookups work end-to-end. Run: npm run probe:static
 */
import {
  getLeagues,
  getAllStats,
  findStats,
  findBases,
} from "../src/sources/tradeStatic.js";

const leagues = await getLeagues();
console.log("Leagues:", leagues.map((l) => l.id).join(", "));

const stats = await getAllStats();
console.log(`\nTotal stat filters: ${stats.length}`);

console.log('\nfindStats("level of all spell skills"):');
for (const s of await findStats("level of all spell skills", 5)) {
  console.log(`  [${s.type}] ${s.id}  ::  ${s.text}`);
}

console.log('\nfindBases("amulet"):');
const bases = await findBases("amulet", 8);
for (const b of bases) console.log(`  ${b.type}${b.name ? ` (${b.name})` : ""}`);
