import { currencyRate } from "../src/sources/tradeLive.js";
const L="Runes of Aldur";
const ids=["sibilant-catalyst","reaver-catalyst","skittering-catalyst","adaptive-catalyst","necrotic-catalyst",
  "essence-of-the-breach","gnawed-collarbone","preserved-collarbone","ancient-collarbone"];
for(const id of ids){ try{ const r=await currencyRate(L,id,"exalted",6); console.log(`${id.padEnd(26)} ${r.bestRate}/${r.medianRate} ex`);}catch{console.log(`${id}: n/a`);} }
process.exit(0);
