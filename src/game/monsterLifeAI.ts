import {
  CAVERN_CORE_COL,
  CAVERN_CORE_ROW,
  CAVERN_FLOOR_TILES,
  CAVERN_PROPS,
  CAVERN_TILE_SIZE,
  cavernGridToWorld,
  cavernTileKey,
  cavernWorldToGrid,
  findCavernPath,
  findNearestOpenFloorTile,
  isWalkableCavernTile,
  type CavernPropDef,
  type CavernPropId,
} from './cavernLayout';
import type { GridCoord } from './cryptPhysics';
import type { MonsterFamilyId, MonsterPersonalityId } from './shopCatalog';

export type MonsterLifeState =
  | 'idle'
  | 'walking'
  | 'interacting'
  | 'saluting'
  | 'napping'
  | 'chatting'
  | 'relocating';

export type MonsterEmoteType =
  | null
  | '🔥'
  | '⚔️'
  | '💎'
  | '💧'
  | '✦'
  | '♥'
  | '💤'
  | '💬';

export interface MonsterAmbientAgent {
  id: string;
  monsterId: MonsterFamilyId;
  personalityId: MonsterPersonalityId;
  homeCol: number;
  homeRow: number;
  worldX: number;
  worldZ: number;
  facingYaw: number;
  state: MonsterLifeState;
  stateTimer: number;
  actionTickTimer: number;
  path: GridCoord[];
  pathIndex: number;
  targetPropId: CavernPropId | null;
  emote: MonsterEmoteType;
  emoteTimer: number;
  saluteCooldown: number;
  moveSpeed: number;
  walkCycle: number;
  swingAnim: number; // 0..1 weapon/action lunge progress
  saluteHop: number; // 0..1 joyful DM greeting hop
}

export interface MonsterLifeStepEvents {
  propReactions: Array<{ propId: CavernPropId; monsterId: string }>;
  saluteTriggered: boolean;
}

export function createMonsterAmbientAgent(params: {
  id: string;
  monsterId: MonsterFamilyId;
  personalityId: MonsterPersonalityId;
  homeCol: number;
  homeRow: number;
}): MonsterAmbientAgent {
  const w = cavernGridToWorld(params.homeCol, params.homeRow);
  const speed =
    params.monsterId === 'cave_spiderling'
      ? 2.25
      : params.monsterId === 'goblin'
        ? 2.05
        : params.monsterId === 'cave_slime'
          ? 1.55
          : 1.75;
  return {
    id: params.id,
    monsterId: params.monsterId,
    personalityId: params.personalityId,
    homeCol: params.homeCol,
    homeRow: params.homeRow,
    worldX: w.x,
    worldZ: w.z,
    facingYaw: Math.PI,
    state: 'idle',
    stateTimer: 0.65 + Math.random() * 0.75, // Quickly springs to life!
    actionTickTimer: 0,
    path: [],
    pathIndex: 0,
    targetPropId: null,
    emote: null,
    emoteTimer: 0,
    saluteCooldown: 0,
    moveSpeed: speed,
    walkCycle: Math.random() * 6.28,
    swingAnim: 0,
    saluteHop: 0,
  };
}

function pickPreferredProp(
  agent: MonsterAmbientAgent,
  blockedKeys: ReadonlySet<string>,
  rng: () => number,
): { prop: CavernPropDef; stand: GridCoord; path: GridCoord[] } | null {
  const curTile = cavernWorldToGrid(agent.worldX, agent.worldZ) ?? {
    col: agent.homeCol,
    row: agent.homeRow,
  };

  // Personality & family preference weights
  const scores: Array<{ prop: CavernPropDef; weight: number }> = CAVERN_PROPS.map(
    (prop) => {
      let weight = 1.0;
      if (prop.id === 'dummy') {
        if (
          agent.monsterId === 'goblin' ||
          agent.monsterId === 'skeleton_footman' ||
          agent.monsterId === 'orc_grunt' ||
          agent.personalityId === 'ferocious' ||
          agent.personalityId === 'reckless'
        ) {
          weight += 3.2;
        }
      } else if (prop.id === 'puddle') {
        if (
          agent.monsterId === 'cave_slime' ||
          agent.monsterId === 'cave_spiderling' ||
          agent.monsterId === 'dire_wolf_pup'
        ) {
          weight += 3.5;
        }
      } else if (prop.id === 'campfire') {
        weight += 2.2;
      } else if (prop.id === 'crystal' || prop.id === 'bones') {
        if (
          agent.personalityId === 'greedy' ||
          agent.personalityId === 'cunning' ||
          agent.monsterId === 'skeleton_footman'
        ) {
          weight += 3.0;
        }
      } else if (prop.id === 'mushrooms') {
        if (
          agent.personalityId === 'arcane_minded' ||
          agent.monsterId === 'ember_imp' ||
          agent.monsterId === 'shadow_wraith' ||
          agent.monsterId === 'cave_slime'
        ) {
          weight += 3.0;
        }
      }

      // Gently favor closer props (within ~6.5 tiles of home post)
      const distHome = Math.hypot(prop.col - agent.homeCol, prop.row - agent.homeRow);
      if (distHome <= 5.5) weight *= 1.5;
      else if (distHome > 8.5) weight *= 0.45;

      return { prop, weight };
    },
  );

  // Try up to 4 weighted picks to find a reachable prop
  for (let attempt = 0; attempt < 4; attempt++) {
    const totalW = scores.reduce((acc, s) => acc + s.weight, 0);
    let pick = rng() * totalW;
    let chosen = scores[0].prop;
    for (const s of scores) {
      pick -= s.weight;
      if (pick <= 0) {
        chosen = s.prop;
        break;
      }
    }

    for (const stand of chosen.standTiles) {
      if (!isWalkableCavernTile(stand.col, stand.row, blockedKeys)) continue;
      const path = findCavernPath(curTile, stand, blockedKeys);
      if (path && path.length <= 14) {
        return { prop: chosen, stand, path };
      }
    }
  }
  return null;
}

function pickLocalStrollPath(
  agent: MonsterAmbientAgent,
  blockedKeys: ReadonlySet<string>,
  rng: () => number,
): GridCoord[] | null {
  const curTile = cavernWorldToGrid(agent.worldX, agent.worldZ) ?? {
    col: agent.homeCol,
    row: agent.homeRow,
  };

  // Stalwart / Devoted occasionally patrol near Core Sanctuary
  if (
    (agent.personalityId === 'stalwart' || agent.personalityId === 'devoted') &&
    rng() < 0.35
  ) {
    const coreGuards: GridCoord[] = [
      { col: CAVERN_CORE_COL - 1, row: CAVERN_CORE_ROW },
      { col: CAVERN_CORE_COL + 1, row: CAVERN_CORE_ROW },
      { col: CAVERN_CORE_COL, row: CAVERN_CORE_ROW - 1 },
    ];
    for (const g of coreGuards) {
      if (!isWalkableCavernTile(g.col, g.row, blockedKeys)) continue;
      const p = findCavernPath(curTile, g, blockedKeys);
      if (p && p.length > 1) return p;
    }
  }

  const nearby = CAVERN_FLOOR_TILES.filter(
    (t) =>
      Math.hypot(t.col - agent.homeCol, t.row - agent.homeRow) <= 4.8 &&
      !blockedKeys.has(cavernTileKey(t.col, t.row)) &&
      (t.col !== curTile.col || t.row !== curTile.row),
  );
  if (nearby.length === 0) return null;

  for (let i = 0; i < 4; i++) {
    const dest = nearby[Math.floor(rng() * nearby.length)];
    const p = findCavernPath(curTile, dest, blockedKeys);
    if (p && p.length > 1 && p.length <= 10) {
      return p;
    }
  }
  return null;
}

/**
 * Forces a monster to smoothly step aside if a player places a wall directly on the tile
 * it happens to be strolling through, or sends it briskly trotting to a relocated Guard Post!
 */
export function notifyAgentHomeChanged(
  agent: MonsterAmbientAgent,
  newHomeCol: number,
  newHomeRow: number,
  blockedKeys: ReadonlySet<string>,
): void {
  agent.homeCol = newHomeCol;
  agent.homeRow = newHomeRow;
  agent.targetPropId = null;
  const cur = cavernWorldToGrid(agent.worldX, agent.worldZ) ?? {
    col: newHomeCol,
    row: newHomeRow,
  };
  const path = findCavernPath(cur, { col: newHomeCol, row: newHomeRow }, blockedKeys);
  if (path && path.length > 1) {
    agent.state = 'relocating';
    agent.path = path;
    agent.pathIndex = 1;
    agent.emote = '♥';
    agent.emoteTimer = 1.6;
  } else {
    const w = cavernGridToWorld(newHomeCol, newHomeRow);
    agent.worldX = w.x;
    agent.worldZ = w.z;
    agent.state = 'idle';
    agent.stateTimer = 2.0;
    agent.path = [];
  }
}

export function ensureAgentNotInsideWall(
  agent: MonsterAmbientAgent,
  blockedKeys: ReadonlySet<string>,
): void {
  const cur = cavernWorldToGrid(agent.worldX, agent.worldZ);
  if (cur && !isWalkableCavernTile(cur.col, cur.row, blockedKeys)) {
    const safe = findNearestOpenFloorTile(cur, blockedKeys);
    if (safe) {
      const w = cavernGridToWorld(safe.col, safe.row);
      agent.worldX = w.x;
      agent.worldZ = w.z;
      agent.path = [];
      agent.state = 'idle';
      agent.stateTimer = 0.9;
    }
  }
}

function dampAngleShort(cur: number, target: number, rate: number, dt: number): number {
  let diff = (target - cur) % (Math.PI * 2);
  if (diff > Math.PI) diff -= Math.PI * 2;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return cur + diff * (1 - Math.exp(-rate * dt));
}

/**
 * Steps one living ambient monster agent cleanly for `dt` seconds.
 * 100% pure simulation logic (decoupled from Three.js so unit tests verify wall-awareness & salutes!).
 */
export function stepMonsterAmbientAgent(params: {
  agent: MonsterAmbientAgent;
  allAgents: readonly MonsterAmbientAgent[];
  blockedKeys: ReadonlySet<string>;
  dmWorldX: number;
  dmWorldZ: number;
  isWalkView: boolean;
  dt: number;
  rng?: () => number;
}): MonsterLifeStepEvents {
  const { agent, allAgents, blockedKeys, dmWorldX, dmWorldZ, isWalkView, dt } = params;
  const rng = params.rng ?? Math.random;
  const events: MonsterLifeStepEvents = { propReactions: [], saluteTriggered: false };

  // Timers & animation decay
  if (agent.emoteTimer > 0) {
    agent.emoteTimer = Math.max(0, agent.emoteTimer - dt);
    if (agent.emoteTimer === 0 && agent.state !== 'interacting' && agent.state !== 'napping') {
      agent.emote = null;
    }
  }
  if (agent.saluteCooldown > 0) {
    agent.saluteCooldown = Math.max(0, agent.saluteCooldown - dt);
  }
  if (agent.swingAnim > 0) {
    agent.swingAnim = Math.max(0, agent.swingAnim - dt * 2.4);
  }
  if (agent.saluteHop > 0) {
    agent.saluteHop = Math.max(0, agent.saluteHop - dt * 2.0);
  }

  // 1. DM Proximity Salute (Walk View only, within 2.5 tiles = 3.0 world units)
  if (
    isWalkView &&
    agent.state !== 'relocating' &&
    agent.state !== 'saluting' &&
    agent.saluteCooldown <= 0
  ) {
    const distToDm = Math.hypot(dmWorldX - agent.worldX, dmWorldZ - agent.worldZ);
    if (distToDm <= CAVERN_TILE_SIZE * 2.5) {
      agent.state = 'saluting';
      agent.stateTimer = 2.4;
      agent.saluteCooldown = 8.5;
      agent.emote = '♥';
      agent.emoteTimer = 2.4;
      agent.saluteHop = 1.0;
      agent.path = [];
      agent.targetPropId = null;
      events.saluteTriggered = true;
    }
  }

  // 2. State Machine Execution
  if (agent.state === 'saluting') {
    const targetYaw = Math.atan2(dmWorldX - agent.worldX, dmWorldZ - agent.worldZ);
    agent.facingYaw = dampAngleShort(agent.facingYaw, targetYaw, 10, dt);
    agent.stateTimer -= dt;
    if (agent.stateTimer <= 0) {
      agent.state = 'idle';
      agent.stateTimer = 2.0 + rng() * 1.5;
      agent.emote = null;
    }
    return events;
  }

  if (agent.state === 'walking' || agent.state === 'relocating') {
    if (agent.pathIndex >= agent.path.length) {
      // Reached destination!
      if (agent.state === 'walking' && agent.targetPropId) {
        const prop = CAVERN_PROPS.find((p) => p.id === agent.targetPropId);
        agent.state = 'interacting';
        agent.stateTimer = 5.2 + rng() * 3.6;
        agent.actionTickTimer = 0.25;
        agent.emote = prop ? prop.emote : '✦';
        agent.emoteTimer = agent.stateTimer;
      } else {
        agent.state = 'idle';
        agent.stateTimer = 2.4 + rng() * 2.6;
        agent.path = [];
      }
      return events;
    }

    const nextTile = agent.path[agent.pathIndex];
    // Re-check path safety dynamically in case player just placed a wall ahead!
    if (!isWalkableCavernTile(nextTile.col, nextTile.row, blockedKeys)) {
      agent.path = [];
      agent.targetPropId = null;
      agent.state = 'idle';
      agent.stateTimer = 0.7;
      return events;
    }

    const targetW = cavernGridToWorld(nextTile.col, nextTile.row);
    const dx = targetW.x - agent.worldX;
    const dz = targetW.z - agent.worldZ;
    const dist = Math.hypot(dx, dz);
    const speed = agent.state === 'relocating' ? agent.moveSpeed * 1.45 : agent.moveSpeed;
    const stepDist = speed * dt;

    if (dist <= stepDist + 0.03) {
      agent.worldX = targetW.x;
      agent.worldZ = targetW.z;
      agent.pathIndex++;
    } else {
      agent.worldX += (dx / dist) * stepDist;
      agent.worldZ += (dz / dist) * stepDist;
      const moveYaw = Math.atan2(dx, dz);
      agent.facingYaw = dampAngleShort(agent.facingYaw, moveYaw, 11, dt);
    }
    agent.walkCycle += stepDist * 4.4;
    return events;
  }

  if (agent.state === 'interacting') {
    const prop = CAVERN_PROPS.find((p) => p.id === agent.targetPropId);
    if (prop) {
      const pw = cavernGridToWorld(prop.col, prop.row);
      const facePropYaw = Math.atan2(pw.x - agent.worldX, pw.z - agent.worldZ);
      agent.facingYaw = dampAngleShort(agent.facingYaw, facePropYaw, 9, dt);

      agent.actionTickTimer -= dt;
      if (agent.actionTickTimer <= 0) {
        agent.actionTickTimer = prop.id === 'dummy' ? 1.8 : 2.2;
        agent.swingAnim = 1.0;
        events.propReactions.push({ propId: prop.id, monsterId: agent.id });
      }
    }
    agent.stateTimer -= dt;
    if (agent.stateTimer <= 0) {
      agent.targetPropId = null;
      agent.emote = null;
      agent.state = 'idle';
      agent.stateTimer = 2.2 + rng() * 2.2;
    }
    return events;
  }

  if (agent.state === 'napping' || agent.state === 'chatting') {
    agent.stateTimer -= dt;
    if (agent.stateTimer <= 0) {
      agent.emote = null;
      agent.state = 'idle';
      agent.stateTimer = 2.2 + rng() * 2.0;
    }
    return events;
  }

  // IDLE STATE: Wait out pause timer, then pick next living behavior!
  agent.stateTimer -= dt;
  if (agent.stateTimer > 0) return events;

  // Check if another idle friendly monster is right nearby -> quick friendly chat!
  for (const other of allAgents) {
    if (other.id === agent.id) continue;
    if (other.state === 'idle' && Math.hypot(other.worldX - agent.worldX, other.worldZ - agent.worldZ) < 2.2) {
      if (rng() < 0.35) {
        agent.state = 'chatting';
        agent.stateTimer = 2.8;
        agent.emote = '💬';
        agent.emoteTimer = 2.8;
        agent.facingYaw = Math.atan2(other.worldX - agent.worldX, other.worldZ - agent.worldZ);
        return events;
      }
    }
  }

  const roll = rng();
  if (roll < 0.56) {
    // Head to a preferred Interactive Cavern Prop!
    const propPick = pickPreferredProp(agent, blockedKeys, rng);
    if (propPick) {
      agent.targetPropId = propPick.prop.id;
      agent.path = propPick.path;
      agent.pathIndex = propPick.path.length > 1 ? 1 : 0;
      agent.state = 'walking';
      return events;
    }
  } else if (roll < 0.88) {
    // Stroll naturally to another open cavern tile near Home Guard Post
    const stroll = pickLocalStrollPath(agent, blockedKeys, rng);
    if (stroll) {
      agent.targetPropId = null;
      agent.path = stroll;
      agent.pathIndex = 1;
      agent.state = 'walking';
      return events;
    }
  } else {
    // Occasional cozy 5s power nap on the cavern stone!
    agent.state = 'napping';
    agent.stateTimer = 4.8;
    agent.emote = '💤';
    agent.emoteTimer = 4.8;
    return events;
  }

  agent.stateTimer = 2.0 + rng() * 2.0;
  return events;
}
