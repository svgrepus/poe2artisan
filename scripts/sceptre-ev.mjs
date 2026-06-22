import { craftEV } from "../src/craft/pricing.js";
import { getPoolMods } from "../src/sources/poe2db.js";
// get real family names so exclusion works
const pool = await getPoolMods("Sceptres","normal");
const minionFam = pool.find(p=>/Level of all Minion Skills/i.test(p.text))?.family||[];
const spiritFam = pool.find(p=>/increased Spirit/i.test(p.text))?.family||[];
const presFam = pool.find(p=>/Allies in your Presence deal.*increased Damage/i.test(p.text))?.family||[];
console.log("families:", {minion:minionFam, spirit:spiritFam, presence:presFam});
const r = await craftEV({
  league:"Runes of Aldur", classSlug:"Sceptres",
  start:{ rarity:"magic", itemLevel:81, mods:[{slot:"prefix",text:"+4 to Level of all Minion Skills",family:minionFam,name:"m",level:78,weight:0,pool:"normal"}] },
  recipe:[
    { op:"essence", guarantee:{ text:"Allies in your Presence deal 50% increased Damage", slot:"prefix", family:presFam, level:1 } },
    { op:"exalted", omens:["sinistral"] },   // fill last prefix
    { op:"exalted", omens:["sinistral"] },   // backup if first didn't hit (will no-op if prefixes full)
  ],
  target:{ all:[ {textIncludes:"Minion Skills"}, {textIncludes:"increased Spirit"}, {textIncludes:"Presence deal"} ] },
  trials:30000,
  saleExalted: 376,    // 2 div cheapest sale (conservative)
  baseCostExalted: 188+5, // 1 div magic base + essence
});
console.log(`\nsuccess (all 3 mods): ${(r.sim.successRate*100).toFixed(1)}%`);
for (const h of r.sim.requirementHitRate) console.log(`  ${h.label}: ${(h.rate*100).toFixed(0)}%`);
console.log("cost/attempt:", r.expectedCostPerAttempt.divines?.toFixed(2),"div | cost/success:", r.expectedCostPerSuccess?.divines?.toFixed(2),"div");
console.log("sale 2div -> PROFIT/success:", r.expectedProfit?.divines?.toFixed(2),"div | ROI", r.roi?.toFixed(2)+"x");
console.log("warnings:", r.warnings.slice(0,3));
process.exit(0);
