import { findStats } from "../src/sources/tradeStatic.js";
import { valueItem } from "../src/sources/valuation.js";
const L="Runes of Aldur";
const pk=async(q,re)=>(await findStats(q,12)).find(s=>s.type==="explicit"&&(!re||re.test(s.text)))?.id;
const ST={ spell:"explicit.stat_124131830", minion:"explicit.stat_2162097452",
  melee:await pk("Level of all Melee Skills"), proj:await pk("Level of all Projectile Skills"),
  fireS:await pk("Level of all Fire Spell Skills") };
const M=[
  ["gloves melee 2->3","armour.gloves","melee",2],["gloves melee 3->4","armour.gloves","melee",3],
  ["helmet minion 2->3","armour.helmet","minion",2],["helmet spell 2->3","armour.helmet","spell",2],
  ["quiver proj 2->3","armour.quiver","proj",2],["quiver proj 3->4","armour.quiver","proj",3],
  ["ring spell 2->3","accessory.ring","spell",2],
  ["amulet fireSpell 3->4","accessory.amulet","fireS",3],
  ["amulet spell 4->5","accessory.amulet","spell",4],
  ["amulet melee 4->5","accessory.amulet","melee",4],
];
const rows=[];
for (const [lbl,cat,sk,n] of M){ const stat=ST[sk]; if(!stat){rows.push([lbl,"no stat",0]);continue;}
  try{ const buy=await valueItem(L,{category:cat,corrupted:false,stats:[{id:stat,min:n,max:n}]},2);
    const sell=await valueItem(L,{category:cat,corrupted:false,stats:[{id:stat,min:n+1}]},2);
    const b=buy.cheapest?.divines,s=sell.cheapest?.divines; const gap=(b&&s&&b>0)?s/b:0;
    rows.push([lbl,`buy+${n}=${b?.toFixed(2)}d sell+${n+1}=${s?.toFixed(2)}d(${sell.liquidity}) GAP ${gap?gap.toFixed(0)+'x':'?'}`,gap*Math.min(sell.liquidity||0,500)]);
  }catch(e){rows.push([lbl,`err ${e.message.slice(0,20)}`,0]);} }
rows.sort((a,b)=>b[2]-a[2]);
for(const r of rows) console.log(`${r[0].padEnd(22)} ${r[1]}`);
process.exit(0);
