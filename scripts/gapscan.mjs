import { findStats } from "../src/sources/tradeStatic.js";
import { valueItem } from "../src/sources/valuation.js";
const L="Runes of Aldur";
const pick = async (q,re)=> (await findStats(q,12)).find(s=>s.type==="explicit" && (!re||re.test(s.text)));
const stats = {
  meleeLvl: (await pick("Level of all Melee Skills"))?.id,
  atkLvl: (await pick("Level of all Attack Skills"))?.id,
  attr: (await pick("increased Attributes", /^#% increased Attributes$/))?.id,
  projLvl: (await pick("Level of all Projectile Skills"))?.id,
  spellLvl: "explicit.stat_124131830",
  minionLvl: "explicit.stat_2162097452",
};
console.log("resolved:", stats);
// [label, category, stat, driverMin]
const cands = [
  ["Quarterstaff +2 melee lvl (monk)", "weapon.warstaff", stats.meleeLvl, 2],
  ["Quarterstaff +2 atk lvl (monk)", "weapon.warstaff", stats.atkLvl, 2],
  ["Amulet 12%+ Attributes", "accessory.amulet", stats.attr, 12],
  ["Bow +2 projectile lvl (deadeye)", "weapon.bow", stats.projLvl, 2],
  ["Crossbow +2 projectile lvl", "weapon.crossbow", stats.projLvl, 2],
  ["Amulet +3 minion lvl", "accessory.amulet", stats.minionLvl, 3],
];
for (const [label,cat,stat,min] of cands) {
  if(!stat){ console.log(`${label}: NO STAT`); continue; }
  try {
    const base = await valueItem(L, { category:cat, rarity:"normal", corrupted:false }, 2);
    const sale = await valueItem(L, { category:cat, corrupted:false, stats:[{id:stat,min}] }, 5);
    console.log(`${label}: base ${base.cheapest?.divines?.toFixed(2)??"?"}d | sale med ${sale.median?.divines?.toFixed(2)}d (cheapest ${sale.cheapest?.divines?.toFixed(2)}d, ${sale.liquidity} lst)`);
  } catch(e){ console.log(`${label}: err ${e.message.slice(0,40)}`); }
}
process.exit(0);
