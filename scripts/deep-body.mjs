import { search, fetchListings } from "../src/sources/tradeLive.js";
const L="Runes of Aldur"; const clean=s=>s.replace(/\[([^\]]*)\]/g,(_,x)=>x.split('|').pop());
const s=await search(L,{category:"armour.chest",minPrice:6,maxPrice:20,priceCurrency:"divine",corrupted:false,sort:"asc"});
console.log(`bodies 6-20div (non-corrupt): ${s.total} listings`);
const f=await fetchListings(s.result.slice(0,6),s.id);
const tally={};
for(const r of f.result.filter(Boolean)){ const mods=(r.item?.explicitMods||[]).map(clean); const sockets=(r.item?.sockets||[]).length||(JSON.stringify(r.item).match(/"S"/g)||[]).length;
  console.log(`  ${r.listing?.price?.amount}d ${r.item?.typeLine}(i${r.item?.ilvl}): ${mods.join(", ").slice(0,130)}`);
  for(const m of mods){const k=m.replace(/[0-9.]+/g,"#").replace(/\s+/g," ").trim().slice(0,40);tally[k]=(tally[k]||0)+1;}}
console.log("\nrecurring in HIGH-value bodies:");
Object.entries(tally).sort((a,b)=>b[1]-a[1]).slice(0,8).forEach(([k,n])=>console.log(`  ${n}x ${k}`));
process.exit(0);
