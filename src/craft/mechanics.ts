/**
 * EDITABLE GAME-MECHANICS CONFIG — the single source of truth for how each currency behaves.
 *
 * Values below were researched against patch 0.5.x "Runes of Aldur" (current mid-2026) from poe2db
 * stat blocks + official GGG forum/patch notes. PoE2 mechanics change between patches and the user is
 * the game authority: if a number is wrong, fix it HERE and the whole simulator updates.
 *
 * confidence: "solid"  = primary-source confirmed
 *             "check"   = believed correct, worth re-confirming in-game before big spends
 *             "todo"    = placeholder; not yet trustworthy, simulator warns if used
 */

export type Rarity = "normal" | "magic" | "rare" | "unique";

export const RARITY_CAPS: Record<Rarity, { prefix: number; suffix: number }> = {
  normal: { prefix: 0, suffix: 0 },
  magic: { prefix: 1, suffix: 1 }, // confirmed
  rare: { prefix: 3, suffix: 3 }, // confirmed (treated as a parameter; some affixes change it)
  unique: { prefix: 0, suffix: 0 }, // fixed explicit mods; not craftable with normal orbs
};

export interface CurrencyMechanic {
  requires?: Rarity | Rarity[] | null; // required rarity/rarities before use
  setsRarity?: Rarity; // rarity after use
  adds?: number; // random mods added (weighted from pool)
  removes?: number; // random existing mods removed (uniform)
  /** Clear existing (non-fractured) mods before adding (e.g. Alchemy on a Magic item). */
  clears?: boolean;
  pool?: string; // poe2db pool the adds draw from
  /**
   * Minimum modifier level the ADDED mod is restricted to (Greater/Perfect variants).
   * NOTE: in-game this is a SOFT floor — the affix group is chosen first, so it can occasionally
   * yield a sub-threshold mod when a group lacks high tiers. We model it as a hard floor and flag it.
   */
  minModLevel?: number;
  /** Special op: fracture (lock) a random non-fractured mod. */
  fracture?: boolean;
  /** Special op: place a caller-supplied GUARANTEED mod (essences). */
  guarantees?: boolean;
  /** Special op: desecration — draw this many candidates and choose 1 (Well of Souls). */
  choose?: number;
  confidence: "solid" | "check" | "todo";
  note?: string;
}

export const MECHANICS: Record<string, CurrencyMechanic> = {
  // --- Transmutation (Normal -> Magic, +1) : Greater 44, Perfect 70 ---
  transmutation: { requires: "normal", setsRarity: "magic", adds: 1, pool: "normal", confidence: "solid" },
  greater_transmutation: { requires: "normal", setsRarity: "magic", adds: 1, pool: "normal", minModLevel: 44, confidence: "solid" },
  perfect_transmutation: { requires: "normal", setsRarity: "magic", adds: 1, pool: "normal", minModLevel: 70, confidence: "solid" },

  // --- Augmentation (Magic +1) : Greater 44, Perfect 70 ---
  augmentation: { requires: "magic", adds: 1, pool: "normal", confidence: "solid" },
  greater_augmentation: { requires: "magic", adds: 1, pool: "normal", minModLevel: 44, confidence: "solid" },
  perfect_augmentation: { requires: "magic", adds: 1, pool: "normal", minModLevel: 70, confidence: "solid" },

  // --- Regal (Magic -> Rare, +1) : Greater 35, Perfect 50 ---
  regal: { requires: "magic", setsRarity: "rare", adds: 1, pool: "normal", confidence: "solid" },
  greater_regal: { requires: "magic", setsRarity: "rare", adds: 1, pool: "normal", minModLevel: 35, confidence: "solid" },
  perfect_regal: { requires: "magic", setsRarity: "rare", adds: 1, pool: "normal", minModLevel: 50, confidence: "solid" },

  // --- Exalted (Rare +1) : Greater 35, Perfect 50 ---
  exalted: { requires: "rare", adds: 1, pool: "normal", confidence: "solid" },
  greater_exalted: { requires: "rare", adds: 1, pool: "normal", minModLevel: 35, confidence: "solid" },
  perfect_exalted: { requires: "rare", adds: 1, pool: "normal", minModLevel: 50, confidence: "solid" },

  // --- Chaos (Rare: remove 1 random + add 1 random) : Greater/Perfect restrict the ADD to 35/50 ---
  chaos: { requires: "rare", removes: 1, adds: 1, pool: "normal", confidence: "solid", note: "remove 1 random + add 1 random" },
  greater_chaos: { requires: "rare", removes: 1, adds: 1, pool: "normal", minModLevel: 35, confidence: "solid" },
  perfect_chaos: { requires: "rare", removes: 1, adds: 1, pool: "normal", minModLevel: 50, confidence: "solid" },

  // --- Alchemy (Normal OR Magic -> Rare, +4 fixed; clears a Magic item's mods first) ---
  alchemy: { requires: ["normal", "magic"], setsRarity: "rare", adds: 4, clears: true, pool: "normal", confidence: "solid", note: "Normal or Magic -> Rare with exactly 4 mods; Magic input's mods are not preserved." },

  // --- Annulment (remove 1 random; needs mods, so Magic or Rare) ---
  annulment: { requires: ["magic", "rare"], adds: 0, removes: 1, confidence: "solid", note: "Removes one random non-fractured mod." },

  // --- Fracture (lock a random mod; needs Rare with >=4 mods) ---
  fracture: { requires: "rare", fracture: true, confidence: "solid", note: "Locks a RANDOM non-fractured mod; requires >=4 mods. Not targetable." },

  // --- Divine (reroll numeric values only; no mod-set change -> no-op for combinatoric sim) ---
  divine: { adds: 0, removes: 0, confidence: "solid", note: "Rerolls mod values only; does not change which mods exist." },

  // --- Essences: place a caller-supplied GUARANTEED mod (use the essence catalog for which mod/slot) ---
  essence: { requires: "magic", setsRarity: "rare", guarantees: true, confidence: "check", note: "Lesser/Normal/Greater: Magic->Rare + 1 guaranteed mod (caller supplies it). Like Regal-with-guarantee." },
  perfect_essence: { requires: "rare", removes: 1, guarantees: true, pool: "perfect_essence", confidence: "check", note: "Perfect essence on Rare: remove 1 random + add caller-supplied guaranteed perfect mod." },
  // --- Desecration: draw 3 from the desecrated pool, choose 1 (Omen of Echoes rerolls the 3) ---
  desecration: { requires: "rare", choose: 3, pool: "desecrated", confidence: "check", note: "Abyssal bone -> reveal = choose 1 of 3 from desecrated pool. Bone tier sets minLevel (Ancestral=40). If full, removes a random mod first. Omen 'echoes' rerolls the 3." },
  vaal: { confidence: "todo", note: "Corruption: NO official odds. Community ~25% each: nothing / reroll 1-3 affixes / add corrupted implicit / add socket (caster wpn=quality; jewellery=no socket). Terminal lock. Model as parameterized weights. Not yet modeled." },
  sanctification: { requires: "rare", confidence: "todo", note: "Omen of Sanctification + Divine on Rare: per-mod 0.78-1.22x value multiplier (can exceed tier max, can roll DOWN), then LOCKS item. Value-scaling, not mod-set; not yet modeled." },
};

/**
 * Omen modifiers applied to the NEXT currency use:
 * - sinistral = prefix-only (adds) / prefix-only (removes); on multi-add (alchemy) = maximize prefixes
 * - dextral   = suffix equivalent
 * - greater   = double the effect (e.g. Omen of Greater Exaltation -> exalt adds 2)
 * - whittling = Chaos removes the LOWEST mod-level mod instead of a random one
 * - light     = Annulment removes ONLY a Desecrated modifier
 * - echoes    = desecration rerolls its choose-of-3 options
 */
export type Omen = "sinistral" | "dextral" | "greater" | "whittling" | "light" | "echoes";
