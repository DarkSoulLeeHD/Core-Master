import type { GridCoord, WorldXZ } from './cryptPhysics';

export const CAVERN_COLS = 11;
export const CAVERN_ROWS = 13;
export const CAVERN_TILE_SIZE = 1.2;

export const CAVERN_GATE_COL = 3;
export const CAVERN_GATE_ROW = 1;
export const CAVERN_DM_SPAWN_COL = 6;
export const CAVERN_DM_SPAWN_ROW = 11;
export const CAVERN_CORE_COL = 6;
export const CAVERN_CORE_ROW = 12;

export type CavernCellType = 'rock' | 'floor' | 'gate' | 'core' | 'exp' | 'prop';

export type CavernPropId =
  | 'dummy'
  | 'puddle'
  | 'mushrooms'
  | 'campfire'
  | 'bones'
  | 'crystal';

export interface CavernPropDef {
  id: CavernPropId;
  name: string;
  col: number;
  row: number;
  emote: '⚔️' | '💧' | '✦' | '🔥' | '💎';
  standTiles: readonly GridCoord[];
}

export const CAVERN_PROPS: readonly CavernPropDef[] = [
  {
    id: 'dummy',
    name: 'Training Dummy & Weapon Rack',
    col: 2,
    row: 2,
    emote: '⚔️',
    standTiles: [
      { col: 3, row: 2 },
      { col: 2, row: 3 },
    ],
  },
  {
    id: 'puddle',
    name: 'Bubbling Moss Puddle',
    col: 2,
    row: 6,
    emote: '💧',
    standTiles: [
      { col: 3, row: 6 },
      { col: 3, row: 5 },
    ],
  },
  {
    id: 'mushrooms',
    name: 'Luminous Cavern Mushrooms',
    col: 2,
    row: 7,
    emote: '✦',
    standTiles: [
      { col: 3, row: 7 },
      { col: 3, row: 8 },
    ],
  },
  {
    id: 'campfire',
    name: 'Crackling Campfire & Stew Pot',
    col: 10,
    row: 6,
    emote: '🔥',
    standTiles: [
      { col: 9, row: 6 },
      { col: 9, row: 5 },
    ],
  },
  {
    id: 'bones',
    name: 'Bone Pile & Cracked Chest',
    col: 10,
    row: 7,
    emote: '💎',
    standTiles: [
      { col: 9, row: 7 },
      { col: 9, row: 8 },
    ],
  },
  {
    id: 'crystal',
    name: 'Shimmering Amethyst Crystal Vein',
    col: 9,
    row: 10,
    emote: '💎',
    standTiles: [
      { col: 8, row: 10 },
      { col: 8, row: 9 },
    ],
  },
] as const;

/**
 * Exact 11×13 Organic Winding Subterranean Cavern Blueprint:
 * '#' = Multi-tiered stepped jagged basalt cliffs
 * '.' = Clean buildable cavern floor tile
 * 'G' = North Tunnel Entrance Gate (Col 3, Row 1)
 * 'C' = South Elevated Dungeon Core Sanctuary (Col 6, Row 12)
 * 'E' = Cracked sealed Expansion Rubble Barricades (Col 1 & Col 11, Row 6)
 * 'D','P','M','F','B','X' = 6 Pre-built Interactive Cavern Alcove Props
 */
const RAW_CAVERN_GRID: readonly string[] = [
  '##G########', // Row 1  (Col 3 = Gate)
  '#D...######', // Row 2  (Col 2 = Training Dummy)
  '#.....#####', // Row 3
  '#......####', // Row 4  (Natural rocky choke bend)
  '##.......##', // Row 5
  'EP.......FE', // Row 6  (Wide central cavern + Exp tunnels + Puddle + Campfire)
  '#M.......B#', // Row 7  (Mushrooms + Bone Pile/Chest)
  '##.......##', // Row 8
  '###......##', // Row 9  (Lower winding bend)
  '###.....X##', // Row 10 (Amethyst Crystal Vein)
  '###.....###', // Row 11 (DM Spawn at Col 6)
  '####.C.####', // Row 12 (Core Sanctuary at Col 6)
  '###########', // Row 13 (Low South Rim)
];

const CHAR_TO_CELL: Record<string, CavernCellType> = {
  '#': 'rock',
  '.': 'floor',
  G: 'gate',
  C: 'core',
  E: 'exp',
  D: 'prop',
  P: 'prop',
  M: 'prop',
  F: 'prop',
  B: 'prop',
  X: 'prop',
};

export function cavernTileKey(col: number, row: number): string {
  return `${col},${row}`;
}

export function getCavernCell(col: number, row: number): CavernCellType {
  if (col < 1 || col > CAVERN_COLS || row < 1 || row > CAVERN_ROWS) {
    return 'rock';
  }
  const ch = RAW_CAVERN_GRID[row - 1]?.[col - 1] ?? '#';
  return CHAR_TO_CELL[ch] ?? 'rock';
}

export function getCavernPropAt(col: number, row: number): CavernPropDef | null {
  return CAVERN_PROPS.find((p) => p.col === col && p.row === row) ?? null;
}

export function isBuildableCavernTile(col: number, row: number): boolean {
  return getCavernCell(col, row) === 'floor';
}

export function isWalkableCavernTile(
  col: number,
  row: number,
  blockedKeys?: ReadonlySet<string>,
): boolean {
  const cell = getCavernCell(col, row);
  if (cell !== 'floor' && cell !== 'gate' && cell !== 'core') return false;
  if (blockedKeys && blockedKeys.has(cavernTileKey(col, row))) return false;
  return true;
}

/**
 * Converts 1-indexed cavern tile (Col 1..11, Row 1..13) to world XZ center.
 * Col 6, Row 7 is world origin (0, 0). Row 1 is North (-Z), Row 13 is South (+Z).
 */
export function cavernGridToWorld(col: number, row: number): WorldXZ {
  return {
    x: (col - 6) * CAVERN_TILE_SIZE,
    z: (row - 7) * CAVERN_TILE_SIZE,
  };
}

export function cavernWorldToGrid(x: number, z: number): GridCoord | null {
  const col = Math.round(x / CAVERN_TILE_SIZE) + 6;
  const row = Math.round(z / CAVERN_TILE_SIZE) + 7;
  if (col < 1 || col > CAVERN_COLS || row < 1 || row > CAVERN_ROWS) {
    return null;
  }
  return { col, row };
}

/**
 * All solid cavern boundary tiles (rock cliffs, expansion rubble, and 6 alcove props)
 * that sit directly adjacent to at least one walkable tile — used for crisp, fast
 * DM walk collision and monster collision without testing deep outer rock cells.
 */
export const CAVERN_EDGE_COLLIDER_TILES: readonly GridCoord[] = (() => {
  const tiles: GridCoord[] = [];
  for (let row = 1; row <= CAVERN_ROWS; row++) {
    for (let col = 1; col <= CAVERN_COLS; col++) {
      const cell = getCavernCell(col, row);
      if (cell === 'floor' || cell === 'gate' || cell === 'core') continue;
      // Include if adjacent (including diagonals) to any walkable tile
      let touchesWalkable = false;
      for (let dr = -1; dr <= 1 && !touchesWalkable; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          if (dc === 0 && dr === 0) continue;
          const nc = col + dc;
          const nr = row + dr;
          const nCell = getCavernCell(nc, nr);
          if (nCell === 'floor' || nCell === 'gate' || nCell === 'core') {
            touchesWalkable = true;
            break;
          }
        }
      }
      if (touchesWalkable) {
        tiles.push({ col, row });
      }
    }
  }
  return tiles;
})();

export const CAVERN_FLOOR_TILES: readonly GridCoord[] = (() => {
  const tiles: GridCoord[] = [];
  for (let row = 1; row <= CAVERN_ROWS; row++) {
    for (let col = 1; col <= CAVERN_COLS; col++) {
      if (getCavernCell(col, row) === 'floor') {
        tiles.push({ col, row });
      }
    }
  }
  return tiles;
})();

/**
 * Pure 4-directional BFS across the organic winding 11×13 cavern.
 * Respects rock cliffs, 6 alcove props, sealed expansion tunnels, and player-placed solid walls.
 */
export function findCavernPath(
  start: GridCoord,
  goal: GridCoord,
  blockedKeys: ReadonlySet<string>,
  allowGoalBlocked = false,
): GridCoord[] | null {
  const startKey = cavernTileKey(start.col, start.row);
  const goalKey = cavernTileKey(goal.col, goal.row);

  if (startKey === goalKey) return [start];
  if (!isWalkableCavernTile(start.col, start.row, blockedKeys)) return null;
  if (!allowGoalBlocked && !isWalkableCavernTile(goal.col, goal.row, blockedKeys)) {
    return null;
  }

  const queue: GridCoord[] = [start];
  let head = 0;
  const visited = new Set<string>([startKey]);
  const parent = new Map<string, GridCoord>();

  const dirs: readonly [number, number][] = [
    [0, 1],
    [1, 0],
    [-1, 0],
    [0, -1],
  ];

  while (head < queue.length) {
    const cur = queue[head++];
    if (cur.col === goal.col && cur.row === goal.row) {
      const path: GridCoord[] = [];
      let node: GridCoord | undefined = cur;
      while (node) {
        path.push(node);
        node = parent.get(cavernTileKey(node.col, node.row));
      }
      path.reverse();
      return path;
    }

    for (const [dc, dr] of dirs) {
      const nc = cur.col + dc;
      const nr = cur.row + dr;
      const nk = cavernTileKey(nc, nr);
      if (visited.has(nk)) continue;
      if (
        !isWalkableCavernTile(nc, nr, blockedKeys) &&
        !(allowGoalBlocked && nk === goalKey)
      ) {
        continue;
      }
      visited.add(nk);
      parent.set(nk, cur);
      queue.push({ col: nc, row: nr });
    }
  }

  return null;
}

/**
 * Finds the nearest open walkable floor tile to (col, row) via BFS.
 * Used when a player places a wall directly on a tile where a roaming monster is currently passing!
 */
export function findNearestOpenFloorTile(
  origin: GridCoord,
  blockedKeys: ReadonlySet<string>,
): GridCoord | null {
  const queue: GridCoord[] = [origin];
  let head = 0;
  const visited = new Set<string>([cavernTileKey(origin.col, origin.row)]);
  const dirs: readonly [number, number][] = [
    [0, 1],
    [1, 0],
    [-1, 0],
    [0, -1],
  ];

  while (head < queue.length) {
    const cur = queue[head++];
    if (
      getCavernCell(cur.col, cur.row) === 'floor' &&
      !blockedKeys.has(cavernTileKey(cur.col, cur.row))
    ) {
      return cur;
    }
    for (const [dc, dr] of dirs) {
      const nc = cur.col + dc;
      const nr = cur.row + dr;
      if (nc < 1 || nc > CAVERN_COLS || nr < 1 || nr > CAVERN_ROWS) continue;
      const nk = cavernTileKey(nc, nr);
      if (visited.has(nk)) continue;
      visited.add(nk);
      queue.push({ col: nc, row: nr });
    }
  }
  return null;
}
