import { search, fetchListings } from "../src/sources/tradeLive.js";
import { findStats } from "../src/sources/tradeStatic.js";
import { valueItem } from "../src/sources/valuation.js";
const L="Runes of Aldur"; const clean=s=>s.replace(/\[([^\]]*)\]/g,(_,x)=>x.split('|').pop());
// 1) sample 8 actual 2-3 div rings -> tally what recurs (the real targets)
const s=await search(L,{category:"accessory.ring",minPrice:2,maxPrice:3,priceCurrency:"divine",corrupted:false,sort:"asc"});
console.log(`rings 2-3div: ${s.total} listings. sample mods:`);
const f=await fetchListings(s.result.slice(0,8),s.id);
const tally={};
for(const r of f.result.filter(Boolean)){ const mods=(r.item?.explicitMods||[]).map(clean);
  console.log(`  ${r.listing?.price?.amount}d: ${mods.join(", ").slice(0,140)}`);
  for(const m of mods){ const k=m.replace(/[0-9.]+/g,"#").replace(/\s+/g," ").trim().slice(0,40); tally[k]=(tally[k]||0)+1; } }
console.log("\nRECURRING mods (driver candidates):");
Object.entries(tally).sort((a,b)=>b[1]-a[1]).slice(0,10).forEach(([k,n])=>console.log(`  ${n}x  ${k}`));
process.exit(0);
