import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { loadBudget } from "./config.js";
import {
  getLeagues,
  findStats,
  findBases,
} from "./sources/tradeStatic.js";
import { modPool } from "./sources/poe2db.js";
import { simulateCraft } from "./craft/sim.js";
import { priceCheck, currencyRate } from "./sources/tradeLive.js";
import { craftEV } from "./craft/pricing.js";
import { valueItem, findFlips, scanBreakpoints, PRESET_AMULET_SKILLS } from "./sources/valuation.js";

const server = new McpServer({ name: "poe2artisan", version: "0.1.0" });

const text = (s: string) => ({ content: [{ type: "text" as const, text: s }] });

server.registerTool(
  "get_budget",
  {
    title: "Get crafting budget",
    description:
      "Return the user's current bankroll (in Divine Orbs) and risk limits from config/budget.json. " +
      "Read this before suggesting any craft or flip so suggestions fit the bankroll.",
    inputSchema: {},
  },
  async () => text(JSON.stringify(loadBudget(), null, 2)),
);

server.registerTool(
  "list_leagues",
  {
    title: "List trade leagues",
    description: "List the available PoE2 trade leagues (live from the official API).",
    inputSchema: {},
  },
  async () => text(JSON.stringify(await getLeagues(), null, 2)),
);

server.registerTool(
  "find_mod",
  {
    title: "Find mod / stat filter ids",
    description:
      "Resolve a human-readable modifier (e.g. '+1 to level of all spell skills', 'increased spell damage') " +
      "into the canonical trade stat-filter ids. Returns explicit/implicit/fractured/crafted/desecrated/rune " +
      "variants so later tools can build precise live-trade queries. Use this to translate intent into queryable mods.",
    inputSchema: {
      query: z.string().describe("Mod text or keywords to search for"),
      limit: z.number().int().min(1).max(50).optional(),
    },
  },
  async ({ query, limit }) =>
    text(JSON.stringify(await findStats(query, limit ?? 15), null, 2)),
);

server.registerTool(
  "find_base",
  {
    title: "Find base item types",
    description:
      "Find PoE2 base item types (and uniques) by keyword, e.g. 'amulet', 'sceptre', 'energy shield'. " +
      "Returns the exact base 'type' strings used by live-trade queries.",
    inputSchema: {
      query: z.string().describe("Base item keyword"),
      limit: z.number().int().min(1).max(100).optional(),
    },
  },
  async ({ query, limit }) =>
    text(JSON.stringify(await findBases(query, limit ?? 30), null, 2)),
);

server.registerTool(
  "mod_pool",
  {
    title: "Weighted modifier pool for a base (poe2db)",
    description:
      "AUTHORITATIVE craft-odds engine. Given an item CLASS page slug (e.g. 'Wands', 'Amulets', " +
      "'Sceptres', 'Body_Armours') and an item level, return every modifier that can roll at that " +
      "item level, split into prefix/suffix, with its spawn weight, mod family, and exact roll chance " +
      "(weight / slot-pool sum). Use this to compute the probability of hitting a target mod, the cost " +
      "of fishing for it, and to plan craft sequences. 'pool' selects the method: 'normal' (transmute/" +
      "augment/alch/chaos), 'essence', 'desecrated', 'corrupted', 'perfect_essence', 'destruction'. " +
      "Weights are item-level gated: only tiers with required Level <= itemLevel are included. " +
      "Note: this is class-level; base-specific tag restrictions (e.g. a wand that cannot roll fire " +
      "spell mods) are not yet applied — flag that uncertainty when it matters.",
    inputSchema: {
      classSlug: z
        .string()
        .describe("poe2db class page slug, e.g. 'Wands', 'Amulets', 'Body_Armours'"),
      itemLevel: z.number().int().min(1).max(100),
      pool: z
        .enum([
          "normal",
          "essence",
          "desecrated",
          "corrupted",
          "perfect_essence",
          "destruction",
        ])
        .optional(),
    },
  },
  async ({ classSlug, itemLevel, pool }) =>
    text(JSON.stringify(await modPool(classSlug, itemLevel, pool ?? "normal"), null, 2)),
);

const modReq = z.object({
  family: z.string().optional().describe("Mod family to require (mutual-exclusion group name)"),
  textIncludes: z.string().optional().describe("Substring the mod's stat text must contain"),
  label: z.string().optional(),
});

server.registerTool(
  "simulate_craft",
  {
    title: "Monte Carlo craft-path simulator",
    description:
      "Simulate a crafting sequence thousands of times and report the probability of hitting a target " +
      "mod set, per-mod hit rates, and average currency consumed. This is the craft brain: it models " +
      "weighted rolls (from poe2db), prefix/suffix slot caps, item-level gating, and mod-family mutual " +
      "exclusion as slots fill. Build a 'recipe' as ordered steps of currencies (keys from the mechanics " +
      "config: transmutation, augmentation, regal, exalted, alchemy, chaos, annulment); use untilFull on " +
      "exalted to fill all open affixes. Currency behavior comes from an editable mechanics config — any " +
      "step whose mechanic is not fully confirmed returns a warning you should relay. Start state lets you " +
      "model a base from scratch (rarity 'normal', empty mods) or an item already partway (e.g. a fractured " +
      "mod that can't be removed).",
    inputSchema: {
      classSlug: z.string().describe("poe2db class slug, e.g. 'Wands', 'Amulets'"),
      itemLevel: z.number().int().min(1).max(100),
      startRarity: z.enum(["normal", "magic", "rare", "unique"]).default("normal"),
      startMods: z
        .array(
          z.object({
            slot: z.enum(["prefix", "suffix"]),
            text: z.string(),
            family: z.array(z.string()).optional(),
            fractured: z.boolean().optional(),
          }),
        )
        .optional()
        .describe("Mods already on the item before the recipe runs (e.g. fractured mods)"),
      recipe: z
        .array(
          z.object({
            op: z
              .string()
              .describe(
                "Currency key: transmutation/greater_transmutation/perfect_transmutation, " +
                  "augmentation(+greater/perfect), regal(+greater/perfect), exalted(+greater/perfect), " +
                  "chaos(+greater/perfect), alchemy, annulment, fracture, divine, essence, perfect_essence, desecration",
              ),
            repeat: z.number().int().min(1).optional(),
            untilFull: z.boolean().optional(),
            omens: z
              .array(z.enum(["sinistral", "dextral", "greater", "whittling", "light", "echoes"]))
              .optional()
              .describe(
                "Omens for this step — they STACK. sinistral=prefix, dextral=suffix, greater=double " +
                  "(Omen of Greater Exaltation: exalt adds 2), whittling=Chaos removes lowest-ilvl mod, " +
                  "light=Annulment removes only a desecrated mod, echoes=desecration rerolls its 3. " +
                  "e.g. ['greater','dextral'] = next exalt adds 2 suffixes. Distinct from greater_exalted (a currency).",
              ),
            guarantee: z
              .object({
                text: z.string(),
                slot: z.enum(["prefix", "suffix"]),
                family: z.array(z.string()).optional(),
                level: z.number().int().optional(),
              })
              .optional()
              .describe("For essence/perfect_essence: the guaranteed mod to place (look up in the essence catalog)"),
            minLevel: z
              .number()
              .int()
              .optional()
              .describe("For desecration: bone-tier mod-level floor (Ancestral=40)"),
          }),
        )
        .describe("Ordered crafting steps"),
      target: z.array(modReq).describe("Mods that must ALL be present for success"),
      trials: z.number().int().min(1000).max(500000).optional(),
    },
  },
  async ({ classSlug, itemLevel, startRarity, startMods, recipe, target, trials }) => {
    const result = await simulateCraft({
      classSlug,
      start: {
        rarity: startRarity,
        itemLevel,
        mods: (startMods ?? []).map((m) => ({
          ...m,
          family: m.family ?? [],
          name: m.text,
          level: 0,
          weight: 0,
          pool: "normal",
        })),
      },
      recipe,
      target: { all: target },
      trials,
    });
    return text(JSON.stringify(result, null, 2));
  },
);

server.registerTool(
  "price_check",
  {
    title: "Live price check (official trade)",
    description:
      "Search the LIVE official PoE2 trade site (authenticated, read-only) and return the cheapest current " +
      "listings for an item. Provide any of: base 'type' (exact, e.g. 'Gold Amulet'), unique 'name', free-text " +
      "'term', and/or 'stats' (trade stat-filter ids from find_mod, each with optional min/max). Returns total " +
      "listing count + the cheapest N with price, account, ilvl, corrupted flag, and mods. Strictly read-only: " +
      "it never whispers, lists, or trades. Rate-limited to stay within GGG's policy. Defaults to the budget league.",
    inputSchema: {
      type: z.string().optional().describe("Exact base type, e.g. 'Gold Amulet'"),
      name: z.string().optional().describe("Unique item name"),
      term: z.string().optional().describe("Free-text search"),
      stats: z
        .array(
          z.object({
            id: z.string().describe("Trade stat id, e.g. 'explicit.stat_124131830' (from find_mod)"),
            min: z.number().optional(),
            max: z.number().optional(),
          }),
        )
        .optional()
        .describe("Mod filters (ANDed together)"),
      status: z.enum(["securable", "online", "onlineleague", "any"]).optional().describe("securable=Instant Buyout (default, REAL buyable prices); online/onlineleague=In Person (stale traps)"),
      league: z.string().optional().describe("Defaults to config/budget.json league"),
      limit: z.number().int().min(1).max(10).optional(),
    },
  },
  async ({ type, name, term, stats, status, league, limit }) => {
    if (!type && !name && !term && !stats?.length) {
      return text("Provide at least one of: type, name, term, or stats.");
    }
    const lg = league ?? loadBudget().league;
    const result = await priceCheck(lg, { type, name, term, stats, status }, limit ?? 10);
    return text(JSON.stringify(result, null, 2));
  },
);

server.registerTool(
  "currency_rate",
  {
    title: "Live currency exchange rate",
    description:
      "Get the live bulk-exchange rate between two currencies from the official trade site: how many units of " +
      "`have` are needed for 1 `want` (e.g. want='divine', have='exalted' -> exalted per divine). Returns best + " +
      "median rate over the cheapest offers. Use this to price craft costs and convert between div/ex. Currency " +
      "ids are trade ids: divine, exalted, chaos, regal, vaal, annul, alch, aug, transmute, mirror, etc.",
    inputSchema: {
      want: z.string().describe("Currency you want to buy (trade id), e.g. 'divine'"),
      have: z.string().describe("Currency you pay with (trade id), e.g. 'exalted'"),
      league: z.string().optional(),
      limit: z.number().int().min(1).max(20).optional(),
    },
  },
  async ({ want, have, league, limit }) => {
    const lg = league ?? loadBudget().league;
    return text(JSON.stringify(await currencyRate(lg, want, have, limit ?? 10), null, 2));
  },
);

server.registerTool(
  "craft_ev",
  {
    title: "Craft expected value (cost & profit in divines)",
    description:
      "Run a craft simulation AND price it live: combines simulate_craft's currency consumption with live " +
      "exchange rates to return expected cost per attempt, expected cost per successful craft (recipe re-run " +
      "until success), and expected profit vs a resale value and your bankroll. Prices the orbs automatically; " +
      "essence/desecration/omen costs are item-specific and reported as unpriced (relay the warning). Pass " +
      "saleExalted (expected resale) and baseCostExalted (cost of the starting base) for a full profit number.",
    inputSchema: {
      classSlug: z.string(),
      itemLevel: z.number().int().min(1).max(100),
      startRarity: z.enum(["normal", "magic", "rare", "unique"]).default("normal"),
      startMods: z
        .array(
          z.object({
            slot: z.enum(["prefix", "suffix"]),
            text: z.string(),
            family: z.array(z.string()).optional(),
            fractured: z.boolean().optional(),
          }),
        )
        .optional(),
      recipe: z
        .array(
          z.object({
            op: z.string(),
            repeat: z.number().int().min(1).optional(),
            untilFull: z.boolean().optional(),
            omens: z.array(z.enum(["sinistral", "dextral", "greater", "whittling", "light", "echoes"])).optional(),
            guarantee: z
              .object({ text: z.string(), slot: z.enum(["prefix", "suffix"]), family: z.array(z.string()).optional(), level: z.number().int().optional() })
              .optional(),
            minLevel: z.number().int().optional(),
          }),
        )
        .describe("Ordered crafting steps (same format as simulate_craft)"),
      target: z.array(modReq),
      trials: z.number().int().min(1000).max(500000).optional(),
      league: z.string().optional().describe("Defaults to config/budget.json league"),
      saleExalted: z.number().optional().describe("Expected resale value of a success, in exalted"),
      baseCostExalted: z.number().optional().describe("Cost of the starting base item, in exalted"),
      salvageExalted: z.number().optional().describe("Resale value of a FAILED craft, in exalted (still sells)"),
    },
  },
  async ({ classSlug, itemLevel, startRarity, startMods, recipe, target, trials, league, saleExalted, baseCostExalted, salvageExalted }) => {
    const result = await craftEV({
      league: league ?? loadBudget().league,
      classSlug,
      start: {
        rarity: startRarity,
        itemLevel,
        mods: (startMods ?? []).map((m) => ({ ...m, family: m.family ?? [], name: m.text, level: 0, weight: 0, pool: "normal" })),
      },
      recipe,
      target: { all: target },
      trials,
      saleExalted,
      baseCostExalted,
      salvageExalted,
    });
    return text(JSON.stringify(result, null, 2));
  },
);

server.registerTool(
  "value_item",
  {
    title: "Value an item from live comparables",
    description:
      "Estimate what a (crafted) item would SELL for, using live trade comparables. Provide the base 'type' " +
      "and/or unique 'name' plus the key 'stats' (trade stat ids from find_mod, each with a 'min' = your roll). " +
      "Returns the cheapest comparable (your competitive sell price) and the median of the cheapest listings, " +
      "normalized to exalted AND divines, plus liquidity (how many competitors). Use this to get a real " +
      "saleExalted for craft_ev, or to price an item you already have. Warns on thin markets.",
    inputSchema: {
      type: z.string().optional().describe("Exact base type, e.g. 'Gold Amulet'"),
      name: z.string().optional().describe("Unique item name"),
      stats: z
        .array(
          z.object({
            id: z.string().describe("Trade stat id (from find_mod)"),
            min: z.number().optional().describe("Your roll value — finds items at least this good"),
            max: z.number().optional(),
          }),
        )
        .optional()
        .describe("Key mods that define the item's value (ANDed)"),
      status: z.enum(["securable", "online", "onlineleague", "any"]).optional().describe("securable=Instant Buyout (default, REAL buyable prices); online/onlineleague=In Person (stale traps)"),
      category: z.string().optional().describe("Item category, e.g. 'accessory.amulet', 'weapon.sceptre' (to value a whole class)"),
      rarity: z.string().optional().describe("'magic' for a craftable BASE, 'rare' for a finished item, etc."),
      corrupted: z.boolean().optional().describe("Set false to exclude corrupted (needed for craftable bases)"),
      league: z.string().optional(),
      sampleSize: z.number().int().min(1).max(10).optional(),
    },
  },
  async ({ type, name, stats, status, category, rarity, corrupted, league, sampleSize }) => {
    if (!type && !name && !stats?.length && !category) {
      return text("Provide at least one of: type, name, stats, or category.");
    }
    const lg = league ?? loadBudget().league;
    return text(JSON.stringify(await valueItem(lg, { type, name, stats, status, category, rarity, corrupted }, sampleSize ?? 10), null, 2));
  },
);

server.registerTool(
  "find_flips",
  {
    title: "Find underpriced items to flip",
    description:
      "Find mispriced (underpriced) listings to buy-low/sell-high, within an item PROFILE you define (base " +
      "'type' and/or 'name' and/or key 'stats' from find_mod). The profile must be tight enough that matches " +
      "are genuinely comparable. Returns each listing priced at/under fair-value/minRoi, with its est. profit, " +
      "ROI, and ACTUAL MODS so you can verify it's a real mispricing (not cheap due to a worse roll, missing " +
      "mod, or corruption). 'fair' = median price of the comparables. Read-only; resale is not guaranteed.",
    inputSchema: {
      type: z.string().optional().describe("Exact base type, e.g. 'Gold Amulet'"),
      name: z.string().optional().describe("Unique item name"),
      stats: z
        .array(z.object({ id: z.string(), min: z.number().optional(), max: z.number().optional() }))
        .optional()
        .describe("Key mods defining the profile (from find_mod), each with optional min/max"),
      minRoi: z.number().min(1).optional().describe("Min fair/listed ratio to flag a flip (default: budget min_expected_roi)"),
      status: z.enum(["securable", "online", "onlineleague", "any"]).optional().describe("securable=Instant Buyout (default, REAL buyable prices); online/onlineleague=In Person (stale traps)"),
      league: z.string().optional(),
      sampleSize: z.number().int().min(3).max(10).optional(),
    },
  },
  async ({ type, name, stats, minRoi, status, league, sampleSize }) => {
    if (!type && !name && !stats?.length) {
      return text("Provide an item profile: at least one of type, name, or stats.");
    }
    const b = loadBudget();
    const result = await findFlips(
      league ?? b.league,
      { type, name, stats, status },
      minRoi ?? b.risk.min_expected_roi,
      sampleSize ?? 10,
    );
    return text(JSON.stringify(result, null, 2));
  },
);

server.registerTool(
  "find_breakpoints",
  {
    title: "Scan for breakpoint crafts",
    description:
      "Automated craft discovery: for each (category, mod-tier) candidate, price an item at exactly +N vs " +
      "+(N+1) using securable prices. A big price gap = a breakpoint craft (buy +N cheap, cross it via catalyst " +
      "quality / +1-all-skills stacking / etc., sell +N+1). Ranks by gap × liquidity. The proven hits are amulet " +
      "skill-level mods at the 3→4 tier (spell/melee/minion/projectile). Provide candidates with trade stat ids " +
      "(from find_mod) and item categories (e.g. 'accessory.amulet').",
    inputSchema: {
      preset: z
        .enum(["amulet-skills"])
        .optional()
        .describe("'amulet-skills' = rescan the validated amulet skill-level family in one call (no candidates needed)"),
      candidates: z
        .array(
          z.object({
            label: z.string(),
            category: z.string().describe("e.g. 'accessory.amulet', 'weapon.wand'"),
            statId: z.string().describe("trade stat id, e.g. 'explicit.stat_124131830'"),
            buyTier: z.number().int().describe("the +N tier you'd buy (sells at +N+1)"),
          }),
        )
        .optional()
        .describe("Custom breakpoint candidates to scan (or use a preset)"),
      league: z.string().optional(),
    },
  },
  async ({ preset, candidates, league }) => {
    const lg = league ?? loadBudget().league;
    const cands = preset === "amulet-skills" ? PRESET_AMULET_SKILLS : candidates ?? [];
    if (!cands.length) return text("Provide candidates or preset:'amulet-skills'.");
    return text(JSON.stringify(await scanBreakpoints(lg, cands), null, 2));
  },
);

const transport = new StdioServerTransport();
await server.connect(transport);
