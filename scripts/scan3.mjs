import { search, fetchListings } from "../src/sources/tradeLive.js";
import { findStats } from "../src/sources/tradeStatic.js";
import { valueItem } from "../src/sources/valuation.js";
const L="Runes of Aldur"; const clean=s=>s.replace(/\[([^\]]*)\]/g,(_,x)=>x.split('|').pop());
const melee=(await findStats("Level of all Melee Skills",4)).find(s=>s.type==="explicit")?.id;
// A) how are +4 melee amulets made? inspect mods (look for maxquality mod = catalyst, or +1 all skills = stacking)
const s=await search(L,{category:"accessory.amulet",corrupted:false,stats:[{id:melee,min:4}],sort:"asc"});
console.log(`+4 melee amulets (${s.total}):`);
const f=await fetchListings(s.result.slice(0,4),s.id);
for(const r of f.result.filter(Boolean)) console.log(`  ${r.listing?.price?.amount}${r.listing?.price?.currency?.[0]} q${r.item?.quality||0} | ${(r.item?.explicitMods||[]).map(clean).join(", ").slice(0,130)}`);
// B) ring catalyst resistance threshold flip: price gap at a fire-res search breakpoint
const fire=(await findStats("to Fire Resistance",6)).find(s=>s.type==="explicit"&&/^#% to Fire Resistance$/.test(s.text))?.id;
for(const [lo,hi] of [[30,42]]){
  const a=await valueItem(L,{category:"accessory.ring",corrupted:false,stats:[{id:fire,min:lo,max:lo+5}]},2);
  const b=await valueItem(L,{category:"accessory.ring",corrupted:false,stats:[{id:fire,min:hi}]},2);
  console.log(`\nring fire-res ${lo}% = ${a.cheapest?.divines?.toFixed(2)}d vs ${hi}%+ = ${b.cheapest?.divines?.toFixed(2)}d (catalyst +20% bridges this)`);
}
process.exit(0);
