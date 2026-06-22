import { findStats } from "../src/sources/tradeStatic.js";
import { valueItem } from "../src/sources/valuation.js";
const L="Runes of Aldur";
const pick = async (q,re)=> (await findStats(q,12)).find(s=>s.type==="explicit" && (!re||re.test(s.text)));
const ms = (await pick("increased Movement Speed"))?.id;
const aspd = (await pick("increased Attack Speed"))?.id;
const spirit = (await pick("to Spirit", /^#? ?to Spirit$/))?.id || "explicit.stat_3981240776";
const minion = "explicit.stat_2162097452";
const life = "explicit.stat_3299347043";
const manaPct = (await pick("increased maximum Mana", /^#% increased maximum Mana$/))?.id;
// [slot, category, driverLabel, stat, min]
const C = [
  ["BOOTS 30% move", "armour.boots", "30% MS", ms, 30],
  ["BOOTS 35% move", "armour.boots", "35% MS", ms, 35],
  ["BODY +spirit", "armour.chest", "+30 Spirit", spirit, 30],
  ["HELMET +minion", "armour.helmet", "+2 minion", minion, 2],
  ["GLOVES atk spd", "armour.gloves", "15% atkspd", aspd, 15],
  ["BELT high life", "accessory.belt", "+150 life", life, 150],
  ["RING +mana%", "accessory.ring", "%mana", manaPct, 4],
];
for (const [slot,cat,lbl,stat,min] of C) {
  if(!stat){ console.log(`${slot}: no stat`); continue; }
  try {
    const drv = await valueItem(L, { category:cat, corrupted:false, stats:[{id:stat,min}] }, 3);
    console.log(`${slot.padEnd(16)} ${lbl.padEnd(12)}: cheapest ${drv.cheapest?.divines?.toFixed(2)}d, median ${drv.median?.divines?.toFixed(2)}d (${drv.liquidity} lst)`);
  } catch(e){ console.log(`${slot}: err ${e.message.slice(0,30)}`); }
}
process.exit(0);
