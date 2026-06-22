import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
const t = new StdioClientTransport({ command: "npx", args: ["tsx", "src/index.ts"], cwd: process.cwd() });
const c = new Client({ name: "t", version: "0" }); await c.connect(t);
console.log("TOOLS (" + (await c.listTools()).tools.length + "):", (await c.listTools()).tools.map(x=>x.name).join(", "));
const r = await c.callTool({ name: "find_flips", arguments: {
  type: "Gold Amulet", stats: [{ id: "explicit.stat_124131830", min: 3 }], minRoi: 2,
}});
const d = JSON.parse(r.content[0].text);
console.log(`find_flips via MCP: fair=${d.fairExalted}ex, ${d.flips.length} candidates (${d.flips.filter(f=>f.fewerModsThanTypical).length} flagged fewer-mods)`);
await c.close(); process.exit(0);
