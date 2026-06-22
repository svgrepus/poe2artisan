import { findStats } from "../src/sources/tradeStatic.js";
import { scanBreakpoints } from "../src/sources/valuation.js";
const L="Runes of Aldur";
const pk=async(q,re)=>(await findStats(q,15)).find(s=>s.type==="explicit"&&(!re||re.test(s.text)))?.id;
const types=[
  ["cold skills","Level of all Cold Skills",/^#? ?to Level of all Cold Skills$/],
  ["lightning skills","Level of all Lightning Skills",null],
  ["chaos skills","Level of all Chaos Skills",/^#? ?to Level of all Chaos Skills$/],
  ["mark skills","Level of all Mark Skills",null],
  ["curse skills","Level of all Curse Skills",null],
  ["aura skills","Level of all Aura Skills",null],
  ["physical skills","Level of all Physical Skills",/^#? ?to Level of all Physical Skills$/],
];
const cands=[];
for(const [nm,q,re] of types){ const id=await pk(q,re); if(id) cands.push({label:`amulet ${nm} 3->4`,category:"accessory.amulet",statId:id,buyTier:3}); else console.log(`${nm}: no stat`); }
const res=await scanBreakpoints(L,cands);
for(const r of res) console.log(`${r.label.padEnd(26)} buy3=${r.buyFloorDivines?.toFixed(2)}d -> sell4=${r.sellFloorDivines?.toFixed(2)}d(${r.sellLiquidity}) GAP ${r.gapMultiple?r.gapMultiple.toFixed(0)+'x':'?'}`);
process.exit(0);
