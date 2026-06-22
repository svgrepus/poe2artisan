import { search, fetchListings } from "../src/sources/tradeLive.js";
const L="Runes of Aldur"; const clean=s=>s.replace(/\[([^\]]*)\]/g,(_,x)=>x.split('|').pop());
const melee="explicit.stat_9187492";
// OPTIMAL melee base: +3 melee with MANY good mods (lower brick risk) — survey what cheap +3 melee bases look like
const s=await search(L,{category:"accessory.amulet",rarity:"rare",corrupted:false,stats:[{id:melee,min:3,max:3},{id:"explicit.stat_3299347043",min:70}],sort:"asc"});
console.log(`+3 melee + 70life rare bases: ${s.total} listings (the BUY target)`);
const f=await fetchListings(s.result.slice(0,6),s.id);
for(const r of f.result.filter(Boolean)){ const mc=(r.item?.explicitMods||[]).length;
  console.log(`  ${r.listing?.price?.amount}${r.listing?.price?.currency?.[0]} [${mc}mods] ${(r.item?.explicitMods||[]).map(clean).join(", ").slice(0,120)}`);}
process.exit(0);
