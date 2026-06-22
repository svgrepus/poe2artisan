import { findStats } from "../src/sources/tradeStatic.js";
import { valueItem } from "../src/sources/valuation.js";
const L="Runes of Aldur";
const pk=async(q,re)=>(await findStats(q,12)).find(s=>s.type==="explicit"&&(!re||re.test(s.text)))?.id;
const spellDmg=await pk("increased Spell Damage",/^#% increased Spell Damage$/);
const castSpd=await pk("increased Cast Speed",/^#% increased Cast Speed$/);
// caster wand: is a high spell-damage + cast-speed wand craftable/valuable vs bare base?
const base=await valueItem(L,{category:"weapon.wand",rarity:"magic",corrupted:false,stats:[{id:spellDmg,min:60}]},2);
const combo=await valueItem(L,{category:"weapon.wand",corrupted:false,stats:[{id:spellDmg,min:80},{id:castSpd,min:20}]},3);
console.log(`wand spell-dmg base(magic,60%+): ${base.cheapest?.divines?.toFixed(2)}d (${base.liquidity})`);
console.log(`wand [80%+ spell dmg + 20%+ cast speed]: cheapest ${combo.cheapest?.divines?.toFixed(2)}d med ${combo.median?.divines?.toFixed(2)}d (${combo.liquidity})`);
process.exit(0);
