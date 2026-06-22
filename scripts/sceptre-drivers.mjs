import { findStats } from "../src/sources/tradeStatic.js";
import { priceDrivers } from "../src/sources/valuation.js";
import { getModsView, getPoolMods } from "../src/sources/poe2db.js";
const L="Runes of Aldur";
const pick = async (q,re) => (await findStats(q,8)).find(s=>s.type==="explicit" && (!re||re.test(s.text)));
const minion = await pick("Level of all Minion Skills");
const spirit = await pick("increased Spirit", /^#% increased Spirit$/);
const presence = await pick("Allies in your Presence deal", /increased Damage/);
console.log("stats:", {minion:minion?.id, spirit:spirit?.id, presence:presence?.id});
// What drives a minion sceptre's price (securable)?
const r = await priceDrivers(L, { category:"weapon.sceptre" }, [
  { id: minion.id, min: 4, label:"+4 Minion levels" },
  { id: spirit.id, min: 40, label:"40%+ Spirit" },
  { id: presence.id, min: 50, label:"Presence +50% dmg" },
]);
console.log(`\nbase sceptre floor ${r.baseFloor.divines?.toFixed(2)}div | loaded(all3) ${r.loadedFloor.divines?.toFixed(2)}div (${r.loadedFloor.listings} listings)`);
for (const d of r.drivers) console.log(`  ${d.label.padEnd(20)} remove->${d.floorWithoutExalted?.toFixed(0)}ex (${d.floorWithoutListings} lst); adds ~${d.marginalDivines?.toFixed(2)}div`);
// craftability: sceptre minion-levels + spirit tiers/weights, and essence pool
const pool = await getPoolMods("Sceptres","normal");
console.log("\nsceptre +minion levels tiers:", pool.filter(p=>/Level of all Minion Skills/i.test(p.text)).map(p=>`+${p.text.match(/\+?(\d)/)?.[1]}@lvl${p.level}/w${p.weight}`).join(" "));
const mv = await getModsView("Sceptres");
const clean = s=>s.replace(/<[^>]*>/g,'').replace(/\[([^\]]*)\]/g,(_,x)=>x.split('|').pop()).replace(/\s+/g,' ').trim();
console.log("sceptre ESSENCE pool mods:", (mv.essence||[]).map(m=>clean(m.str).slice(0,40)).slice(0,12).join(" | "));
process.exit(0);
