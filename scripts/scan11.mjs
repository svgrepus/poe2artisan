import { currencyRate } from "../src/sources/tradeLive.js";
const L="Runes of Aldur";
// For each currency: buyRate (ex to BUY 1) vs sellRate (ex you GET selling 1). Spread% = flip margin.
const ids=["divine","sibilant-catalyst","reaver-catalyst","essence-of-the-breach","omen-of-whittling","omen-of-light","perfect-exalted-orb","greater-exalted-orb","annul"];
for(const id of ids){
  try{
    const buy=await currencyRate(L,id,"exalted",10);          // ex per id (cheapest to buy)
    const sell=await currencyRate(L,"exalted",id,10);          // id per ex
    const buyEx=buy.bestRate;                                  // pay this many ex for 1
    const sellEx=sell.bestRate?1/sell.bestRate:null;           // get this many ex for 1
    const spread=(buyEx&&sellEx)?((buyEx-sellEx)/sellEx*100):null;
    console.log(`${id.padEnd(24)} buy ${buyEx?.toFixed(1)}ex / sell ${sellEx?.toFixed(1)}ex  spread ${spread?spread.toFixed(0)+'%':'?'}`);
  }catch(e){console.log(`${id}: n/a`);}
}
process.exit(0);
