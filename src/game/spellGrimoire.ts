import type { MagicElementId } from './shopCatalog';

export type SpellTier = 1 | 2 | 3 | 4 | 5;

export type MagePotentialId = 'fledgling' | 'gifted' | 'prodigy' | 'transcendent';

export interface MagePotentialDef {
  id: MagePotentialId;
  name: string;
  weight: number;
  spellCount: 2 | 3;
  potencyMult: number;
  castRateMult: number;
  earlyTierBonus: 0 | 1;
  badgeHex: string;
}

export const MAGE_POTENTIALS: readonly MagePotentialDef[] = [
  {
    id: 'fledgling',
    name: 'Fledgling',
    weight: 50,
    spellCount: 2,
    potencyMult: 1.0,
    castRateMult: 1.0,
    earlyTierBonus: 0,
    badgeHex: '#9CA3AF',
  },
  {
    id: 'gifted',
    name: 'Gifted',
    weight: 30,
    spellCount: 2,
    potencyMult: 1.15,
    castRateMult: 1.1,
    earlyTierBonus: 0,
    badgeHex: '#38BDF8',
  },
  {
    id: 'prodigy',
    name: 'Prodigy',
    weight: 15,
    spellCount: 3,
    potencyMult: 1.3,
    castRateMult: 1.16,
    earlyTierBonus: 1,
    badgeHex: '#A855F7',
  },
  {
    id: 'transcendent',
    name: 'Transcendent',
    weight: 5,
    spellCount: 3,
    potencyMult: 1.5,
    castRateMult: 1.28,
    earlyTierBonus: 0,
    badgeHex: '#FACC15',
  },
] as const;

export const SPELL_TIER_UNLOCK_LEVELS: Record<SpellTier, number> = {
  1: 1,
  2: 15,
  3: 30,
  4: 50,
  5: 75,
};

export type SpellEffectKind =
  | 'projectile'
  | 'multi_projectile'
  | 'aoe'
  | 'beam'
  | 'heal'
  | 'buff'
  | 'debuff'
  | 'vortex';

export interface SpellDef {
  id: string;
  name: string;
  elementId: MagicElementId;
  tier: SpellTier;
  unlockLevel: number;
  kind: SpellEffectKind;
  cooldown: number;
  dmgMult: number;
  aoeRadius?: number;
  projectileCount?: number;
  healPct?: number;
  partyTarget?: boolean;
  slowPct?: number;
  slowSec?: number;
  stunSec?: number;
  armorBonus?: number;
  buffSec?: number;
  dmgReduction?: number;
  lifestealPct?: number;
  burnDpsMult?: number;
  burnSec?: number;
  speedBonus?: number;
  shieldHits?: number;
  reflectPct?: number;
  pullForce?: number;
  summary: string;
}

/**
 * Complete 70-Spell Level-Gated Grimoire
 * Exactly 2 distinct spells per Tier × 5 Tiers × 7 Magic Elements = 70 spells.
 */
export const SPELL_GRIMOIRE: readonly SpellDef[] = [
  // =========================================================================
  // EARTH (10 Spells)
  // =========================================================================
  {
    id: 'earth_t1_stone_toss',
    name: 'Stone Toss',
    elementId: 'earth',
    tier: 1,
    unlockLevel: 1,
    kind: 'projectile',
    cooldown: 3.4,
    dmgMult: 1.15,
    summary: 'Hurls a jagged rock bolt',
  },
  {
    id: 'earth_t1_pebble_barrage',
    name: 'Pebble Barrage',
    elementId: 'earth',
    tier: 1,
    unlockLevel: 1,
    kind: 'multi_projectile',
    cooldown: 4.2,
    dmgMult: 0.48,
    projectileCount: 3,
    summary: 'Fires 3 rapid stone shards',
  },
  {
    id: 'earth_t2_earthen_skin',
    name: 'Earthen Skin',
    elementId: 'earth',
    tier: 2,
    unlockLevel: 15,
    kind: 'buff',
    cooldown: 7.5,
    dmgMult: 0,
    armorBonus: 0.3,
    buffSec: 4.0,
    summary: '+30% Armor for 4s',
  },
  {
    id: 'earth_t2_mud_snare',
    name: 'Mud Snare',
    elementId: 'earth',
    tier: 2,
    unlockLevel: 15,
    kind: 'debuff',
    cooldown: 5.5,
    dmgMult: 0.95,
    slowPct: 0.35,
    slowSec: 3.2,
    summary: 'Snares foe (-35% speed)',
  },
  {
    id: 'earth_t3_quake_stomp',
    name: 'Quake Stomp',
    elementId: 'earth',
    tier: 3,
    unlockLevel: 30,
    kind: 'aoe',
    cooldown: 6.8,
    dmgMult: 1.35,
    aoeRadius: 2.0,
    stunSec: 0.7,
    summary: 'Shockwave stun (0.7s)',
  },
  {
    id: 'earth_t3_rock_wallop',
    name: 'Rock Wallop',
    elementId: 'earth',
    tier: 3,
    unlockLevel: 30,
    kind: 'projectile',
    cooldown: 5.0,
    dmgMult: 1.55,
    stunSec: 0.35,
    summary: 'Heavy boulder knockback',
  },
  {
    id: 'earth_t4_stone_spire',
    name: 'Stone Spire',
    elementId: 'earth',
    tier: 4,
    unlockLevel: 50,
    kind: 'beam',
    cooldown: 6.2,
    dmgMult: 1.75,
    aoeRadius: 1.2,
    summary: 'Piercing jagged stone pillar',
  },
  {
    id: 'earth_t4_ironhide_bastion',
    name: 'Ironhide Bastion',
    elementId: 'earth',
    tier: 4,
    unlockLevel: 50,
    kind: 'buff',
    cooldown: 9.5,
    dmgMult: 0,
    partyTarget: true,
    armorBonus: 0.45,
    buffSec: 4.5,
    summary: 'Party +45% Armor',
  },
  {
    id: 'earth_t5_tectonic_rupture',
    name: 'Tectonic Rupture',
    elementId: 'earth',
    tier: 5,
    unlockLevel: 75,
    kind: 'aoe',
    cooldown: 8.5,
    dmgMult: 2.3,
    aoeRadius: 2.5,
    stunSec: 0.9,
    summary: 'Armor-shredding quake',
  },
  {
    id: 'earth_t5_titan_boulder',
    name: 'Titan Boulder',
    elementId: 'earth',
    tier: 5,
    unlockLevel: 75,
    kind: 'aoe',
    cooldown: 9.0,
    dmgMult: 2.55,
    aoeRadius: 2.3,
    summary: 'Colossal rolling boulder AoE',
  },

  // =========================================================================
  // FIRE (10 Spells)
  // =========================================================================
  {
    id: 'fire_t1_ember_spark',
    name: 'Ember Spark',
    elementId: 'fire',
    tier: 1,
    unlockLevel: 1,
    kind: 'projectile',
    cooldown: 3.1,
    dmgMult: 1.15,
    summary: 'Fast crackling ember bolt',
  },
  {
    id: 'fire_t1_singe_bolt',
    name: 'Singe Bolt',
    elementId: 'fire',
    tier: 1,
    unlockLevel: 1,
    kind: 'projectile',
    cooldown: 4.0,
    dmgMult: 0.95,
    burnDpsMult: 0.22,
    burnSec: 2.5,
    summary: 'Scorches foe with light burn',
  },
  {
    id: 'fire_t2_flame_lash',
    name: 'Flame Lash',
    elementId: 'fire',
    tier: 2,
    unlockLevel: 15,
    kind: 'projectile',
    cooldown: 5.0,
    dmgMult: 1.15,
    burnDpsMult: 0.35,
    burnSec: 3.0,
    summary: 'Inflicts 3s heavy burn',
  },
  {
    id: 'fire_t2_heat_wave',
    name: 'Heat Wave',
    elementId: 'fire',
    tier: 2,
    unlockLevel: 15,
    kind: 'aoe',
    cooldown: 5.8,
    dmgMult: 1.2,
    aoeRadius: 1.7,
    summary: 'Short searing flame cone',
  },
  {
    id: 'fire_t3_cinder_ring',
    name: 'Cinder Ring',
    elementId: 'fire',
    tier: 3,
    unlockLevel: 30,
    kind: 'aoe',
    cooldown: 6.2,
    dmgMult: 1.35,
    aoeRadius: 1.8,
    stunSec: 0.35,
    summary: 'Close fiery knockback ring',
  },
  {
    id: 'fire_t3_blaze_lance',
    name: 'Blaze Lance',
    elementId: 'fire',
    tier: 3,
    unlockLevel: 30,
    kind: 'beam',
    cooldown: 5.4,
    dmgMult: 1.6,
    burnDpsMult: 0.25,
    burnSec: 2.5,
    summary: 'Piercing lance of fire',
  },
  {
    id: 'fire_t4_fireball',
    name: 'Fireball',
    elementId: 'fire',
    tier: 4,
    unlockLevel: 50,
    kind: 'aoe',
    cooldown: 6.5,
    dmgMult: 1.9,
    aoeRadius: 1.6,
    burnDpsMult: 0.3,
    burnSec: 2.5,
    summary: '1.6-tile explosive fireball',
  },
  {
    id: 'fire_t4_magma_eruption',
    name: 'Magma Eruption',
    elementId: 'fire',
    tier: 4,
    unlockLevel: 50,
    kind: 'aoe',
    cooldown: 7.5,
    dmgMult: 1.55,
    aoeRadius: 1.9,
    burnDpsMult: 0.45,
    burnSec: 3.0,
    summary: '3s scorching magma pool',
  },
  {
    id: 'fire_t5_inferno_meteor',
    name: 'Inferno Meteor',
    elementId: 'fire',
    tier: 5,
    unlockLevel: 75,
    kind: 'aoe',
    cooldown: 9.0,
    dmgMult: 2.65,
    aoeRadius: 2.4,
    burnDpsMult: 0.5,
    burnSec: 3.5,
    summary: 'Catastrophic sky meteor + burn',
  },
  {
    id: 'fire_t5_phoenix_nova',
    name: 'Phoenix Nova',
    elementId: 'fire',
    tier: 5,
    unlockLevel: 75,
    kind: 'aoe',
    cooldown: 9.5,
    dmgMult: 2.15,
    aoeRadius: 2.3,
    healPct: 0.22,
    summary: 'Blazing fire ring + self-heal',
  },

  // =========================================================================
  // AIR (10 Spells)
  // =========================================================================
  {
    id: 'air_t1_gale_dart',
    name: 'Gale Dart',
    elementId: 'air',
    tier: 1,
    unlockLevel: 1,
    kind: 'projectile',
    cooldown: 2.8,
    dmgMult: 1.05,
    summary: 'Rapid razor wind blade',
  },
  {
    id: 'air_t1_breeze_step',
    name: 'Breeze Step',
    elementId: 'air',
    tier: 1,
    unlockLevel: 1,
    kind: 'buff',
    cooldown: 6.5,
    dmgMult: 0,
    speedBonus: 0.2,
    buffSec: 3.0,
    summary: '+20% speed for 3s',
  },
  {
    id: 'air_t2_tailwind',
    name: 'Tailwind',
    elementId: 'air',
    tier: 2,
    unlockLevel: 15,
    kind: 'buff',
    cooldown: 7.5,
    dmgMult: 0,
    partyTarget: true,
    speedBonus: 0.25,
    buffSec: 3.5,
    summary: 'Allies +25% move & atk speed',
  },
  {
    id: 'air_t2_air_slash',
    name: 'Air Slash',
    elementId: 'air',
    tier: 2,
    unlockLevel: 15,
    kind: 'projectile',
    cooldown: 4.3,
    dmgMult: 1.4,
    summary: 'High-crit slicing gale',
  },
  {
    id: 'air_t3_gust_push',
    name: 'Gust Push',
    elementId: 'air',
    tier: 3,
    unlockLevel: 30,
    kind: 'aoe',
    cooldown: 5.8,
    dmgMult: 1.15,
    aoeRadius: 1.6,
    stunSec: 0.4,
    summary: '1.5-tile wind pushback',
  },
  {
    id: 'air_t3_whirlwind_cut',
    name: 'Whirlwind Cut',
    elementId: 'air',
    tier: 3,
    unlockLevel: 30,
    kind: 'multi_projectile',
    cooldown: 5.2,
    dmgMult: 0.95,
    projectileCount: 2,
    summary: 'Slices 2 nearby foes',
  },
  {
    id: 'air_t4_razor_cyclone',
    name: 'Razor Cyclone',
    elementId: 'air',
    tier: 4,
    unlockLevel: 50,
    kind: 'vortex',
    cooldown: 7.5,
    dmgMult: 1.85,
    aoeRadius: 2.0,
    pullForce: 0.8,
    summary: '2.5s multi-hit cyclone',
  },
  {
    id: 'air_t4_zephyr_haste',
    name: 'Zephyr Haste',
    elementId: 'air',
    tier: 4,
    unlockLevel: 50,
    kind: 'buff',
    cooldown: 8.5,
    dmgMult: 0,
    partyTarget: true,
    speedBonus: 0.35,
    buffSec: 4.5,
    summary: '+35% Atk Speed aura',
  },
  {
    id: 'air_t5_tempest_storm',
    name: 'Tempest Storm',
    elementId: 'air',
    tier: 5,
    unlockLevel: 75,
    kind: 'multi_projectile',
    cooldown: 7.8,
    dmgMult: 1.3,
    projectileCount: 3,
    summary: 'Storm chains across 3 foes',
  },
  {
    id: 'air_t5_sky_severance',
    name: 'Sky Severance',
    elementId: 'air',
    tier: 5,
    unlockLevel: 75,
    kind: 'beam',
    cooldown: 8.2,
    dmgMult: 2.45,
    aoeRadius: 1.5,
    summary: 'Piercing tempest crescent',
  },

  // =========================================================================
  // WATER (10 Spells)
  // =========================================================================
  {
    id: 'water_t1_aqua_jet',
    name: 'Aqua Jet',
    elementId: 'water',
    tier: 1,
    unlockLevel: 1,
    kind: 'projectile',
    cooldown: 3.3,
    dmgMult: 1.12,
    summary: 'Pressurized chill bolt',
  },
  {
    id: 'water_t1_splash_chill',
    name: 'Splash Chill',
    elementId: 'water',
    tier: 1,
    unlockLevel: 1,
    kind: 'debuff',
    cooldown: 4.4,
    dmgMult: 0.9,
    slowPct: 0.2,
    slowSec: 2.5,
    summary: 'Chills target (-20% speed)',
  },
  {
    id: 'water_t2_mist_veil',
    name: 'Mist Veil',
    elementId: 'water',
    tier: 2,
    unlockLevel: 15,
    kind: 'buff',
    cooldown: 7.5,
    dmgMult: 0,
    dmgReduction: 0.25,
    buffSec: 3.5,
    summary: '-25% DMG taken for 3.5s',
  },
  {
    id: 'water_t2_tide_bolt',
    name: 'Tide Bolt',
    elementId: 'water',
    tier: 2,
    unlockLevel: 15,
    kind: 'projectile',
    cooldown: 4.5,
    dmgMult: 1.32,
    slowPct: 0.2,
    slowSec: 2.0,
    summary: 'Surging push bolt',
  },
  {
    id: 'water_t3_frost_wave',
    name: 'Frost Wave',
    elementId: 'water',
    tier: 3,
    unlockLevel: 30,
    kind: 'aoe',
    cooldown: 6.2,
    dmgMult: 1.25,
    aoeRadius: 1.9,
    slowPct: 0.35,
    slowSec: 3.2,
    summary: 'Freezing cone (-35% slow)',
  },
  {
    id: 'water_t3_riptide_pull',
    name: 'Riptide Pull',
    elementId: 'water',
    tier: 3,
    unlockLevel: 30,
    kind: 'vortex',
    cooldown: 6.0,
    dmgMult: 1.2,
    aoeRadius: 1.7,
    stunSec: 0.45,
    summary: 'Disruptive tidal pull',
  },
  {
    id: 'water_t4_tidal_prison',
    name: 'Tidal Prison',
    elementId: 'water',
    tier: 4,
    unlockLevel: 50,
    kind: 'debuff',
    cooldown: 7.5,
    dmgMult: 1.45,
    stunSec: 1.6,
    summary: '1.6s water-bubble trap',
  },
  {
    id: 'water_t4_glacial_spike',
    name: 'Glacial Spike',
    elementId: 'water',
    tier: 4,
    unlockLevel: 50,
    kind: 'projectile',
    cooldown: 5.6,
    dmgMult: 1.95,
    slowPct: 0.3,
    slowSec: 2.5,
    summary: 'Armor-piercing ice shard',
  },
  {
    id: 'water_t5_abyssal_maelstrom',
    name: 'Abyssal Maelstrom',
    elementId: 'water',
    tier: 5,
    unlockLevel: 75,
    kind: 'vortex',
    cooldown: 8.8,
    dmgMult: 2.35,
    aoeRadius: 2.4,
    pullForce: 1.2,
    slowPct: 0.45,
    slowSec: 3.5,
    summary: 'Pulling abyssal whirlpool',
  },
  {
    id: 'water_t5_tsunami_surge',
    name: 'Tsunami Surge',
    elementId: 'water',
    tier: 5,
    unlockLevel: 75,
    kind: 'beam',
    cooldown: 8.5,
    dmgMult: 2.4,
    aoeRadius: 2.0,
    stunSec: 0.65,
    summary: 'Crushing corridor tidal wave',
  },

  // =========================================================================
  // HEALING (10 Spells)
  // =========================================================================
  {
    id: 'healing_t1_minor_mend',
    name: 'Minor Mend',
    elementId: 'healing',
    tier: 1,
    unlockLevel: 1,
    kind: 'heal',
    cooldown: 5.5,
    dmgMult: 0,
    healPct: 0.18,
    summary: 'Heals injured ally for 18% HP',
  },
  {
    id: 'healing_t1_soothing_drop',
    name: 'Soothing Drop',
    elementId: 'healing',
    tier: 1,
    unlockLevel: 1,
    kind: 'heal',
    cooldown: 5.0,
    dmgMult: 0,
    healPct: 0.14,
    summary: 'Gentle restorative droplet',
  },
  {
    id: 'healing_t2_cleanse_light',
    name: 'Cleanse Light',
    elementId: 'healing',
    tier: 2,
    unlockLevel: 15,
    kind: 'heal',
    cooldown: 6.2,
    dmgMult: 0,
    healPct: 0.2,
    summary: 'Cleanses burn/slow + heals',
  },
  {
    id: 'healing_t2_vital_spark',
    name: 'Vital Spark',
    elementId: 'healing',
    tier: 2,
    unlockLevel: 15,
    kind: 'heal',
    cooldown: 6.0,
    dmgMult: 0,
    healPct: 0.16,
    speedBonus: 0.12,
    buffSec: 3.0,
    summary: 'Heals + empowers ally',
  },
  {
    id: 'healing_t3_regrowth_pulse',
    name: 'Regrowth Pulse',
    elementId: 'healing',
    tier: 3,
    unlockLevel: 30,
    kind: 'heal',
    cooldown: 7.2,
    dmgMult: 0,
    partyTarget: true,
    healPct: 0.18,
    summary: 'AoE emerald healing pulse',
  },
  {
    id: 'healing_t3_barrier_touch',
    name: 'Barrier Touch',
    elementId: 'healing',
    tier: 3,
    unlockLevel: 30,
    kind: 'buff',
    cooldown: 6.8,
    dmgMult: 0,
    shieldHits: 1,
    buffSec: 5.0,
    summary: 'Shield blocks next hit',
  },
  {
    id: 'healing_t4_sanctuary_ward',
    name: 'Sanctuary Ward',
    elementId: 'healing',
    tier: 4,
    unlockLevel: 50,
    kind: 'buff',
    cooldown: 8.5,
    dmgMult: 0,
    partyTarget: true,
    dmgReduction: 0.3,
    shieldHits: 1,
    buffSec: 4.5,
    summary: 'Radiant party ward shield',
  },
  {
    id: 'healing_t4_mass_renewal',
    name: 'Mass Renewal',
    elementId: 'healing',
    tier: 4,
    unlockLevel: 50,
    kind: 'heal',
    cooldown: 8.0,
    dmgMult: 0,
    partyTarget: true,
    healPct: 0.28,
    summary: 'Restores 28% HP to allies',
  },
  {
    id: 'healing_t5_divine_renewal',
    name: 'Divine Renewal',
    elementId: 'healing',
    tier: 5,
    unlockLevel: 75,
    kind: 'heal',
    cooldown: 10.0,
    dmgMult: 0,
    partyTarget: true,
    healPct: 0.4,
    dmgReduction: 0.9,
    buffSec: 1.5,
    summary: 'Massive heal + 1.5s ward',
  },
  {
    id: 'healing_t5_immortal_grace',
    name: 'Immortal Grace',
    elementId: 'healing',
    tier: 5,
    unlockLevel: 75,
    kind: 'buff',
    cooldown: 10.5,
    dmgMult: 0,
    partyTarget: true,
    shieldHits: 2,
    buffSec: 4.0,
    summary: 'Prevents fatal blow for 4s',
  },

  // =========================================================================
  // LIGHT — 1.5% ULTRA-RARE (10 Spells)
  // =========================================================================
  {
    id: 'light_t1_sun_spark',
    name: 'Sun Spark',
    elementId: 'light',
    tier: 1,
    unlockLevel: 1,
    kind: 'projectile',
    cooldown: 3.1,
    dmgMult: 1.28,
    summary: 'Piercing golden solar bolt',
  },
  {
    id: 'light_t1_dawn_gleam',
    name: 'Dawn Gleam',
    elementId: 'light',
    tier: 1,
    unlockLevel: 1,
    kind: 'projectile',
    cooldown: 4.3,
    dmgMult: 1.05,
    shieldHits: 1,
    summary: 'Radiant strike + tiny shield',
  },
  {
    id: 'light_t2_blinding_flash',
    name: 'Blinding Flash',
    elementId: 'light',
    tier: 2,
    unlockLevel: 15,
    kind: 'debuff',
    cooldown: 5.5,
    dmgMult: 1.15,
    slowPct: 0.3,
    slowSec: 3.2,
    summary: 'Blinds foe (-30% hit speed)',
  },
  {
    id: 'light_t2_prism_bolt',
    name: 'Prism Bolt',
    elementId: 'light',
    tier: 2,
    unlockLevel: 15,
    kind: 'multi_projectile',
    cooldown: 4.8,
    dmgMult: 0.92,
    projectileCount: 2,
    summary: 'Splits radiant light to 2 foes',
  },
  {
    id: 'light_t3_radiant_lance',
    name: 'Radiant Lance',
    elementId: 'light',
    tier: 3,
    unlockLevel: 30,
    kind: 'beam',
    cooldown: 5.6,
    dmgMult: 1.75,
    aoeRadius: 1.4,
    summary: 'Golden beam pierces 2 foes',
  },
  {
    id: 'light_t3_halo_shield',
    name: 'Halo Shield',
    elementId: 'light',
    tier: 3,
    unlockLevel: 30,
    kind: 'buff',
    cooldown: 7.5,
    dmgMult: 0,
    partyTarget: true,
    dmgReduction: 0.32,
    buffSec: 4.0,
    summary: 'Celestial radiant barrier',
  },
  {
    id: 'light_t4_aegis_of_dawn',
    name: 'Aegis of Dawn',
    elementId: 'light',
    tier: 4,
    unlockLevel: 50,
    kind: 'buff',
    cooldown: 8.8,
    dmgMult: 0,
    partyTarget: true,
    dmgReduction: 0.35,
    reflectPct: 0.35,
    buffSec: 4.5,
    summary: 'Dome reflects 35% DMG',
  },
  {
    id: 'light_t4_seraph_beam',
    name: 'Seraph Beam',
    elementId: 'light',
    tier: 4,
    unlockLevel: 50,
    kind: 'beam',
    cooldown: 6.4,
    dmgMult: 2.1,
    aoeRadius: 1.5,
    summary: 'Sustained angelic light beam',
  },
  {
    id: 'light_t5_solar_judgment',
    name: 'Solar Judgment',
    elementId: 'light',
    tier: 5,
    unlockLevel: 75,
    kind: 'aoe',
    cooldown: 9.2,
    dmgMult: 2.85,
    aoeRadius: 2.6,
    partyTarget: true,
    dmgReduction: 0.4,
    buffSec: 4.0,
    summary: 'Sky pillar AoE + party shield',
  },
  {
    id: 'light_t5_celestial_supernova',
    name: 'Celestial Supernova',
    elementId: 'light',
    tier: 5,
    unlockLevel: 75,
    kind: 'aoe',
    cooldown: 9.8,
    dmgMult: 3.1,
    aoeRadius: 2.8,
    stunSec: 0.9,
    summary: 'Blinding golden supernova blast',
  },

  // =========================================================================
  // DARKNESS — 1.5% ULTRA-RARE (10 Spells)
  // =========================================================================
  {
    id: 'darkness_t1_shadow_needle',
    name: 'Shadow Needle',
    elementId: 'darkness',
    tier: 1,
    unlockLevel: 1,
    kind: 'projectile',
    cooldown: 3.3,
    dmgMult: 1.2,
    lifestealPct: 0.3,
    summary: 'Void bolt drains 30% HP',
  },
  {
    id: 'darkness_t1_gloom_touch',
    name: 'Gloom Touch',
    elementId: 'darkness',
    tier: 1,
    unlockLevel: 1,
    kind: 'debuff',
    cooldown: 4.2,
    dmgMult: 1.05,
    slowPct: 0.15,
    slowSec: 3.0,
    summary: 'Saps foe power (-10% DMG)',
  },
  {
    id: 'darkness_t2_curse_of_weakness',
    name: 'Curse of Weakness',
    elementId: 'darkness',
    tier: 2,
    unlockLevel: 15,
    kind: 'debuff',
    cooldown: 5.8,
    dmgMult: 1.1,
    slowPct: 0.25,
    slowSec: 4.0,
    summary: 'Curses foe (-25% DMG for 4s)',
  },
  {
    id: 'darkness_t2_dread_bolt',
    name: 'Dread Bolt',
    elementId: 'darkness',
    tier: 2,
    unlockLevel: 15,
    kind: 'projectile',
    cooldown: 4.4,
    dmgMult: 1.48,
    summary: 'Heavy abyssal dark burst',
  },
  {
    id: 'darkness_t3_nightmare_fear',
    name: 'Nightmare Fear',
    elementId: 'darkness',
    tier: 3,
    unlockLevel: 30,
    kind: 'debuff',
    cooldown: 6.8,
    dmgMult: 1.2,
    stunSec: 1.2,
    summary: 'Rattles foe with 1.2s fear',
  },
  {
    id: 'darkness_t3_void_tendril',
    name: 'Void Tendril',
    elementId: 'darkness',
    tier: 3,
    unlockLevel: 30,
    kind: 'beam',
    cooldown: 5.8,
    dmgMult: 1.55,
    lifestealPct: 0.35,
    summary: 'Sustained abyssal life drain',
  },
  {
    id: 'darkness_t4_soul_siphon',
    name: 'Soul Siphon',
    elementId: 'darkness',
    tier: 4,
    unlockLevel: 50,
    kind: 'multi_projectile',
    cooldown: 6.4,
    dmgMult: 1.35,
    projectileCount: 2,
    lifestealPct: 0.35,
    summary: 'Drains 2 foes simultaneously',
  },
  {
    id: 'darkness_t4_abyssal_chains',
    name: 'Abyssal Chains',
    elementId: 'darkness',
    tier: 4,
    unlockLevel: 50,
    kind: 'debuff',
    cooldown: 7.4,
    dmgMult: 1.85,
    stunSec: 2.0,
    summary: '2.0s dark root + heavy DMG',
  },
  {
    id: 'darkness_t5_eclipse_oblivion',
    name: 'Eclipse Oblivion',
    elementId: 'darkness',
    tier: 5,
    unlockLevel: 75,
    kind: 'aoe',
    cooldown: 9.2,
    dmgMult: 2.9,
    aoeRadius: 2.6,
    lifestealPct: 0.45,
    summary: 'Collapsing void sphere + drain',
  },
  {
    id: 'darkness_t5_cataclysm_singularity',
    name: 'Cataclysm Singularity',
    elementId: 'darkness',
    tier: 5,
    unlockLevel: 75,
    kind: 'vortex',
    cooldown: 9.8,
    dmgMult: 3.05,
    aoeRadius: 2.8,
    pullForce: 1.4,
    stunSec: 0.85,
    summary: 'Crushing armor-stripping void',
  },
] as const;

export function getUnlockedSpellTierForLevel(level: number): SpellTier {
  if (level >= 75) return 5;
  if (level >= 50) return 4;
  if (level >= 30) return 3;
  if (level >= 15) return 2;
  return 1;
}

export function getSpellsForElement(elementId: MagicElementId): SpellDef[] {
  return SPELL_GRIMOIRE.filter((s) => s.elementId === elementId);
}

export function getUnlockedSpellsForElementAndLevel(
  elementId: MagicElementId,
  level: number,
  earlyTierBonus: 0 | 1 = 0,
): SpellDef[] {
  const maxTier = Math.min(5, getUnlockedSpellTierForLevel(level) + earlyTierBonus) as SpellTier;
  return SPELL_GRIMOIRE.filter(
    (s) => s.elementId === elementId && s.tier <= maxTier,
  );
}

export function rollMagePotential(rng = Math.random): MagePotentialDef {
  const total = MAGE_POTENTIALS.reduce((acc, p) => acc + p.weight, 0);
  let cursor = rng() * total;
  for (const p of MAGE_POTENTIALS) {
    cursor -= p.weight;
    if (cursor <= 0) return p;
  }
  return MAGE_POTENTIALS[0];
}

export function getMagePotentialById(id: MagePotentialId): MagePotentialDef {
  return MAGE_POTENTIALS.find((p) => p.id === id) ?? MAGE_POTENTIALS[0];
}

/**
 * Rolls a Mage's unique level-gated spell loadout:
 * - Strictly draws ONLY from tiers unlocked at `level` (except Prodigy, which can draw 1 spell 1 tier early).
 * - Always prioritizes including at least 1 spell from the Mage's highest unlocked tier so high-level Mages feel epic!
 */
export function rollMageLoadout(
  elementId: MagicElementId,
  level: number,
  potential: MagePotentialDef,
  rng = Math.random,
): SpellDef[] {
  const baseMaxTier = getUnlockedSpellTierForLevel(level);
  const basePool = SPELL_GRIMOIRE.filter(
    (s) => s.elementId === elementId && s.tier <= baseMaxTier,
  );
  const earlyTier = Math.min(5, baseMaxTier + potential.earlyTierBonus) as SpellTier;
  const earlyPool =
    potential.earlyTierBonus > 0 && earlyTier > baseMaxTier
      ? SPELL_GRIMOIRE.filter(
          (s) => s.elementId === elementId && s.tier === earlyTier,
        )
      : [];

  const picked: SpellDef[] = [];
  const usedIds = new Set<string>();

  const pickOne = (list: SpellDef[]): SpellDef | null => {
    const avail = list.filter((s) => !usedIds.has(s.id));
    if (avail.length === 0) return null;
    const chosen = avail[Math.floor(rng() * avail.length)] ?? avail[0];
    usedIds.add(chosen.id);
    picked.push(chosen);
    return chosen;
  };

  // Prodigy gets 1 early-tier spell if available
  if (earlyPool.length > 0) {
    pickOne(earlyPool);
  }

  // Ensure at least 1 signature spell from highest unlocked tier
  const topTierPool = basePool.filter((s) => s.tier === baseMaxTier);
  if (picked.length < potential.spellCount && topTierPool.length > 0) {
    pickOne(topTierPool);
  }

  // Fill remaining slots from unlocked pool
  while (picked.length < potential.spellCount) {
    const added = pickOne(basePool);
    if (!added) break;
  }

  return picked;
}
