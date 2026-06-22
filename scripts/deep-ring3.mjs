import { findStats } from "../src/sources/tradeStatic.js";
import { valueItem } from "../src/sources/valuation.js";
import { search, fetchListings } from "../src/sources/tradeLive.js";
const L="Runes of Aldur"; const clean=s=>s.replace(/\[([^\]]*)\]/g,(_,x)=>x.split('|').pop());
const addFire="explicit.stat_1573130764", life="explicit.stat_3299347043";
const cspd=(await findStats("increased Cast Speed",6)).find(s=>s.type==="explicit"&&/^#% increased Cast Speed$/.test(s.text))?.id;
const addCold=(await findStats("Adds # to # Cold damage to Attacks",4)).find(s=>s.type==="explicit")?.id;
const addLight=(await findStats("Adds # to # Lightning damage to Attacks",4)).find(s=>s.type==="explicit")?.id;
// richer combos
const c1=await valueItem(L,{category:"accessory.ring",corrupted:false,stats:[{id:addFire,min:15},{id:addCold,min:10},{id:addLight,min:10}]},3);
console.log(`ring TRIPLE added dmg (fire+cold+light to attacks): ${c1.cheapest?.divines?.toFixed(2)}d med ${c1.median?.divines?.toFixed(2)}d (${c1.liquidity})`);
const c2=await valueItem(L,{category:"accessory.ring",corrupted:false,stats:[{id:addFire,min:20},{id:life,min:80},{id:cspd,min:18}]},3);
console.log(`ring [added fire + 80life + 18% cast speed]: ${c2.cheapest?.divines?.toFixed(2)}d med ${c2.median?.divines?.toFixed(2)}d (${c2.liquidity})`);
// high-value end: what's in a 6-15div ring?
const s=await search(L,{category:"accessory.ring",minPrice:6,maxPrice:15,priceCurrency:"divine",corrupted:false,sort:"asc"});
console.log(`\nrings 6-15div: ${s.total}. sample:`);
const f=await fetchListings(s.result.slice(0,4),s.id);
for(const r of f.result.filter(Boolean)) console.log(`  ${r.listing?.price?.amount}d: ${(r.item?.explicitMods||[]).map(clean).join(", ").slice(0,140)}`);
process.exit(0);
