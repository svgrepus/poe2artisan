import { valueItem } from "../src/sources/valuation.js";
import { getPoolMods } from "../src/sources/poe2db.js";
import { currencyRate } from "../src/sources/tradeLive.js";
const L = "Runes of Aldur";
const SPELL="explicit.stat_124131830", ALL_DES="desecrated.stat_4283407333", ALL_EXP="explicit.stat_4283407333";
// +4 amulets where the +1 came from DESECRATION
const des = await valueItem(L, { category:"accessory.amulet", stats:[{id:SPELL,min:3},{id:ALL_DES,min:1}] }, 6);
console.log(`+3 spell + DESECRATED +1 all: ${des.liquidity} listings, cheapest ${des.cheapest?.divines?.toFixed(2)}div, median ${des.median?.divines?.toFixed(2)}div`);
// any amulet with +1 all skills (explicit, the rare prefix-ish) priced
const anyAll = await valueItem(L, { category:"accessory.amulet", stats:[{id:ALL_EXP,min:1}] }, 6);
console.log(`amulet w/ explicit +1 all skills: ${anyAll.liquidity} listings, cheapest ${anyAll.cheapest?.divines?.toFixed(2)}div`);
// desecration odds: how many SUFFIX options in the desecrated amulet pool (choose 1 of 3)
const dpool = (await getPoolMods("Amulets","desecrated")).filter(m=>m.slot==="suffix");
console.log(`\ndesecrated amulet SUFFIX pool: ${dpool.length} mods. Chance a given reveal offers +all-skills among 3:`);
const allHit = dpool.filter(m=>/Level of all Skills/i.test(m.text) && !/Spell|Minion/i.test(m.text)).length;
console.log(`  +all-skills appears ${allHit}x in pool of ${dpool.length} -> ~${(1-Math.pow(1-allHit/dpool.length,3))*100|0}% one of 3 offers it (more with Omen of Echoes)`);
// bone cost (ancestral collarbone = accessories) - try price
for (const id of ["ancient-collarbone","preserved-collarbone","gnawed-collarbone"]) {
  try { const r = await currencyRate(L, id, "exalted", 6); console.log(`  ${id}: ${r.bestRate??"?"} ex`); } catch { console.log(`  ${id}: n/a`); }
}
process.exit(0);
