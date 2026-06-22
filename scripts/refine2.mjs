import { search, fetchListings } from "../src/sources/tradeLive.js";
import { valueItem } from "../src/sources/valuation.js";
const L="Runes of Aldur";
const S={spell:"explicit.stat_124131830",minion:"explicit.stat_2162097452",proj:"explicit.stat_1202301673"};
const life="explicit.stat_3299347043";
// optimal 6-mod base prices for spell/minion/projectile (the buy target)
for(const [lbl,stat] of Object.entries(S)){
  const s=await search(L,{category:"accessory.amulet",rarity:"rare",corrupted:false,stats:[{id:stat,min:3,max:3},{id:life,min:70}],sort:"asc"});
  const f=await fetchListings(s.result.slice(0,3),s.id);
  const prices=f.result.filter(Boolean).map(r=>`${r.listing?.price?.amount}${r.listing?.price?.currency?.[0]}[${(r.item?.explicitMods||[]).length}m]`);
  console.log(`${lbl} +3 base (rare,+70life): ${s.total} lst, cheapest: ${prices.join(", ")}`);
}
// premium: CLEAN +4 spell (no maxqual mod) vs "shit" +4 (with maxqual) -- the Whittling+annul upside
const maxQ="explicit.stat_2039822488";
const shit=await valueItem(L,{category:"accessory.amulet",corrupted:false,stats:[{id:S.spell,min:4},{id:maxQ,min:20}]},3);
const allP=await valueItem(L,{category:"accessory.amulet",corrupted:false,stats:[{id:S.spell,min:4}]},3);
console.log(`\n+4 spell WITH maxqual ("shit"): ${shit.cheapest?.divines?.toFixed(2)}d (${shit.liquidity}) | ALL +4 spell: ${allP.cheapest?.divines?.toFixed(2)}d (${allP.liquidity})`);
process.exit(0);
