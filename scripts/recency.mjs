import { search, fetchListings } from "../src/sources/tradeLive.js";
const L="Runes of Aldur"; const clean=s=>s.replace(/\[([^\]]*)\]/g,(_,x)=>x.split('|').pop());
const SPELL="explicit.stat_124131830";
for (const idx of [undefined,"1week","1day","3hours","1hour"]) {
  const s = await search(L, { category:"accessory.amulet", rarity:"magic", stats:[{id:SPELL,min:3}], sort:"asc", corrupted:false, indexed:idx });
  const f = await fetchListings(s.result.slice(0,3), s.id);
  const prices = f.result.filter(Boolean).map(r=>`${r.listing?.price?.amount}${r.listing?.price?.currency?.[0]}`);
  console.log(`indexed=${(idx||"any").padEnd(6)}: total=${String(s.total).padStart(3)}  cheapest: ${prices.join(", ")}`);
}
process.exit(0);
