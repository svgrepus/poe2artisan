import { findStats } from "../src/sources/tradeStatic.js";
import { valueItem } from "../src/sources/valuation.js";
const L="Runes of Aldur";
const allSk="explicit.stat_4283407333";  // +to Level of all Skills (generic, stacks everything)
const attr=(await findStats("increased Attributes",8)).find(s=>s.type==="explicit"&&/^#% increased Attributes$/.test(s.text))?.id;
// A) all-skills amulet breakpoint (+1/+2/+3)
console.log("amulet +to ALL skills (generic):");
for(const n of [1,2,3]){ const v=await valueItem(L,{category:"accessory.amulet",corrupted:false,stats:[{id:allSk,min:n,max:n===3?undefined:n}]},2);
  console.log(`  +${n}: cheapest ${v.cheapest?.divines?.toFixed(2)}d (${v.liquidity} lst)`); }
// B) attribute-stacker amulet breakpoint (% attributes)
if(attr){ console.log("\namulet %increased Attributes:");
  for(const n of [10,15,20]){ const v=await valueItem(L,{category:"accessory.amulet",corrupted:false,stats:[{id:attr,min:n}]},2);
    console.log(`  ${n}%+: cheapest ${v.cheapest?.divines?.toFixed(2)}d (${v.liquidity} lst)`); } }
// C) desecration armour edge: body WITH a desecrated mod vs without
const desecAny="desecrated.stat_124131830"; // sample desecrated stat; check liquidity/value of bodies w/ desec
const dBody=await valueItem(L,{category:"armour.chest",corrupted:false,stats:[{id:"explicit.stat_3299347043",min:100}]},2);
console.log(`\nbody +100 life baseline: ${dBody.cheapest?.divines?.toFixed(2)}d (${dBody.liquidity} lst)`);
process.exit(0);
