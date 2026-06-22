import { findStats } from "../src/sources/tradeStatic.js";
import { valueItem } from "../src/sources/valuation.js";
const L="Runes of Aldur";
const pick = async (q,re)=> (await findStats(q,12)).find(s=>s.type==="explicit" && (!re||re.test(s.text)));
const S = {
  spell: "explicit.stat_124131830",
  minion: "explicit.stat_2162097452",
  attack: (await pick("Level of all Attack Skills"))?.id,
  melee: (await pick("Level of all Melee Skills"))?.id,
  proj: (await pick("Level of all Projectile Skills"))?.id,
};
// [label, category, stat, buyTier, sellTier]
const C = [
  ["spell amulet 3->4","accessory.amulet",S.spell,3,4],
  ["spell wand 3->4","weapon.wand",S.spell,3,4],
  ["spell staff 5->6","weapon.staff",S.spell,5,6],
  ["spell amulet 2->3","accessory.amulet",S.spell,2,3],
  ["minion amulet 3->4","accessory.amulet",S.minion,3,4],
  ["minion sceptre 4->5","weapon.sceptre",S.minion,4,5],
  ["attack amulet 2->3","accessory.amulet",S.attack,2,3],
  ["melee amulet 2->3","accessory.amulet",S.melee,2,3],
  ["proj amulet 2->3","accessory.amulet",S.proj,2,3],
  ["proj quiver 2->3","armour.quiver",S.proj,2,3],
];
const div = (v)=> v==null?"?":v.toFixed(2);
for (const [label,cat,stat,n,n1] of C) {
  if(!stat){ console.log(`${label}: NO STAT`); continue; }
  try {
    const buy = await valueItem(L, { category:cat, corrupted:false, stats:[{id:stat,min:n,max:n}] }, 3);
    const sell = await valueItem(L, { category:cat, corrupted:false, stats:[{id:stat,min:n1}] }, 3);
    const gap = (sell.cheapest?.divines!=null && buy.cheapest?.divines!=null) ? (sell.cheapest.divines/Math.max(buy.cheapest.divines,0.01)).toFixed(0) : "?";
    console.log(`${label.padEnd(22)} buy +${n}=${div(buy.cheapest?.divines)}d (${buy.liquidity}lst) -> sell +${n1}=${div(sell.cheapest?.divines)}d (${sell.liquidity}lst)  GAP ~${gap}x`);
  } catch(e){ console.log(`${label}: err ${e.message.slice(0,30)}`); }
}
process.exit(0);
