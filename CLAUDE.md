# poe2artisan — AI profit-hunting playbook

**Purpose:** This project is an MCP server of PoE2 tools so that **you (the AI) can find profitable
things for the user to do in Path of Exile 2 to make divines.** The user has limited game/crafting
knowledge — your job is to drive these tools, do the math, and hand them concrete, ranked, bankroll-
aware plays (with the steps to execute). You decide what's worth doing; the tools give you ground truth.

Read the per-session memory files too (currency mechanics, essence catalog, trade API) — they hold the
confirmed game rules and API details.

## The mission, concretely

When the user asks "find me profit" (or similar), run a **profit hunt** and return a short ranked list:
each play = expected profit in divines, ROI, the exact steps, and the risk vs their bankroll
(`get_budget` → `config/budget.json`, hand-edited). Never exceed `risk.max_craft_fraction` of bankroll
on one play; only surface plays clearing `risk.min_expected_roi`.

## The tools (11)

- `get_budget` — bankroll (divines) + risk limits. **Read first.**
- `find_mod` / `find_base` — resolve mod text / base names → trade ids & class slugs.
- `mod_pool` — weighted, ilvl-gated mod pool for a class (poe2db). Check a target mod's **weight** here.
- `simulate_craft` — Monte Carlo a currency recipe → success %, per-mod hit rates, avg currency spent.
- `craft_ev` — `simulate_craft` + live prices → expected cost/attempt, cost/success, profit & ROI vs bankroll.
- `price_check` — live cheapest listings for an item.
- `currency_rate` — live exchange rate between two currencies (best + **median**).
- `value_item` — what an item would sell for (cheapest comparable + median, in ex & div) + liquidity.
- `find_flips` — underpriced listings within an item profile (returns mods + `fewerModsThanTypical` flag).

## Persistent, market-adaptive craft discovery (THE core loop)

Profitable crafts are **market-dependent and shift over time** — there is no fixed list. Each session,
re-discover them from the LIVE securable market. Track progress in `data/craft-scoreboard.md` (metric =
# slots with a validated +EV craft; re-validate prices, they move). Goal: find a +EV craft for EVERY slot
(amulet/ring/belt/body/helmet/gloves/boots/weapon) and keep finding more as the market changes.

**DEPTH per slot, not breadth of shallow tests** (the failure mode to avoid): do NOT test generic low-tier
combos (driver + 70 life + 25% res), see 0.01d, and conclude "no edge." That is wrong — every slot is craftable.
The real procedure per slot:
1. Pull the ACTUAL valuable items: search the slot at 2-5 div, securable, high liquidity → read their EXACT
   mods + TIERS (these are what meta builds buy). Tally recurring high-value mods.
2. Marginal-analyze the REAL combo (priceDrivers / leave-one-out) to find the true price driver(s) at the
   right tiers — not a guessed mod.
3. Find the CHEAPEST METHOD to produce it, trying ALL of: essence-slam (guarantee the driver, high-weight
   life/res fill the rest), catalyst breakpoint (jewellery — value-boost a discrete mod over a search
   threshold; needs the quality model), fracture-protect + chaos/desecrate sequences, +1-stacking, pseudo/
   weighted-resistance targets. The method is the puzzle — that's why it's iterative.
4. craft_ev with securable base + method cost + success → if +EV, mark VALIDATED on the scoreboard with date.
   If not, log WHY and try the next method before giving up.

## How to hunt (methodology)

**1. Anchor the economy.** `currency_rate` for divine (ex/div) and the orbs a plan uses. Costs drift — re-check.

**2. Hunt CRAFTS (the main edge).** The profitable crafts are ones where a **deterministic method makes
a rare, valuable mod** — not RNG slamming.
   - Pick a valuable target: an item class + the mod(s) builds pay for. `value_item` → real sale price + liquidity.
   - Check how the key mod rolls: `mod_pool`. If its weight is tiny (e.g. +3 spell skills on amulet = 0.1%/slam),
     **RNG crafting is -EV — reject it.** Look for a guarantee instead:
     - **Essence** guarantees a specific mod (see essence-catalog memory; e.g. Perfect Essence of Sorcery →
       guaranteed +spell-skill levels on wand/staff). **Desecration** = choose-1-of-3 from a special pool.
     - **Omens + sequencing** (sinistral/dextral/greater/whittling/light) target slots/removals to control outcomes.
   - `craft_ev` with the real `saleExalted` (from `value_item`) and `baseCostExalted`. Recommend only if
     profit > 0, ROI ≥ `min_expected_roi`, and cost/success ≤ `max_craft_fraction` × bankroll.
   - **Essence/omen/bone costs aren't auto-priced** by `craft_ev` (it flags them). Price them yourself via
     `currency_rate` (ids like `perfect-essence-of-sorcery`, `omen-of-greater-exaltation`) and add them in.

**3. Hunt FLIPS.** `find_flips` on a **tight profile** (base + ALL the value-defining mods, so matches are
truly comparable). It's a **candidate generator, not a buy signal** — for each candidate, READ THE MODS:
reject `fewerModsThanTypical`, corrupted, or lower-rolled items (cheap usually = worse, not mispriced).
A real flip = full typical mods, listed far under fair. Tighter profile = fewer false positives.

**4. Rank & report.** Sort by expected divines. For each play give: the steps, expected profit & ROI,
the cost, the risk vs bankroll, and the confidence/caveats. Lead with the best 2-3, not a data dump.

## What actually drives value (learned empirically 2026-06-17 — the core model)

- **VALUE = COMBINATIONS, not single mods.** Single in-demand mods are ~free (deep supply): `+2 Minion
  levels` or `+30 Spirit` alone on an amulet = ~0.01-0.005 div with 1000s of listings. But `+2 Minion +
  +30 Spirit + +80 Life` TOGETHER = ~5 div, and removing ANY one collapses it to ~1ex. Craft toward the
  COMBO a build needs, not a single stat.
- **Listed price != value.** High-end listings are often overpriced asks. Trust price floor + LIQUIDITY
  together. Use `priceDrivers` (leave-one-out marginal analysis) to find what truly drives a price.
- **"50 div for 3 div replicable" is mostly fantasy.** 50-div items have 5-6 high-tier mods on one item —
  low-probability, expensive to craft (that's WHY they cost 50 div). Realistic replicable margin = craft a
  3-4 mod combo worth ~5-10 div for ~1-2 div, repeated. Be honest with the user about this.
- **The BIG-margin edge = a high-value DRIVER mod that's DETERMINISTICALLY craftable**, beating RNG:
  desecrated mods (Ulaman/Amanamu/Kurgal, ilvl 65+, build-defining) via desecration choose-1-of-3;
  essence-guaranteed mods; fracture+omen sequencing. Hunt combos where the rare driver is guaranteeable.
- **Demand source = poe.ninja** (see [[poe-ninja-access]] memory): class meta via JSON, item/slot + mod
  usage via puppeteer DOM scrape (scripts/scrape-builds.mjs). Rares dominate every gear slot (Ring 96%,
  Amulet 88%, Boots 92%...) = the craft-and-flip market. Meta now: Martial Artist (monk) 25%, Spirit
  Walker (minion/spirit) 18%, Deadeye 11%.

## Economic truths (learned from live scans — verify, they drift)

- **Surface arbitrage is ~efficient.** Divine↔exalt "best" rates (e.g. 120 buy / 170 sell) are thin-stock
  extremes, not reliable flips; the **median** is the real price and is roughly balanced. Don't oversell spreads.
- **Use median, not best.** `bestRate` is often one low-stock/scam offer. Cost/value on `medianRate`.
- **Some currencies dominate craft cost:** fracturing orb ~1199 ex (~6 div), annul median ~100 ex. A recipe
  using them is expensive — check before recommending.
- **The edge is deterministic crafts of mods that are expensive to RNG**, plus patient tight-profile flips.
  Cheap items are cheap for a reason; your value-add is the math that finds the exceptions.

## Pricing rules (get these wrong = every number is wrong)

- **ALWAYS price with `status: "securable"` (Instant Buyout)** — it's the default now. The old "online"
  status returns stale/AFK/in-person listings you CANNOT buy, making everything look ~20-25x too cheap
  (magic +3 spell amulet: "online" floor 5ex TRAP vs "securable" floor 130ex REAL). If a price looks
  suspiciously cheap, you're probably reading non-securable listings.
- **A craftable BASE = `rarity:"magic"` + `corrupted:false`** (+ `sanctified:false`). A finished RARE with
  the good mod is junk-stuffed and uncraftable — not a base. Magic +3 spell amulet base ≈ 130ex, not 5ex.
- To reverse-engineer exact trade filters, fetch a user's saved search: GET
  `/api/trade2/search/poe2/<league>/<savedSearchId>` returns its full `.query`.

## Hard rules (safety & honesty)

- **Read-only. Never** whisper, list, trade, or automate purchases. The user executes every trade by hand.
- Respect the rate limiter (it's built in) — don't hammer; batch sensibly.
- **Relay every confidence/uncertainty warning** the tools emit (mechanics tagged `check`/`todo`, thin
  markets, unpriced inputs). A wrong number costs real divines — prefer "uncertain" over a confident guess.
- Convert final numbers to **divines** and compare to bankroll. Always state the risk.

## Dev notes

TS/Node MCP server. `npm run mcp` (stdio). Tests: `scripts/*.ts` (`npx tsx scripts/probe-*.ts`),
`scripts/mcptest.mjs` (MCP boundary). League in `config/budget.json`. `.env` has POESESSID (gitignored).
Mechanics live in editable `src/craft/mechanics.ts`. Remaining TODO: vaal/sanctify ops; auto-price
essence/omen/bone in `craft_ev`; build-demand source if one appears.
