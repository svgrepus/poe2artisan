import { search, fetchListings } from "../src/sources/tradeLive.js";
const L="Runes of Aldur"; const clean=s=>s.replace(/\[([^\]]*)\]/g,(_,x)=>x.split('|').pop());
const SPELL="explicit.stat_124131830", LIFE="explicit.stat_3299347043"; // life pseudo? use explicit life
const lifeStat="explicit.stat_3299347043";
// The BASE to buy: +3 spell + good support mods (life + a resist), NON-corrupt, securable, cheapest
const s = await search(L, { category:"accessory.amulet", corrupted:false, stats:[{id:SPELL,min:3,max:3},{id:lifeStat,min:70}], sort:"asc" });
console.log(`+3 spell + 70+ life amulet base: ${s.total} listings`);
const f = await fetchListings(s.result.slice(0,6), s.id);
for (const r of f.result.filter(Boolean)) console.log(`  ${r.listing?.price?.amount} ${r.listing?.price?.currency} ${r.item?.rarity} | ${(r.item?.explicitMods||[]).map(clean).join(", ").slice(0,110)}`);
process.exit(0);
