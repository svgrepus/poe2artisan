import { search, fetchListings } from "../src/sources/tradeLive.js";
const L="Runes of Aldur"; const clean=s=>s.replace(/\[([^\]]*)\]/g,(_,x)=>x.split('|').pop());
const s=await search(L,{category:"accessory.ring",minPrice:8,maxPrice:25,priceCurrency:"divine",corrupted:false,sort:"asc"});
console.log(`rings 8-25div: ${s.total} listings`);
const f=await fetchListings(s.result.slice(0,6),s.id);
const tally={};
for(const r of f.result.filter(Boolean)){ const mods=(r.item?.explicitMods||[]).map(clean);
  console.log(`  ${r.listing?.price?.amount}d ${r.item?.typeLine}: ${mods.join(", ").slice(0,135)}`);
  for(const m of mods){const k=m.replace(/[0-9.]+/g,"#").replace(/\s+/g," ").trim().slice(0,42);tally[k]=(tally[k]||0)+1;}}
console.log("\nrecurring in HIGH-value rings:");
Object.entries(tally).sort((a,b)=>b[1]-a[1]).slice(0,8).forEach(([k,n])=>console.log(`  ${n}x ${k}`));
process.exit(0);
