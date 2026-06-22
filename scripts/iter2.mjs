import { findStats } from "../src/sources/tradeStatic.js";
import { valueItem } from "../src/sources/valuation.js";
import { currencyRate } from "../src/sources/tradeLive.js";
const L="Runes of Aldur";
const pick = async (q,re)=> (await findStats(q,10)).find(s=>s.type==="explicit" && (!re||re.test(s.text)));
const atkLvl = await pick("Level of all Attack Skills");
const attr = await pick("increased Attributes", /^#% increased Attributes$/);
const spellLvl = { id:"explicit.stat_124131830" };
console.log("stats:", {atk:atkLvl?.id, attr:attr?.id});
// Candidate crafts: [label, category, driverStat, driverMin, essenceId]
const cands = [
  ["Quarterstaff +2 atk skills (monk)", "weapon.warstaff", atkLvl?.id, 2, "perfect-essence-of-battle"],
  ["Amulet 10%+ Attributes (stacker)", "accessory.amulet", attr?.id, 10, "perfect-essence-of-the-infinite"],
  ["Wand +3 spell skills (caster)", "weapon.wand", spellLvl.id, 3, "perfect-essence-of-sorcery"],
];
for (const [label,cat,stat,min,essId] of cands) {
  if(!stat){ console.log(`\n${label}: stat not found`); continue; }
  const base = await valueItem(L, { category:cat, rarity:"normal", corrupted:false }, 3).catch(()=>null);
  const sale = await valueItem(L, { category:cat, corrupted:false, stats:[{id:stat,min}] }, 5);
  let ess="?"; try{ const r=await currencyRate(L,essId,"exalted",6); ess=`${r.bestRate}/${r.medianRate}ex`; }catch{}
  console.log(`\n${label}`);
  console.log(`  bare base (normal): ${base?.cheapest?.divines?.toFixed(2)??"?"}div`);
  console.log(`  sale w/ driver: cheapest ${sale.cheapest?.divines?.toFixed(2)}div, median ${sale.median?.divines?.toFixed(2)}div, ${sale.liquidity} listings`);
  console.log(`  essence ${essId}: ${ess}`);
}
process.exit(0);
