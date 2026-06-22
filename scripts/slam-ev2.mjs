import { simulateCraft } from "../src/craft/sim.js";
import { valueItem } from "../src/sources/valuation.js";
const L="Runes of Aldur";
const resOf=[{textIncludes:"Fire Resistance"},{textIncludes:"Cold Resistance"},{textIncludes:"Lightning Resistance"},{textIncludes:"Chaos Resistance"}];
// TARGETED slam: essence(fire res) + DEXTRAL exalts (suffix-only) -> resistances concentrate in suffixes
const r=await simulateCraft({
  classSlug:"Rings", start:{rarity:"magic",itemLevel:82,mods:[{slot:"prefix",text:"+90 to maximum Life",family:["Life"],name:"l",level:1,weight:0,pool:"normal"}]},
  recipe:[
    {op:"essence",guarantee:{text:"+(38-42)% to Fire Resistance",slot:"suffix",family:["FireRes"]}},
    {op:"exalted",omens:["dextral"],untilFull:true},
  ],
  target:{ all:[{textIncludes:"maximum Life"}], count:{min:3, of:resOf} },
  trials:20000,
});
console.log(`DEXTRAL slam P(>=3 resistances + life): ${(r.successRate*100).toFixed(1)}% | avg exalts ${r.avgCurrencySpent.exalted?.toFixed(1)}`);
console.log("per-res hit:", r.requirementHitRate.map(h=>`${h.label}=${(h.rate*100)|0}%`).join(" "));
// what does that outcome SELL for? (count>=3 res + life on a ring)
import { findStats } from "../src/sources/tradeStatic.js";
const fr=(await findStats("to Fire Resistance",6)).find(s=>s.type==="explicit"&&/^#% to Fire Resistance$/.test(s.text))?.id;
const cr=(await findStats("to Cold Resistance",6)).find(s=>s.type==="explicit"&&/^#% to Cold Resistance$/.test(s.text))?.id;
const lr=(await findStats("to Lightning Resistance",6)).find(s=>s.type==="explicit"&&/^#% to Lightning Resistance$/.test(s.text))?.id;
const v=await valueItem(L,{category:"accessory.ring",corrupted:false,stats:[{id:"explicit.stat_3299347043",min:90}],statGroups:[{type:"count",min:3,filters:[{id:fr,min:35},{id:cr,min:35},{id:lr,min:35}]}]},2);
console.log(`SELL ring [90life + 3x res>=35%]: ${v.cheapest?.divines?.toFixed(2)}d (${v.liquidity})`);
process.exit(0);
