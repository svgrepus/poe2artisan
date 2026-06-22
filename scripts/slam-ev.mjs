import { simulateCraft } from "../src/craft/sim.js";
import { getPoolMods } from "../src/sources/poe2db.js";
// confirm Rings pool loads
let cls="Rings";
try{ await getPoolMods(cls,"normal"); }catch{ cls="Ring"; try{await getPoolMods(cls,"normal");}catch(e){console.log("no rings pool:",e.message.slice(0,40)); process.exit(1);} }
console.log("rings class slug:", cls);
const resOf=[{textIncludes:"Fire Resistance"},{textIncludes:"Cold Resistance"},{textIncludes:"Lightning Resistance"}];
// CHEAP CRAFT: magic ring + Essence (guarantee fire res) + exalt slam -> total ele res
for(const tgt of [120,150]){
  const r=await simulateCraft({
    classSlug:cls, start:{rarity:"magic",itemLevel:82,mods:[{slot:"prefix",text:"+90 to maximum Life",family:["Life"],name:"l",level:1,weight:0,pool:"normal"}]},
    recipe:[
      {op:"essence",guarantee:{text:"+(38-42)% to Fire Resistance",slot:"suffix",family:["FireRes"]}},
      {op:"exalted",untilFull:true},
    ],
    target:{ all:[{textIncludes:"maximum Life"}], sum:{min:tgt, of:resOf} },
    trials:20000,
  });
  console.log(`  P(total ele res>=${tgt} + life): ${(r.successRate*100).toFixed(1)}%  | avg exalts ${r.avgCurrencySpent.exalted?.toFixed(1)}`);
}
process.exit(0);
