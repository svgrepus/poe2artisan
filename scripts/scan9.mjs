import { search, fetchListings } from "../src/sources/tradeLive.js";
const L="Runes of Aldur"; const clean=s=>s.replace(/\[([^\]]*)\]/g,(_,x)=>x.split('|').pop());
// jewels = 95% usage, unexplored. What drives a rare jewel 1-4div?
for(const [lbl,cat] of [["JEWEL","jewel"],["JEWEL.abyss","jewel.abyss"]]){
  try{
    const s=await search(L,{category:cat,minPrice:1,maxPrice:4,priceCurrency:"divine",corrupted:false,sort:"asc"});
    console.log(`\n=== ${lbl}: ${s.total} listings 1-4div ===`);
    const f=await fetchListings(s.result.slice(0,4),s.id);
    for(const r of f.result.filter(Boolean)){ console.log(`  ${r.listing?.price?.amount}${r.listing?.price?.currency?.[0]} ${r.item?.typeLine}`);
      for(const m of (r.item?.explicitMods||[])) console.log(`     ${clean(m)}`); }
  }catch(e){console.log(`${lbl}: err ${e.message.slice(0,40)}`);}
}
process.exit(0);
