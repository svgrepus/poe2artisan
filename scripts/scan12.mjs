import { search, fetchListings } from "../src/sources/tradeLive.js";
const L="Runes of Aldur"; const clean=s=>s.replace(/\[([^\]]*)\]/g,(_,x)=>x.split('|').pop());
// final exhaustiveness: last untouched item types, what's in the 2-4div band
for(const [lbl,cat] of [["SHIELD","armour.shield"],["FOCUS","armour.focus"],["QUIVER","armour.quiver"],["CHARM","flask.charm"],["FLASK","flask"]]){
  try{ const s=await search(L,{category:cat,minPrice:2,maxPrice:4,priceCurrency:"divine",corrupted:false,sort:"asc"});
    console.log(`\n=== ${lbl}: ${s.total} listings 2-4div ===`);
    const f=await fetchListings(s.result.slice(0,2),s.id);
    for(const r of f.result.filter(Boolean)){ console.log(`  ${r.listing?.price?.amount}${r.listing?.price?.currency?.[0]} ${r.item?.typeLine}`);
      for(const m of (r.item?.explicitMods||[]).slice(0,5)) console.log(`     ${clean(m)}`); }
  }catch(e){console.log(`${lbl}: err ${e.message.slice(0,40)}`);}
}
process.exit(0);
