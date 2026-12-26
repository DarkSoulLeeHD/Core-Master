import {
  CAVERN_COLS,
  CAVERN_CORE_COL,
  CAVERN_CORE_ROW,
  CAVERN_GATE_COL,
  CAVERN_GATE_ROW,
  CAVERN_ROWS,
  findCavernPath,
  getCavernCell,
  getCavernPropAt,
  isBuildableCavernTile,
} from './cavernLayout';
import type { GridCoord } from './cryptPhysics';
import type { AdventurerProfile } from './adventurerCatalog';
import type { LootItem } from './lootCatalog';
import {
  MONSTER_PERSONALITIES,
  getMonsterCatalogItem,
  getPersonalityById,
  rollMagicElement,
  type MagicElementId,
  type MonsterFamilyId,
  type MonsterPersonalityId,
  type TrapItemId,
  type WallItemId,
} from './shopCatalog';

export type StructureItemId = WallItemId | TrapItemId;

export interface PlacedStructure {
  id: string;
  itemId: StructureItemId;
  category: 'wall' | 'trap';
  col: number;
  row: number;
  rotation: 0 | 1 | 2 | 3; // 0=N, 1=E, 2=S, 3=W (used by Dart Wall)
  solid: boolean;
  cost: number;
  refundRate: 1.0 | 0.75;
  placedAt: number;
}

export interface MonsterWardrobeAccent {
  clothHex: string;
  trimHex: string;
  hasHelmCap: boolean;
  hasShoulderBand: boolean;
  weaponVariant: 0 | 1 | 2;
}

export interface PlacedMonster {
  id: string;
  monsterId: MonsterFamilyId;
  name: string;
  col: number;
  row: number;
  level: number;
  xp: number;
  xpToNext: number;
  stage: number;
  evolutionBranch?: 'A' | 'B';
  isThrall?: boolean;
  thrallProfile?: AdventurerProfile;
  equippedItem?: LootItem | null;
  personalityId: MonsterPersonalityId;
  elementId: MagicElementId | null;
  wardrobe: MonsterWardrobeAccent;
  maxHp: number;
  hp: number;
  dmg: number;
  atkSpd: number;
  range: number;
  might: number;
  cost: number;
  placedAt: number;
  kills?: number;
}

export type PlacementKind = 'monster' | 'wall' | 'trap';

export interface ActivePlacementItem {
  kind: PlacementKind;
  itemId: MonsterFamilyId | WallItemId | TrapItemId;
  name: string;
  cost: number;
  solid: boolean;
  rotatable: boolean;
  rotation: 0 | 1 | 2 | 3;
  auraRadiusTiles: number;
  relocatingEntityId?: string;
}

export interface PlacementValidationResult {
  ok: boolean;
  reason?:
    | 'out_of_bounds'
    | 'protected_tile'
    | 'occupied'
    | 'path_blocked';
  message?: string;
}

const STARTER_CLOTH_SWATCHES = [
  '#4C1D95',
  '#7F1D1D',
  '#1E3A5F',
  '#3F3F46',
  '#5B3A1E',
  '#1F4B3E',
] as const;

const STARTER_TRIM_SWATCHES = [
  '#C89B3C',
  '#94A3B8',
  '#A16207',
  '#64748B',
] as const;

export function tileKey(col: number, row: number): string {
  return `${col},${row}`;
}

export function getGateCoord(): GridCoord {
  return { col: CAVERN_GATE_COL, row: CAVERN_GATE_ROW };
}

export function getCoreCoord(): GridCoord {
  return { col: CAVERN_CORE_COL, row: CAVERN_CORE_ROW };
}

/**
 * Pure 4-directional BFS computing the shortest walkable tile route through the
 * winding 11x13 subterranean cavern from North Entrance Tunnel (3,1) to South Core Grotto (6,12).
 * Returns null if all paths are completely blocked.
 */
export function computeShortestPath(
  blockedKeys: ReadonlySet<string>,
): GridCoord[] | null {
  return findCavernPath(getGateCoord(), getCoreCoord(), blockedKeys);
}

export function buildSolidBlockedSet(
  structures: readonly PlacedStructure[],
  excludeStructureId?: string,
): Set<string> {
  const set = new Set<string>();
  for (const s of structures) {
    if (s.solid && s.id !== excludeStructureId) {
      set.add(tileKey(s.col, s.row));
    }
  }
  return set;
}

/**
 * Strictly validates placing or relocating any Monster, Wall, Trap, or Buff Prop
 * on the organic winding 11x13 subterranean cavern floor.
 */
export function validateTilePlacement(params: {
  col: number;
  row: number;
  kind: PlacementKind;
  solid: boolean;
  structures: readonly PlacedStructure[];
  monsters: readonly PlacedMonster[];
  ignoreEntityId?: string;
}): PlacementValidationResult {
  const { col, row, kind, solid, structures, monsters, ignoreEntityId } = params;

  if (col < 1 || col > CAVERN_COLS || row < 1 || row > CAVERN_ROWS) {
    return { ok: false, reason: 'out_of_bounds', message: 'Outside dungeon cavern!' };
  }

  const cell = getCavernCell(col, row);
  if (cell === 'gate' || cell === 'core') {
    return {
      ok: false,
      reason: 'protected_tile',
      message: 'Entrance Tunnel and Core Sanctuary cannot be built on!',
    };
  }
  if (cell === 'prop') {
    const prop = getCavernPropAt(col, row);
    return {
      ok: false,
      reason: 'protected_tile',
      message: prop ? `${prop.name} occupies this alcove!` : 'Cavern prop occupies this tile!',
    };
  }
  if (cell === 'exp') {
    return {
      ok: false,
      reason: 'protected_tile',
      message: 'Sealed cavern tunnel — unlock Cavern Expansions in Shop!',
    };
  }
  if (!isBuildableCavernTile(col, row)) {
    return {
      ok: false,
      reason: 'protected_tile',
      message: 'Solid basalt rock wall — place on carved cavern floor!',
    };
  }

  const existingStruct = structures.find(
    (s) => s.col === col && s.row === row && s.id !== ignoreEntityId,
  );
  const existingMonster = monsters.find(
    (m) => m.col === col && m.row === row && m.id !== ignoreEntityId,
  );

  if (kind === 'monster') {
    if (existingMonster) {
      return { ok: false, reason: 'occupied', message: 'Another monster has this Guard Post!' };
    }
    if (existingStruct && existingStruct.solid) {
      return { ok: false, reason: 'occupied', message: 'Cannot station a monster inside a wall!' };
    }
    return { ok: true };
  }

  // Placing Wall or Trap
  if (existingStruct) {
    return { ok: false, reason: 'occupied', message: 'Tile already contains a structure!' };
  }
  if (solid && existingMonster) {
    return {
      ok: false,
      reason: 'occupied',
      message: 'Relocate the monster Guard Post before placing a wall here!',
    };
  }

  if (solid) {
    const blocked = buildSolidBlockedSet(structures, ignoreEntityId);
    blocked.add(tileKey(col, row));
    const path = computeShortestPath(blocked);
    if (!path) {
      return {
        ok: false,
        reason: 'path_blocked',
        message: 'A path to the Core must remain open!',
      };
    }
  }

  return { ok: true };
}

export function computeRefundAmount(cost: number, refundRate: 1.0 | 0.75): number {
  return Math.round(cost * refundRate);
}

export function computeTotalMight(monsters: readonly PlacedMonster[]): number {
  let total = 0;
  for (const m of monsters) {
    total += m.might + (m.equippedItem?.mightBonus ?? 0);
  }
  return total;
}

export function createSummonedMonster(
  monsterId: MonsterFamilyId,
  col: number,
  row: number,
  id: string,
  rng = Math.random,
): PlacedMonster {
  const def = getMonsterCatalogItem(monsterId);
  const personality =
    MONSTER_PERSONALITIES[Math.floor(rng() * MONSTER_PERSONALITIES.length)] ??
    MONSTER_PERSONALITIES[0];
  const element = def.magicClass ? rollMagicElement(rng) : null;

  const maxHp = Math.round(def.hp * personality.hpMult);
  const dmg = Math.round(def.dmg * personality.dmgMult);
  const atkSpd = Math.round(def.atkSpd * personality.atkSpdMult * 100) / 100;

  // Personality bonus gently lifts Might cleanly
  const mightBonus =
    personality.id === 'ferocious' || personality.id === 'stalwart' || personality.id === 'reckless'
      ? 5
      : 0;

  const wardrobe: MonsterWardrobeAccent = {
    clothHex:
      STARTER_CLOTH_SWATCHES[Math.floor(rng() * STARTER_CLOTH_SWATCHES.length)],
    trimHex:
      STARTER_TRIM_SWATCHES[Math.floor(rng() * STARTER_TRIM_SWATCHES.length)],
    hasHelmCap: rng() > 0.45,
    hasShoulderBand: rng() > 0.35,
    weaponVariant: (Math.floor(rng() * 3) as 0 | 1 | 2),
  };

  return {
    id,
    monsterId: def.id,
    name: def.name,
    col,
    row,
    level: 1,
    xp: 0,
    xpToNext: 35,
    stage: 1,
    personalityId: getPersonalityById(personality.id).id,
    elementId: element ? element.id : null,
    wardrobe,
    maxHp,
    hp: maxHp,
    dmg,
    atkSpd,
    range: def.range,
    might: def.baseMight + mightBonus,
    cost: def.cost,
    placedAt: Date.now(),
  };
}
