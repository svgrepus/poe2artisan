import { findStats } from "../src/sources/tradeStatic.js";
import { valueItem } from "../src/sources/valuation.js";
const L="Runes of Aldur";
const spell="explicit.stat_124131830", minion="explicit.stat_2162097452";
const fireSpell=(await findStats("Level of all Fire Spell Skills",4)).find(s=>s.type==="explicit")?.id;
// breakpoint gaps: buy tier N (exact) vs sell tier N+1
const C = [
  ["Staff spell 5->6 (catalyst 20%, NO essence)","weapon.staff",spell,5,6],
  ["Wand fire-spell 4->5 (catalyst 25%)","weapon.wand",fireSpell,4,5],
  ["Helmet minion 2->3 (+1 stacking)","armour.helmet",minion,2,3],
  ["Amulet minion 3->4 (+1 stacking)","accessory.amulet",minion,3,4],
];
for (const [lbl,cat,stat,n,n1] of C) {
  if(!stat){console.log(`${lbl}: no stat`);continue;}
  try{
    const buy=await valueItem(L,{category:cat,corrupted:false,stats:[{id:stat,min:n,max:n}]},3);
    const sell=await valueItem(L,{category:cat,corrupted:false,stats:[{id:stat,min:n1}]},3);
    console.log(`${lbl}\n   buy +${n}=${buy.cheapest?.divines?.toFixed(2)}d(${buy.liquidity}) -> sell +${n1}=${sell.cheapest?.divines?.toFixed(2)}d(${sell.liquidity})`);
  }catch(e){console.log(`${lbl}: err ${e.message.slice(0,30)}`);}
}
process.exit(0);
