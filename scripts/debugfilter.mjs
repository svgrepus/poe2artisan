import { TRADE_BASE, REALM } from "../src/config.js";
// Build raw queries and hit the API directly to test filter field names
import { search } from "../src/sources/tradeLive.js";
const L="Runes of Aldur";
const SPELL="explicit.stat_124131830";
// counts with corrupted true vs false vs none -> does the filter bite?
for (const c of [undefined, true, false]) {
  const s = await search(L, { category:"accessory.amulet", rarity:"magic", stats:[{id:SPELL,min:3}], corrupted:c, buyoutOnly:false });
  console.log(`corrupted=${c}: total=${s.total}`);
}
// inspect raw 'indexed' time + whether listings are corrupted on the cheap ones
import { fetchListings } from "../src/sources/tradeLive.js";
const s = await search(L, { category:"accessory.amulet", rarity:"magic", stats:[{id:SPELL,min:3}], sort:"asc" });
const f = await fetchListings(s.result.slice(0,4), s.id);
for (const r of f.result.filter(Boolean)) {
  console.log(`  ${r.listing?.price?.amount} ${r.listing?.price?.currency} | indexed ${r.listing?.indexed} | corrupt=${r.item?.corrupted}`);
}
process.exit(0);
