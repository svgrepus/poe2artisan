import { findStats } from "../src/sources/tradeStatic.js";
import { valueItem } from "../src/sources/valuation.js";
const L="Runes of Aldur";
const pk=async(q,re)=>(await findStats(q,15)).find(s=>s.type==="explicit"&&(!re||re.test(s.text)))?.id;
const powerCharge=await pk("maximum Power Charges");
const maxFire=await pk("Maximum Fire Resistance",/Maximum Fire Resistance/);
const fireWand=await pk("Level of all Fire Spell Skills");
const spirit="explicit.stat_3984865854"; // sceptre %spirit
const tests=[
  ["amulet +1 power charge","accessory.amulet",powerCharge,1,2],
  ["ring +1 power charge","accessory.ring",powerCharge,1,2],
  ["amulet max-fire-res 3->4","accessory.amulet",maxFire,3,4],
  ["wand fire-spell 4->5","weapon.wand",fireWand,4,5],
  ["sceptre spirit 55->60","weapon.sceptre",spirit,55,60],
];
for(const [lbl,cat,stat,n,n1] of tests){ if(!stat){console.log(`${lbl}: no stat`);continue;}
  try{ const buy=await valueItem(L,{category:cat,corrupted:false,stats:[{id:stat,min:n,max:n}]},2);
    const sell=await valueItem(L,{category:cat,corrupted:false,stats:[{id:stat,min:n1}]},2);
    const b=buy.cheapest?.divines,s=sell.cheapest?.divines;
    console.log(`${lbl.padEnd(24)} buy${n}=${b?.toFixed(2)}d(${buy.liquidity}) -> sell${n1}=${s?.toFixed(2)}d(${sell.liquidity}) GAP ${b&&s&&b>0?(s/b).toFixed(0)+'x':'?'}`);
  }catch(e){console.log(`${lbl}: err ${e.message.slice(0,25)}`);} }
process.exit(0);
