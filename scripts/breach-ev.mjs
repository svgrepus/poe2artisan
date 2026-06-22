import { applyCurrency } from "../src/craft/ops.js";
import { getPoolMods } from "../src/sources/poe2db.js";
import { makeRng } from "../src/craft/rng.js";
// Sim the ONE risk: Essence of the Breach removes a random mod. Does it keep the +3 spell?
// Model essence-of-breach as: remove 1 random + add maxqual. Base = +3 spell + N supports.
const pools = { normal: await getPoolMods("Amulets","normal") };
const rng = makeRng(11);
for (const nSupports of [3,4,5]) {
  const mk = () => ({ rarity:"rare", itemLevel:81, mods:[
    { slot:"suffix", text:"+3 spell skills", family:["SPELL"], name:"s", level:75, weight:0, pool:"normal" },
    ...Array.from({length:nSupports},(_,i)=>({ slot: i%2?"prefix":"suffix", text:`support${i}`, family:[`sup${i}`], name:`x${i}`, level:1, weight:0, pool:"normal" })),
  ]});
  let kept=0;
  for (let t=0;t<20000;t++){ const st=mk(); 
    // essence of breach = annulment(remove 1 random) + add maxqual prefix (guarantee)
    applyCurrency(st,"annulment",pools,rng,{});
    if(st.mods.some(m=>m.text==="+3 spell skills")) kept++;
  }
  const total = 1+nSupports;
  console.log(`base with +3 spell + ${nSupports} supports (${total} mods): keep +3 after Essence of Breach = ${(kept/200).toFixed(0)}% (analytic ${((1-1/total)*100).toFixed(0)}%)`);
}
process.exit(0);
