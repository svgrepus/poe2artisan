import { getPoolMods } from "../src/sources/poe2db.js";
const d = await getPoolMods("Amulets","desecrated");
console.log("Desecrated amulet mods touching skill levels:");
for (const m of d.filter(x=>/Level of all/i.test(x.text)))
  console.log(`  ${m.slot} lvl${m.level} | ${m.text.replace(/\s+/g,' ')}`);
console.log("\nAll desecrated amulet suffixes (the choose-1-of-3 pool):", d.filter(m=>m.slot==="suffix").length, "mods");
process.exit(0);
