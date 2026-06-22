import { findStats } from "../src/sources/tradeStatic.js";
import { valueItem } from "../src/sources/valuation.js";
const L="Runes of Aldur";
const pk=async(q,re)=>(await findStats(q,12)).find(s=>s.type==="explicit"&&(!re||re.test(s.text)))?.id;
const ST={
  spell:"explicit.stat_124131830", minion:"explicit.stat_2162097452",
  attack:await pk("Level of all Attack Skills"), melee:await pk("Level of all Melee Skills"),
  proj:await pk("Level of all Projectile Skills"),
  fireS:await pk("Level of all Fire Spell Skills"), coldS:await pk("Level of all Cold Spell Skills"),
};
// matrix: [label, category, statKey, buyTier]
const M=[];
for (const [sk,cat] of [["spell","accessory.amulet"],["minion","accessory.amulet"],["attack","accessory.amulet"],["melee","accessory.amulet"],["proj","accessory.amulet"]])
  M.push([`amulet ${sk} 3->4`,cat,sk,3],[`amulet ${sk} 2->3`,cat,sk,2]);
M.push(["sceptre minion 3->4","weapon.sceptre","minion",3]);
M.push(["wand spell 3->4","weapon.wand","spell",3]);
M.push(["focus spell 3->4","armour.focus","spell",3]);
const rows=[];
for (const [lbl,cat,sk,n] of M) {
  const stat=ST[sk]; if(!stat){rows.push([lbl,"no stat"]);continue;}
  try{
    const buy=await valueItem(L,{category:cat,corrupted:false,stats:[{id:stat,min:n,max:n}]},2);
    const sell=await valueItem(L,{category:cat,corrupted:false,stats:[{id:stat,min:n+1}]},2);
    const b=buy.cheapest?.divines, s=sell.cheapest?.divines;
    const gap=(b!=null&&s!=null&&b>0)?(s/b):null;
    rows.push([lbl,`buy+${n}=${b?.toFixed(2)}d sell+${n+1}=${s?.toFixed(2)}d(${sell.liquidity}lst) GAP ${gap?gap.toFixed(0)+"x":"?"}`, gap||0, sell.liquidity||0, s||0]);
  }catch(e){rows.push([lbl,`err ${e.message.slice(0,25)}`,0,0,0]);}
}
rows.sort((a,b)=>(b[4]*Math.min(b[3],500))-(a[4]*Math.min(a[3],500)));
for (const r of rows) console.log(`${(r[0]).padEnd(20)} ${r[1]}`);
process.exit(0);
