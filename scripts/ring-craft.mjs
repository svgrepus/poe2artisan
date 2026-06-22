import { valueItem } from "../src/sources/valuation.js";
const L="Runes of Aldur";
const totRes="pseudo.pseudo_total_elemental_resistance", totLife="pseudo.pseudo_total_life", life="explicit.stat_3299347043";
// the BUY: ring just BELOW the 150 breakpoint (catalyst +20% will cross it), with life already high
for(const [tr1,tr2,tl] of [[120,135,110],[125,140,110],[110,128,110]]){
  const v=await valueItem(L,{category:"accessory.ring",corrupted:false,stats:[{id:totRes,min:tr1,max:tr2},{id:totLife,min:tl}]},3);
  console.log(`BUY ring totalRes ${tr1}-${tr2}% + life>=${tl}: cheapest ${v.cheapest?.divines?.toFixed(2)}d (${v.liquidity} lst)`);
}
// confirm the SELL tier
const sell=await valueItem(L,{category:"accessory.ring",corrupted:false,stats:[{id:totRes,min:150},{id:totLife,min:110}]},3);
console.log(`SELL ring totalRes>=150% + life>=110: cheapest ${sell.cheapest?.divines?.toFixed(2)}d med ${sell.median?.divines?.toFixed(2)}d (${sell.liquidity} lst)`);
process.exit(0);
