import {
  CAVERN_COLS,
  CAVERN_CORE_COL,
  CAVERN_CORE_ROW,
  CAVERN_DM_SPAWN_COL,
  CAVERN_DM_SPAWN_ROW,
  CAVERN_EDGE_COLLIDER_TILES,
  CAVERN_GATE_COL,
  CAVERN_GATE_ROW,
  CAVERN_ROWS,
  CAVERN_TILE_SIZE,
  cavernGridToWorld,
  cavernWorldToGrid,
} from './cavernLayout';

export const GRID_COLS = CAVERN_COLS; // 11
export const GRID_ROWS = CAVERN_ROWS; // 13
export const TILE_SIZE = CAVERN_TILE_SIZE; // 1.2

export const GATE_COL = CAVERN_GATE_COL; // 3
export const GATE_ROW = CAVERN_GATE_ROW; // 1
export const CORE_COL = CAVERN_CORE_COL; // 6
export const CORE_ROW = CAVERN_CORE_ROW; // 12
export const DM_SPAWN_COL = CAVERN_DM_SPAWN_COL; // 6
export const DM_SPAWN_ROW = CAVERN_DM_SPAWN_ROW; // 11

export const DM_MOVE_SPEED_TILES = 3.55;
export const DM_MOVE_SPEED_WORLD = DM_MOVE_SPEED_TILES * TILE_SIZE;
export const DM_COLLISION_RADIUS = 0.34;
export const CORE_PEDESTAL_RADIUS = 0.56;

export const CHAMBER_HALF_EXTENT_X = (GRID_COLS * TILE_SIZE) / 2; // 6.6
export const CHAMBER_HALF_EXTENT_Z = (GRID_ROWS * TILE_SIZE) / 2; // 7.8
export const CHAMBER_HALF_EXTENT = CHAMBER_HALF_EXTENT_X;
export const WALKABLE_HALF_BOUND_X = CHAMBER_HALF_EXTENT_X - DM_COLLISION_RADIUS - 0.08;
export const WALKABLE_HALF_BOUND_Z = CHAMBER_HALF_EXTENT_Z - DM_COLLISION_RADIUS - 0.08;
export const WALKABLE_HALF_BOUND = WALKABLE_HALF_BOUND_X;

export const ARCHITECT_MIN_ZOOM = 0.56;
export const ARCHITECT_MAX_ZOOM = 1.45;
export const ARCHITECT_PAN_LIMIT_X = 5.2;
export const ARCHITECT_PAN_LIMIT_Z = 6.4;
export const ARCHITECT_PAN_LIMIT = ARCHITECT_PAN_LIMIT_Z;
export const WALK_MIN_PITCH_RAD = (22 * Math.PI) / 180;
export const WALK_MAX_PITCH_RAD = (58 * Math.PI) / 180;
export const WALK_BASE_DISTANCE = 8.25; // +35% wider default visibility than Step 4's 6.1
export const WALK_ZOOM_MIN = 0.75; // Close heroic over-the-shoulder
export const WALK_ZOOM_MAX = 2.2; // Wide tactical 3rd-person cavern view
export const WALK_ZOOM_DEFAULT = 1.0;

export interface GridCoord {
  col: number; // 1..11 (West -> East)
  row: number; // 1..13 (North -> South)
}

export interface WorldXZ {
  x: number;
  z: number;
}

/**
 * Converts 1-indexed cavern tile (Col 1..11, Row 1..13) to world XZ center.
 * Col 6, Row 7 is (0, 0). Row 1 is North (-Z), Row 13 is South (+Z).
 */
export function gridToWorld(col: number, row: number): WorldXZ {
  return cavernGridToWorld(col, row);
}

/**
 * Converts world XZ position into 1-indexed tile coordinates if inside the 11x13 cavern,
 * or null if outside bounds.
 */
export function worldToGrid(x: number, z: number): GridCoord | null {
  return cavernWorldToGrid(x, z);
}

export function isGateTile(col: number, row: number): boolean {
  return col === GATE_COL && row === GATE_ROW;
}

export function isCoreTile(col: number, row: number): boolean {
  return col === CORE_COL && row === CORE_ROW;
}

export function isProtectedTile(col: number, row: number): boolean {
  return isGateTile(col, row) || isCoreTile(col, row);
}

function pushOutOfTileAABB(
  x: number,
  z: number,
  tileCol: number,
  tileRow: number,
  halfTile: number,
  radius: number,
): WorldXZ {
  const tileCenter = cavernGridToWorld(tileCol, tileRow);
  const minX = tileCenter.x - halfTile;
  const maxX = tileCenter.x + halfTile;
  const minZ = tileCenter.z - halfTile;
  const maxZ = tileCenter.z + halfTile;

  const closestX = Math.max(minX, Math.min(maxX, x));
  const closestZ = Math.max(minZ, Math.min(maxZ, z));
  const dx = x - closestX;
  const dz = z - closestZ;
  const distSq = dx * dx + dz * dz;

  if (distSq < radius * radius) {
    if (distSq > 1e-8) {
      const dist = Math.sqrt(distSq);
      const push = radius - dist;
      return {
        x: x + (dx / dist) * push,
        z: z + (dz / dist) * push,
      };
    }
    const penLeft = Math.abs(x - minX);
    const penRight = Math.abs(maxX - x);
    const penTop = Math.abs(z - minZ);
    const penBottom = Math.abs(maxZ - z);
    const minPen = Math.min(penLeft, penRight, penTop, penBottom);
    if (minPen === penLeft) return { x: minX - radius, z };
    if (minPen === penRight) return { x: maxX + radius, z };
    if (minPen === penTop) return { x, z: minZ - radius };
    return { x, z: maxZ + radius };
  }
  return { x, z };
}

function pushOutOfCorePedestal(
  x: number,
  z: number,
  prevX: number,
  prevZ: number,
): WorldXZ {
  const coreCenter = cavernGridToWorld(CORE_COL, CORE_ROW);
  const minDist = DM_COLLISION_RADIUS + CORE_PEDESTAL_RADIUS;
  let dx = x - coreCenter.x;
  let dz = z - coreCenter.z;
  let distSq = dx * dx + dz * dz;

  if (distSq < minDist * minDist) {
    if (Math.abs(dx) < 0.001 && prevZ <= coreCenter.z) {
      x = coreCenter.x;
      z = coreCenter.z - minDist;
    } else {
      const dist = Math.sqrt(distSq);
      if (dist > 0.0001) {
        x = coreCenter.x + (dx / dist) * minDist;
        z = coreCenter.z + (dz / dist) * minDist;
      } else {
        x = coreCenter.x;
        z = coreCenter.z - minDist;
      }
    }

    // Clamp cleanly against South rim of Row 12 (Row 13 is solid rock cliff)
    const southMaxZ = coreCenter.z + TILE_SIZE * 0.48 - DM_COLLISION_RADIUS;
    if (z > southMaxZ) {
      z = southMaxZ;
      dx = x - coreCenter.x;
      dz = z - coreCenter.z;
      distSq = dx * dx + dz * dz;
      if (distSq < minDist * minDist - 1e-6) {
        const sideSign =
          Math.abs(dx) > 0.01
            ? Math.sign(dx)
            : Math.abs(prevX - coreCenter.x) > 0.01
              ? Math.sign(prevX - coreCenter.x)
              : 0;
        if (sideSign !== 0 && Math.abs(dz) < minDist) {
          const neededDx = Math.sqrt(Math.max(0, minDist * minDist - dz * dz));
          x = coreCenter.x + sideSign * neededDx;
        } else {
          const neededDz = Math.sqrt(Math.max(0, minDist * minDist - dx * dx));
          z = coreCenter.z - neededDz;
        }
      }
    }
  }
  return { x, z };
}

/**
 * Resolves Dungeon Master movement against the jagged winding 11x13 basalt rock cliffs,
 * the 6 solid interactive alcove props, sealed expansion barricades, and the South Core pedestal.
 */
export function resolveDungeonMasterPosition(
  currentX: number,
  currentZ: number,
  deltaX: number,
  deltaZ: number,
): WorldXZ {
  let x = currentX + deltaX;
  let z = currentZ + deltaZ;

  // Outer safety bounds
  x = Math.max(-WALKABLE_HALF_BOUND_X, Math.min(WALKABLE_HALF_BOUND_X, x));
  z = Math.max(-WALKABLE_HALF_BOUND_Z, Math.min(WALKABLE_HALF_BOUND_Z, z));

  const halfTile = TILE_SIZE * 0.48;
  const r = DM_COLLISION_RADIUS;

  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < CAVERN_EDGE_COLLIDER_TILES.length; i++) {
      const tile = CAVERN_EDGE_COLLIDER_TILES[i];
      const next = pushOutOfTileAABB(x, z, tile.col, tile.row, halfTile, r);
      x = next.x;
      z = next.z;
    }

    const afterCore = pushOutOfCorePedestal(x, z, currentX, currentZ);
    x = afterCore.x;
    z = afterCore.z;
  }

  return { x, z };
}

/**
 * Resolves Dungeon Master movement against cavern rock cliffs, alcove props, Core pedestal,
 * AND every solid player-placed maze wall / Dart Wall / Torch Brazier / Soul Banner tile.
 */
export function resolveDungeonMasterWithObstacles(
  currentX: number,
  currentZ: number,
  deltaX: number,
  deltaZ: number,
  solidTiles: readonly GridCoord[],
): WorldXZ {
  let x = currentX + deltaX;
  let z = currentZ + deltaZ;

  x = Math.max(-WALKABLE_HALF_BOUND_X, Math.min(WALKABLE_HALF_BOUND_X, x));
  z = Math.max(-WALKABLE_HALF_BOUND_Z, Math.min(WALKABLE_HALF_BOUND_Z, z));

  const rockHalf = TILE_SIZE * 0.48;
  const wallHalf = TILE_SIZE * 0.46; // gentle chamfer for buttery corridor sliding
  const r = DM_COLLISION_RADIUS;

  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < solidTiles.length; i++) {
      const next = pushOutOfTileAABB(
        x,
        z,
        solidTiles[i].col,
        solidTiles[i].row,
        wallHalf,
        r,
      );
      x = next.x;
      z = next.z;
    }

    for (let i = 0; i < CAVERN_EDGE_COLLIDER_TILES.length; i++) {
      const tile = CAVERN_EDGE_COLLIDER_TILES[i];
      const next = pushOutOfTileAABB(x, z, tile.col, tile.row, rockHalf, r);
      x = next.x;
      z = next.z;
    }

    const afterCore = pushOutOfCorePedestal(x, z, currentX, currentZ);
    x = afterCore.x;
    z = afterCore.z;
  }

  return { x, z };
}

/**
 * Computes camera-relative world XZ velocity from normalized joystick/keyboard input.
 */
export function computeCameraRelativeVelocity(
  inputX: number,
  inputY: number,
  camYaw: number,
  maxSpeed = DM_MOVE_SPEED_WORLD,
): { vx: number; vz: number; magnitude: number } {
  const rawMag = Math.hypot(inputX, inputY);
  if (rawMag < 0.01) {
    return { vx: 0, vz: 0, magnitude: 0 };
  }
  const clampedMag = Math.min(1, rawMag);
  const nx = (inputX / rawMag) * clampedMag;
  const ny = (inputY / rawMag) * clampedMag;

  const forwardX = -Math.sin(camYaw);
  const forwardZ = -Math.cos(camYaw);
  const rightX = Math.cos(camYaw);
  const rightZ = -Math.sin(camYaw);

  const forwardAmount = -ny;
  const vx = (rightX * nx + forwardX * forwardAmount) * maxSpeed;
  const vz = (rightZ * nx + forwardZ * forwardAmount) * maxSpeed;

  return { vx, vz, magnitude: clampedMag };
}

/**
 * Shortest-arc exponential angle damping for silky character turning & camera rotation.
 */
export function dampAngle(
  current: number,
  target: number,
  lambda: number,
  dt: number,
): number {
  let diff = (target - current) % (Math.PI * 2);
  if (diff > Math.PI) diff -= Math.PI * 2;
  if (diff < -Math.PI) diff += Math.PI * 2;
  const alpha = 1 - Math.exp(-lambda * Math.max(0, dt));
  return current + diff * alpha;
}

export function clampWalkPitch(pitchRad: number): number {
  return Math.max(WALK_MIN_PITCH_RAD, Math.min(WALK_MAX_PITCH_RAD, pitchRad));
}

export function clampWalkZoom(zoom: number): number {
  if (!Number.isFinite(zoom)) return WALK_ZOOM_DEFAULT;
  return Math.round(Math.max(WALK_ZOOM_MIN, Math.min(WALK_ZOOM_MAX, zoom)) * 100) / 100;
}

export function clampArchitectZoom(zoom: number): number {
  if (!Number.isFinite(zoom)) return 1.0;
  return Math.max(ARCHITECT_MIN_ZOOM, Math.min(ARCHITECT_MAX_ZOOM, zoom));
}

export function clampArchitectPan(x: number, z: number): WorldXZ {
  return {
    x: Math.max(-ARCHITECT_PAN_LIMIT_X, Math.min(ARCHITECT_PAN_LIMIT_X, x)),
    z: Math.max(-ARCHITECT_PAN_LIMIT_Z, Math.min(ARCHITECT_PAN_LIMIT_Z, z)),
  };
}

export function easeInOutCubic(t: number): number {
  const x = Math.max(0, Math.min(1, t));
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}
