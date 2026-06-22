import { search, fetchListings } from "../src/sources/tradeLive.js";
const L="Runes of Aldur"; const clean=s=>s.replace(/\[([^\]]*)\]/g,(_,x)=>x.split('|').pop());
const s = await search(L, { category:"accessory.amulet", stats:[{id:"explicit.stat_124131830",min:4}], sort:"asc" });
const f = await fetchListings(s.result.slice(0,4), s.id);
for (const r of f.result.filter(Boolean)) {
  const p=r.listing?.price;
  console.log(`\n${p?.amount} ${p?.currency} | ${r.item?.typeLine} (ilvl ${r.item?.ilvl}, q${r.item?.quality||0})${r.item?.corrupted?" [CORRUPT]":""}`);
  console.log("  fractured:", (r.item?.fracturedMods||[]).map(clean).join(" | ")||"none");
  for (const m of (r.item?.explicitMods||[])) console.log("  exp:", clean(m));
  for (const m of (r.item?.implicitMods||[])) console.log("  imp:", clean(m));
}
process.exit(0);
