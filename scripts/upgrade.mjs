import { valueItem } from "../src/sources/valuation.js";
import { getModsView } from "../src/sources/poe2db.js";
const L = "Runes of Aldur";
const SPELL = "explicit.stat_124131830", ALL = "explicit.stat_4283407333";
// 1) BASE you'd buy: amulet with +3 spell skills
const base = await valueItem(L, { category: "accessory.amulet", stats: [{ id: SPELL, min: 3 }] }, 6);
console.log(`+3 spell-skills amulet (BASE):  ${base.liquidity} listings, cheapest ${base.cheapest?.divines?.toFixed(2)}div (median ${base.median?.divines?.toFixed(2)}div)`);
// 2) UPGRADED: +3 spell skills AND +1 all skills (= +4 to spells effective)
const up = await valueItem(L, { category: "accessory.amulet", stats: [{ id: SPELL, min: 3 }, { id: ALL, min: 1 }] }, 6);
console.log(`+3 spell & +1 all (=+4 spells): ${up.liquidity} listings, cheapest ${up.cheapest?.divines?.toFixed(2)}div (median ${up.median?.divines?.toFixed(2)}div)`);
// 3) even higher: +3 spell & +2 all
const up2 = await valueItem(L, { category: "accessory.amulet", stats: [{ id: SPELL, min: 3 }, { id: ALL, min: 2 }] }, 6);
console.log(`+3 spell & +2 all (=+5 spells): ${up2.liquidity} listings, cheapest ${up2.cheapest?.divines?.toFixed(2)}div`);
// 4) where does +to all skills come from on amulets?
const mv = await getModsView("Amulets");
const clean = s => s.replace(/<[^>]*>/g,'').replace(/\[([^\]]*)\]/g,(_,x)=>x.split('|').pop()).replace(/\s+/g,' ').trim();
console.log("\n+to all skills sources on amulets:");
for (const pool of ["normal","essence","perfect_essence","desecrated","corrupted"]) {
  const arr = mv[pool]; if(!Array.isArray(arr)) continue;
  for (const m of arr.filter(x=>/Level of all Skills/i.test(clean(x.str)) && !/Spell|Minion|Fire|Cold/i.test(clean(x.str))))
    console.log(`  [${pool}] lvl${m.Level} ${m.ModGenerationTypeID==="1"?"P":"S"} w=${m.DropChance} | ${clean(m.str)}`);
}
process.exit(0);
