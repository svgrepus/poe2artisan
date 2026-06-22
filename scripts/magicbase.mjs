import { search, fetchListings } from "../src/sources/tradeLive.js";
import { applyCurrency } from "../src/craft/ops.js";
import { getPoolMods } from "../src/sources/poe2db.js";
import { makeRng } from "../src/craft/rng.js";
const L="Runes of Aldur"; const clean=s=>s.replace(/\[([^\]]*)\]/g,(_,x)=>x.split('|').pop());
// 1) MAGIC +3 spell amulets = the actual craftable base
const s = await search(L, { category:"accessory.amulet", rarity:"magic", stats:[{id:"explicit.stat_124131830",min:3}], sort:"asc" });
console.log(`MAGIC +3 spell amulets (the real base): ${s.total} listings`);
const f = await fetchListings(s.result.slice(0,6), s.id);
for (const r of f.result.filter(Boolean)) {
  const p=r.listing?.price;
  console.log(`  ${p?.amount} ${p?.currency} q${r.item?.quality||0} | ${(r.item?.explicitMods||[]).map(clean).join(", ")}`);
}
// 2) fracture now excludes desecrated -> 1/3
const pools = { normal: await getPoolMods("Amulets","normal") };
const rng = makeRng(5);
const mk = () => ({ rarity:"rare", itemLevel:82, mods:[
  { slot:"suffix", text:"+3 spells", family:["spell"], name:"x", level:75, weight:0, pool:"normal" },
  { slot:"prefix", text:"life", family:["life"], name:"l", level:1, weight:0, pool:"normal" },
  { slot:"prefix", text:"es", family:["es"], name:"e", level:1, weight:0, pool:"normal" },
  { slot:"suffix", text:"DESEC castspeed", family:["cs"], name:"d", level:65, weight:0, pool:"desecrated" },
]});
let hitSpells=0, hitDesec=0;
for (let i=0;i<6000;i++){ const st=mk(); applyCurrency(st,"fracture",pools,rng,{}); 
  const fr=st.mods.find(m=>m.fractured);
  if(fr?.text==="+3 spells")hitSpells++; if(fr?.pool==="desecrated")hitDesec++; }
console.log(`\nFracture on [3 normal + 1 desecrated]: hit +3 spells ${(hitSpells/60).toFixed(0)}% (expect ~33%), hit desecrated ${(hitDesec/60).toFixed(0)}% (expect 0%)`);
process.exit(0);
