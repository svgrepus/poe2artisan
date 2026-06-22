import { findStats } from "../src/sources/tradeStatic.js";
import { valueItem, priceDrivers } from "../src/sources/valuation.js";
import { getPoolMods } from "../src/sources/poe2db.js";
const L = "Runes of Aldur";
const minion = (await findStats("Level of all Minion Skills", 4)).find(s=>s.type==="explicit");
const spirit = (await findStats("to Spirit", 8)).find(s=>s.type==="explicit" && /^\+?# to Spirit$/.test(s.text));
const life = (await findStats("to maximum Life", 4)).find(s=>s.type==="explicit");
console.log("minion stat:", minion?.id);
// 1) Standalone value of +minion levels on amulet at each tier (+ liquidity)
for (const m of [1,2,3]) {
  const v = await valueItem(L, { category: "accessory.amulet", stats: [{ id: minion.id, min: m }] }, 5);
  console.log(`  amulet +${m} Minion levels: ${v.liquidity} listings, cheapest ${v.cheapest?.divines?.toFixed(2)}div`);
}
// 2) Marginal drivers on a minion amulet profile
const r = await priceDrivers(L, { category: "accessory.amulet" }, [
  { id: minion.id, min: 2, label: "+2 Minion levels" },
  { id: spirit.id, min: 30, label: "+30 Spirit" },
  { id: life.id, min: 80, label: "+80 Life" },
]);
console.log(`\nminion-amulet base floor ${r.baseFloor.divines?.toFixed(2)}div | loaded ${r.loadedFloor.divines?.toFixed(2)}div (${r.loadedFloor.listings} listings)`);
for (const d of r.drivers) console.log(`  ${d.label.padEnd(18)} -> removing drops to ${d.floorWithoutExalted?.toFixed(0)}ex (${d.floorWithoutListings} listings); adds ~${d.marginalDivines?.toFixed(2)}div`);
// 3) craftability: minion-levels tiers/weight on amulets
const pool = await getPoolMods("Amulets","normal");
const mm = pool.filter(p=>/Level of all Minion Skills/i.test(p.text));
console.log("\namulet minion-levels mod tiers:", mm.map(p=>`+${p.text.match(/\+(\d)/)?.[1]}@lvl${p.level}/w${p.weight}`).join(" "));
process.exit(0);
