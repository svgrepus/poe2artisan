import { findStats } from "../src/sources/tradeStatic.js";
import { valueItem } from "../src/sources/valuation.js";
const L="Runes of Aldur";
const pick=async(q,re)=>(await findStats(q,12)).find(s=>s.type==="explicit"&&(!re||re.test(s.text)));
const ms=(await pick("increased Movement Speed"))?.id;
const spirit="explicit.stat_3981240776";
const es=(await pick("increased Energy Shield",/^#% increased Energy Shield$/))?.id;
const aspd=(await pick("increased Attack Speed"))?.id;
const life="explicit.stat_3299347043";
const fire=(await pick("to Fire Resistance",/^#% to Fire Resistance$/))?.id;
// per slot: base (magic + driver) vs sale (driver + life + a resist)
const C=[
  ["BOOTS","armour.boots",[{id:ms,min:30}], [{id:ms,min:30},{id:life,min:70},{id:fire,min:25}]],
  ["BODY","armour.chest",[{id:spirit,min:25}], [{id:spirit,min:25},{id:life,min:70},{id:fire,min:25}]],
  ["HELMET","armour.helmet",[{id:es,min:50}], [{id:es,min:60},{id:life,min:70},{id:fire,min:25}]],
  ["GLOVES","armour.gloves",[{id:aspd,min:12}], [{id:aspd,min:12},{id:life,min:70},{id:fire,min:25}]],
  ["BELT","accessory.belt",[{id:life,min:120}], [{id:life,min:150},{id:fire,min:30}]],
  ["RING","accessory.ring",[{id:life,min:70}], [{id:life,min:70},{id:fire,min:30},{id:(await pick("to Cold Resistance",/^#% to Cold Resistance$/))?.id,min:30}]],
];
for (const [slot,cat,baseStats,saleStats] of C) {
  try{
    const base=await valueItem(L,{category:cat,rarity:"magic",corrupted:false,stats:baseStats},3);
    const sale=await valueItem(L,{category:cat,corrupted:false,stats:saleStats},3);
    console.log(`${slot.padEnd(8)} base(magic+driver) ${base.cheapest?.divines?.toFixed(2)}d(${base.liquidity}) -> sale(combo) cheapest ${sale.cheapest?.divines?.toFixed(2)}d / med ${sale.median?.divines?.toFixed(2)}d (${sale.liquidity})`);
  }catch(e){console.log(`${slot}: err ${e.message.slice(0,40)}`);}
}
process.exit(0);
