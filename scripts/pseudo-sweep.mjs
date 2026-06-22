import { valueItem } from "../src/sources/valuation.js";
const L="Runes of Aldur";
const tR="pseudo.pseudo_total_elemental_resistance", tL="pseudo.pseudo_total_life";
// for each defensive slot, find the value breakpoint by total-res + total-life (the real metric)
for(const [slot,cat] of [["belt","accessory.belt"],["body","armour.chest"],["helmet","armour.helmet"],["gloves","armour.gloves"],["boots","armour.boots"]]){
  const pts=[];
  for(const [r,l] of [[80,100],[110,130],[130,150]]){
    try{ const v=await valueItem(L,{category:cat,corrupted:false,stats:[{id:tR,min:r},{id:tL,min:l}]},2);
      pts.push(`res${r}/life${l}=${v.cheapest?.divines?.toFixed(2)}d(${v.liquidity})`);
    }catch(e){pts.push(`res${r}/life${l}=err`);}
  }
  console.log(`${slot.padEnd(7)} ${pts.join("  ")}`);
}
process.exit(0);
