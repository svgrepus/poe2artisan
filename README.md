# poe2artisan

A personal Path of Exile 2 crafting & trading profit assistant, exposed to Claude Code as an
**MCP server**. You chat with Claude here; Claude calls these tools to price items, find flips,
value mods, and (eventually) evaluate craft paths against your bankroll.

> Built for **personal use** and **read-only** market analysis. It never messages players, lists
> items, or trades. You execute every trade by hand.

## Status

| Phase | What | State |
|---|---|---|
| **0** | Foundation: MCP server, budget config, cached client for the open trade2 static data | ✅ done |
| **1** | Pricing engine: `.env` POESESSID + header-aware rate limiter, `price_check`, `currency_rate` — ✅ live & validated (read-only) | ✅ done |
| **1.5** | Craft EV bridge: `craft_ev` = sim currency cost × live rates → expected profit/ROI in divines vs bankroll — ✅ validated | ✅ done |
| **2** | Market intel: `value_item` = live-comparable valuation (cheapest/median sell price + liquidity, normalized to ex/div). ✅ Build-demand (poe.ninja) deferred — no public PoE2 API | ✅ core done |
| **3** | Flip finder: `find_flips` = price-outlier detection within an item profile, returns mods + mod-count signal for AI verification. ✅ done | ✅ done |
| **4** | Craft engine: weighted pools (`mod_pool`) + Monte Carlo simulator (`simulate_craft`). ✅ base+Greater+Perfect orbs (exact per-family soft-floor), Chaos, Alchemy, Annul, **fracture-lock**, **omen targeting**, **essence guarantees**, **desecration choose-1-of-3 + Omen of Echoes**. Mechanics confirmed vs patch 0.5.2. Next: vaal/sanctify (parameterized), EV in divines | 🔨 in progress |

## Data sources (reality check)

- **Official trade2 static** (`/data/leagues`, `/data/stats`, `/data/items`) — open, no auth. The
  backbone: every league, the full mod/stat filter taxonomy (8k+ entries), every base item.
- **Official trade2 live** (`/search`, `/fetch`) — needs your `POESESSID` cookie and **strict**
  rate-limiting. Powers pricing & flips (Phase 1+).
- **poe2db** — **the weight authority.** Each item-CLASS page (e.g. `/us/Wands`) embeds a
  `new ModsView({...})` JSON blob: every craftable modifier, grouped by pool (normal / essence /
  desecrated / corrupted / perfect_essence / destruction…), each tier with its required item Level,
  prefix/suffix, spawn weight (`DropChance`), and mod family. This drives the probability engine.
  Plain HTTP — no browser needed. Validated: ilvl-1 Wand prefixes = 50% mana / 50% spell dmg.
- **RePoE fork** (`repoe-fork.github.io/poe2/`, cached in `data/repoe/`) — used for **naming and
  prefix/suffix classification only**, NOT weights.
- **poe.ninja poe2** (economy / builds) — no stable public API found yet; under investigation.

### Probability model

At item level *L*, a pool's mods are filtered to tiers with `Level <= L`, split into prefix/suffix,
weights summed per slot; each tier's roll chance = its weight ÷ slot-pool sum. Known gaps (the engine
flags these): class-level only (base-specific tag restrictions not yet applied), and multi-mod /
family mutual-exclusion not yet modeled.

## Setup

```bash
npm install
npm run probe:static   # sanity check against live endpoints
```

The server is registered in `.mcp.json`, so Claude Code picks it up in this project. Approve it
when prompted, then ask things like *"what's my budget?"* or *"find the stat id for +1 to level of
all spell skills"*.

For Phase 1 (live prices), copy `.env.example` to `.env` and add your `POESESSID`.

## Config

Edit **`config/budget.json`** by hand as your stash changes:

- `bankroll_divines` — liquid crafting budget in Divine Orbs
- `league` — must match a `/data/leagues` id (currently `Runes of Aldur`)
- `risk.max_craft_fraction` — cap per-craft risk vs bankroll
- `risk.min_expected_roi` — minimum EV multiple to surface a craft/flip

## Tools (current)

- `get_budget` — current bankroll & risk limits
- `list_leagues` — live league list
- `find_mod` — resolve mod text → trade stat-filter ids (all variants)
- `find_base` — resolve keyword → base item types
- `mod_pool` — **weighted, item-level-gated modifier pool** for a class (poe2db); prefix/suffix
  split with exact roll chances. The core of the craft-odds engine.
- `price_check` — **live** cheapest listings for an item (type/name/term/stats) from the official trade
  site. Read-only, rate-limited. Returns total count + cheapest N (price, account, ilvl, corrupt, mods).
- `currency_rate` — **live** bulk exchange rate between two currencies (e.g. exalted per divine); best + median.
- `craft_ev` — **the profit engine.** Runs a craft simulation and prices it live: expected cost per attempt,
  expected cost per successful craft, and expected profit + ROI vs a resale value and your bankroll risk limits.
  Auto-prices orbs; flags essence/desecration/omen costs as unpriced.
- `value_item` — **what would it sell for?** Live-comparable valuation: cheapest comparable (competitive sell
  price) + median, normalized to exalted & divines, with liquidity. Feeds a real `saleExalted` into `craft_ev`.
- `find_flips` — **buy-low/sell-high candidates.** Within an item profile, returns listings priced far under
  the median (with est. profit, ROI, ACTUAL mods, and a fewer-mods flag) for you to verify. Tighter profile =
  more reliable. A candidate generator — the AI verifies each by its mods; resale not guaranteed.
- `simulate_craft` — **Monte Carlo craft-path simulator.** Runs a currency recipe thousands of times
  over the weighted pools (with slot caps, ilvl gating, family mutual-exclusion, soft-floor tier
  selection) and reports full-target success %, per-mod hit rates, and average currency spent. Supports
  base/Greater/Perfect orbs, Chaos, Alchemy, Annul, fracture, omens (sinistral/dextral/greater/echoes),
  essence guarantees, and desecration (choose-1-of-3). Mechanics live in the editable
  `src/craft/mechanics.ts`; non-confirmed steps return warnings.

## Layout

```
config/budget.json     hand-edited bankroll & risk
src/config.ts          env + budget loading
src/http.ts            cached JSON GET (User-Agent + TTL disk cache)
src/sources/           data clients (tradeStatic.ts; tradeLive.ts next)
src/tools/             (tool modules as the surface grows)
src/index.ts           MCP server entrypoint
scripts/probe-static.ts  Phase-0 verification
```
