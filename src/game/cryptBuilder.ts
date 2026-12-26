import * as THREE from 'three';
import {
  CAVERN_COLS,
  CAVERN_CORE_COL,
  CAVERN_CORE_ROW,
  CAVERN_DM_SPAWN_COL,
  CAVERN_DM_SPAWN_ROW,
  CAVERN_FLOOR_TILES,
  CAVERN_GATE_COL,
  CAVERN_GATE_ROW,
  CAVERN_PROPS,
  CAVERN_ROWS,
  getCavernCell,
  type CavernPropId,
} from './cavernLayout';
import {
  CORE_COL,
  CORE_ROW,
  DM_SPAWN_COL,
  DM_SPAWN_ROW,
  GATE_COL,
  GATE_ROW,
  TILE_SIZE,
  gridToWorld,
  isCoreTile,
  isGateTile,
} from './cryptPhysics';
import { getThemeDef, type DungeonThemeId } from './shopCatalog';

export interface TorchBrazierHandle {
  outerFlame: THREE.Mesh;
  innerFlame: THREE.Mesh;
  tipFlame: THREE.Mesh;
  origin: THREE.Vector3;
  phase: number;
}

export interface CryptEmberParticle {
  originX: number;
  originY: number;
  originZ: number;
  vy: number;
  driftPhase: number;
  driftRadius: number;
  life: number;
  maxLife: number;
  baseScale: number;
  isCoreSpark: boolean;
}

export interface BurstParticle {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  scale: number;
  isViolet: boolean;
}

export interface PlayableDungeonMasterRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  leftLegGroup: THREE.Group;
  rightLegGroup: THREE.Group;
  leftArmGroup: THREE.Group;
  rightArmGroup: THREE.Group;
  capeMesh: THREE.Mesh;
  staffCrystal: THREE.Mesh;
  overlordCrownGroup: THREE.Group;
  contactShadow: THREE.Mesh;
}

export interface WallSideHandle {
  group: THREE.Group;
  baseY: number;
  normalX: number;
  normalZ: number;
}

export interface GuardPostIndicatorHandle {
  group: THREE.Group;
  update: (params: {
    visible: boolean;
    homeCol: number;
    homeRow: number;
    monsterX: number;
    monsterZ: number;
    elapsed: number;
  }) => void;
}

export interface CryptSceneHandles {
  root: THREE.Group;
  dmRig: PlayableDungeonMasterRig;
  coreGroup: THREE.Group;
  coreOuterMesh: THREE.Mesh;
  coreInnerMesh: THREE.Mesh;
  coreRingGroup: THREE.Group;
  coreFloorRuneMat: THREE.MeshBasicMaterial;
  coreLight: THREE.PointLight;
  gateKeystoneMat: THREE.MeshStandardMaterial;
  gateBarsGroup: THREE.Group;
  gateLight: THREE.PointLight;
  torches: TorchBrazierHandle[];
  torchLights: Array<{ light: THREE.PointLight; baseIntensity: number; phase: number }>;
  wallSides: WallSideHandle[];
  architectGridGroup: THREE.Group;
  architectGridMaterials: THREE.LineBasicMaterial[];
  tileHighlightGroup: THREE.Group;
  tileHighlightMat: THREE.MeshBasicMaterial;
  tileHighlightLineMat: THREE.LineBasicMaterial;
  guardPostIndicator: GuardPostIndicatorHandle;
  pulseRingMesh: THREE.Mesh;
  pulseRingMat: THREE.MeshBasicMaterial;
  emberMesh: THREE.InstancedMesh;
  embers: CryptEmberParticle[];
  burstMesh: THREE.InstancedMesh;
  burstParticles: BurstParticle[];
  interactables: THREE.Object3D[];
  triggerPropReaction: (propId: CavernPropId) => void;
  animateCavernProps: (dt: number, elapsed: number, isBattery: boolean) => void;
  applyTheme: (themeId: DungeonThemeId) => void;
  disposables: Array<{ dispose: () => void }>;
}

function hash2D(c: number, r: number): number {
  const n = Math.sin(c * 127.1 + r * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

function createCryptStoneTextures(maxAnisotropy: number): {
  bumpMap: THREE.CanvasTexture;
  tileLight: THREE.CanvasTexture;
  tileDark: THREE.CanvasTexture;
  rockCliff: THREE.CanvasTexture;
} {
  const size = 256;

  // Chiseled cavern stone bump map
  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d')!;
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  for (let i = 0; i < 900; i++) {
    const x = (i * 71) % size;
    const y = (i * 139) % size;
    const shade = 104 + ((i * 23) % 52);
    bCtx.fillStyle = `rgb(${shade},${shade},${shade})`;
    bCtx.fillRect(x, y, 2 + (i % 5), 2 + ((i * 3) % 4));
  }
  bCtx.strokeStyle = '#303030';
  bCtx.lineWidth = 10;
  bCtx.strokeRect(8, 8, size - 16, size - 16);
  bCtx.strokeStyle = '#c8c8c8';
  bCtx.lineWidth = 3;
  bCtx.strokeRect(16, 16, size - 32, size - 32);

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.anisotropy = maxAnisotropy;

  const makeTile = (baseHex: string, bevelHex: string) => {
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, size, size);

    for (let i = 0; i < 240; i++) {
      const x = (i * 89 + 11) % size;
      const y = (i * 59 + 19) % size;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.045)' : 'rgba(0,0,0,0.11)';
      ctx.fillRect(x, y, 4 + (i % 8), 4 + (i % 6));
    }

    // Subtle organic hairline stone cracks
    ctx.strokeStyle = 'rgba(10, 11, 18, 0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(42, 34);
    ctx.lineTo(84, 58);
    ctx.lineTo(106, 48);
    ctx.stroke();

    // Recessed dark seam
    ctx.strokeStyle = '#0D0F17';
    ctx.lineWidth = 14;
    ctx.strokeRect(0, 0, size, size);

    // Subtle beveled highlight rim
    ctx.strokeStyle = bevelHex;
    ctx.lineWidth = 3;
    ctx.strokeRect(13, 13, size - 26, size - 26);

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = maxAnisotropy;
    return tex;
  };

  // Stratified jagged basalt rock cliff texture
  const rCanvas = document.createElement('canvas');
  rCanvas.width = size;
  rCanvas.height = size;
  const rCtx = rCanvas.getContext('2d')!;
  rCtx.fillStyle = '#181B27';
  rCtx.fillRect(0, 0, size, size);
  for (let band = 0; band < 8; band++) {
    const y = band * 32;
    rCtx.fillStyle = band % 2 === 0 ? '#1E2232' : '#141723';
    rCtx.fillRect(0, y, size, 30);
    rCtx.fillStyle = 'rgba(110, 122, 166, 0.14)';
    rCtx.fillRect(0, y + 1, size, 3);
    rCtx.fillStyle = 'rgba(6, 7, 12, 0.45)';
    rCtx.fillRect(0, y + 28, size, 4);
  }
  for (let i = 0; i < 320; i++) {
    const x = (i * 53) % size;
    const y = (i * 97) % size;
    rCtx.fillStyle = i % 3 === 0 ? 'rgba(160,175,220,0.06)' : 'rgba(0,0,0,0.16)';
    rCtx.fillRect(x, y, 6 + (i % 14), 4 + (i % 8));
  }
  const rockCliff = new THREE.CanvasTexture(rCanvas);
  rockCliff.colorSpace = THREE.SRGBColorSpace;
  rockCliff.wrapS = THREE.RepeatWrapping;
  rockCliff.wrapT = THREE.RepeatWrapping;
  rockCliff.anisotropy = maxAnisotropy;

  return {
    bumpMap,
    tileLight: makeTile('#2B3043', 'rgba(138, 152, 194, 0.25)'),
    tileDark: makeTile('#212535', 'rgba(102, 114, 154, 0.22)'),
    rockCliff,
  };
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(
    size / 2,
    size / 2,
    size * 0.08,
    size / 2,
    size / 2,
    size * 0.48,
  );
  grad.addColorStop(0, 'rgba(6, 7, 12, 0.78)');
  grad.addColorStop(0.55, 'rgba(6, 7, 12, 0.4)');
  grad.addColorStop(1, 'rgba(6, 7, 12, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createCoreRuneFloorTexture(): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const cx = size / 2;
  const cy = size / 2;

  ctx.clearRect(0, 0, size, size);

  const grad = ctx.createRadialGradient(cx, cy, 24, cx, cy, 118);
  grad.addColorStop(0, 'rgba(232, 121, 249, 0.38)');
  grad.addColorStop(0.65, 'rgba(139, 92, 246, 0.26)');
  grad.addColorStop(1, 'rgba(139, 92, 246, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  ctx.strokeStyle = 'rgba(139, 92, 246, 0.94)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(cx, cy, 102, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(232, 121, 249, 0.88)';
  ctx.lineWidth = 3;
  ctx.setLineDash([12, 10]);
  ctx.beginPath();
  ctx.arc(cx, cy, 82, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.fillStyle = '#FBBF24';
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    const px = cx + Math.cos(a) * 102;
    const py = cy + Math.sin(a) * 102;
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(Math.PI / 4);
    ctx.fillRect(-5, -5, 10, 10);
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function buildPlayableCrypt(
  scene: THREE.Scene,
  maxAnisotropy: number,
  enableShadows: boolean,
): CryptSceneHandles {
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  const root = new THREE.Group();
  scene.add(root);

  const interactables: THREE.Object3D[] = [];

  // 1. Subterranean Cavern Sky Dome
  const skyGeo = track(new THREE.SphereGeometry(48, 24, 16));
  const skyMat = track(
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        uTop: { value: new THREE.Color('#090A10') },
        uMid: { value: new THREE.Color('#161326') },
        uBot: { value: new THREE.Color('#06070B') },
      },
      vertexShader: `
        varying vec3 vDir;
        void main() {
          vDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 uTop;
        uniform vec3 uMid;
        uniform vec3 uBot;
        varying vec3 vDir;
        void main() {
          float y = vDir.y;
          float band = exp(-pow((y - 0.02) * 3.0, 2.0));
          vec3 col = mix(uBot, uTop, smoothstep(-0.35, 0.55, y));
          col = mix(col, uMid, band * 0.85);
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    }),
  );
  scene.add(new THREE.Mesh(skyGeo, skyMat));

  // Shared textures & calibrated PBR materials
  const textures = createCryptStoneTextures(maxAnisotropy);
  track(textures.bumpMap);
  track(textures.tileLight);
  track(textures.tileDark);
  track(textures.rockCliff);

  const contactTex = track(createContactShadowTexture());
  const contactShadowMat = track(
    new THREE.MeshBasicMaterial({
      map: contactTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.62,
    }),
  );
  const shadowDiscGeo = track(new THREE.CircleGeometry(1, 20));

  const matTileLight = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.tileLight,
      bumpMap: textures.bumpMap,
      bumpScale: 0.022,
      roughness: 0.74,
      metalness: 0.14,
    }),
  );
  const matTileDark = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.tileDark,
      bumpMap: textures.bumpMap,
      bumpScale: 0.022,
      roughness: 0.8,
      metalness: 0.11,
    }),
  );
  const matBasaltCliff = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.rockCliff,
      bumpMap: textures.bumpMap,
      bumpScale: 0.032,
      roughness: 0.86,
      metalness: 0.12,
    }),
  );
  const matObsidianDeep = track(
    new THREE.MeshStandardMaterial({
      color: 0x161925,
      roughness: 0.85,
      metalness: 0.14,
    }),
  );
  const matSkirtVoid = track(
    new THREE.MeshStandardMaterial({
      color: 0x0a0b11,
      roughness: 0.94,
      metalness: 0.05,
    }),
  );
  const matForgedIron = track(
    new THREE.MeshStandardMaterial({
      color: 0x475569,
      roughness: 0.34,
      metalness: 0.82,
    }),
  );
  const matTimber = track(
    new THREE.MeshStandardMaterial({
      color: 0x5c3d24,
      roughness: 0.86,
      metalness: 0.06,
    }),
  );
  const matOrnateGold = track(
    new THREE.MeshStandardMaterial({
      color: 0xc89b3c,
      emissive: 0x3a2606,
      emissiveIntensity: 0.28,
      roughness: 0.26,
      metalness: 0.88,
    }),
  );
  const matBrightGold = track(
    new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      emissive: 0x5c3b06,
      emissiveIntensity: 0.38,
      roughness: 0.22,
      metalness: 0.9,
    }),
  );
  const matCliffCrystalViolet = track(
    new THREE.MeshStandardMaterial({
      color: 0xa855f7,
      emissive: 0x8b5cf6,
      emissiveIntensity: 1.25,
      roughness: 0.18,
      flatShading: true,
    }),
  );
  const matCliffCrystalCyan = track(
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0ea5e9,
      emissiveIntensity: 1.15,
      roughness: 0.2,
      flatShading: true,
    }),
  );
  const matExpCrack = track(
    new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      emissive: 0xd97706,
      emissiveIntensity: 1.05,
      roughness: 0.3,
    }),
  );

  // =========================================================================
  // 2. ORGANIC WINDING 11x13 CAVERN FLOOR & SUBTERRANEAN ROCK BEDROCK
  // =========================================================================
  const floorGroup = new THREE.Group();
  root.add(floorGroup);

  const tileBaseGeo = track(new THREE.BoxGeometry(TILE_SIZE - 0.03, 0.24, TILE_SIZE - 0.03));
  const tileBevelGeo = track(new THREE.BoxGeometry(TILE_SIZE - 0.11, 0.04, TILE_SIZE - 0.11));
  const pebbleGeo = track(new THREE.BoxGeometry(0.14, 0.08, 0.12));

  // Recessed abyssal bedrock beneath the cavern silhouette (no protruding grey rectangle!)
  const bedrockW = (CAVERN_COLS - 1.4) * TILE_SIZE;
  const bedrockD = (CAVERN_ROWS - 1.4) * TILE_SIZE;
  const bedrock = new THREE.Mesh(
    track(new THREE.BoxGeometry(bedrockW, 0.82, bedrockD)),
    matSkirtVoid,
  );
  bedrock.position.set(0, -0.64, 0);
  floorGroup.add(bedrock);

  const underSkirt = new THREE.Mesh(
    track(new THREE.CylinderGeometry(7.2, 4.4, 3.0, 6)),
    matSkirtVoid,
  );
  underSkirt.position.set(0, -2.55, 0);
  floorGroup.add(underSkirt);

  // Build carved floor tiles for every non-rock cell (floor, gate, core, prop)
  for (let row = 1; row <= CAVERN_ROWS; row++) {
    for (let col = 1; col <= CAVERN_COLS; col++) {
      const cell = getCavernCell(col, row);
      if (cell === 'rock' || cell === 'exp') continue;

      const { x, z } = gridToWorld(col, row);
      const isAlt = (col + row) % 2 === 0;
      const mat = isAlt ? matTileLight : matTileDark;

      const tile = new THREE.Mesh(tileBaseGeo, mat);
      tile.position.set(x, -0.12, z);
      tile.receiveShadow = enableShadows;
      tile.userData = {
        kind: isGateTile(col, row)
          ? 'gate'
          : isCoreTile(col, row)
            ? 'core'
            : cell === 'prop'
              ? 'prop'
              : 'tile',
        col,
        row,
      };
      floorGroup.add(tile);
      if (cell !== 'prop') {
        interactables.push(tile);
      }

      const bevel = new THREE.Mesh(tileBevelGeo, mat);
      bevel.position.set(x, 0.015, z);
      bevel.receiveShadow = enableShadows;
      floorGroup.add(bevel);

      // Scatter small rocky edge pebbles near cliff walls for cavern texture
      if (cell === 'floor') {
        const touchesRock =
          getCavernCell(col - 1, row) === 'rock' ||
          getCavernCell(col + 1, row) === 'rock' ||
          getCavernCell(col, row - 1) === 'rock';
        if (touchesRock && hash2D(col, row) > 0.52) {
          const px = x + (hash2D(col + 3, row) - 0.5) * 0.72;
          const pz = z + (hash2D(col, row + 7) - 0.5) * 0.72;
          const peb = new THREE.Mesh(pebbleGeo, matObsidianDeep);
          peb.position.set(px, 0.04, pz);
          peb.rotation.y = hash2D(col * 2, row * 2) * Math.PI;
          peb.scale.setScalar(0.65 + hash2D(col, row * 3) * 0.7);
          floorGroup.add(peb);
        }
      }
    }
  }

  // =========================================================================
  // 3. MULTI-TIERED STEPPED JAGGED BASALT CLIFFS, STALACTITES & [EXP] TUNNELS
  // =========================================================================
  const wallSides: WallSideHandle[] = [];
  const createWallSide = (
    name: string,
    normalX: number,
    normalZ: number,
  ): THREE.Group => {
    const g = new THREE.Group();
    g.name = name;
    root.add(g);
    wallSides.push({ group: g, baseY: 0, normalX, normalZ });
    return g;
  };

  const northCliffs = createWallSide('northCliffs', 0, -1);
  const southCliffs = createWallSide('southCliffs', 0, 1);
  const westCliffs = createWallSide('westCliffs', -1, 0);
  const eastCliffs = createWallSide('eastCliffs', 1, 0);
  const staticCliffs = new THREE.Group();
  root.add(staticCliffs);

  const unitBoxGeo = track(new THREE.BoxGeometry(1, 1, 1));
  const crystalSliverGeo = track(new THREE.OctahedronGeometry(0.15, 0));
  crystalSliverGeo.scale(0.65, 2.2, 0.65);

  const isAdjacentToOpen = (col: number, row: number): boolean => {
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        const c = getCavernCell(col + dc, row + dr);
        if (c === 'floor' || c === 'gate' || c === 'core' || c === 'prop') return true;
      }
    }
    return false;
  };

  for (let row = 1; row <= CAVERN_ROWS; row++) {
    for (let col = 1; col <= CAVERN_COLS; col++) {
      const cell = getCavernCell(col, row);
      if (cell !== 'rock' && cell !== 'exp') continue;

      const { x, z } = gridToWorld(col, row);
      const r1 = hash2D(col, row);
      const r2 = hash2D(col + 19, row + 7);
      const edgeTouch = isAdjacentToOpen(col, row);

      // Assign rock cells to directional cliff groups so foreground rocks smoothly tuck down
      let parentGroup: THREE.Group = staticCliffs;
      if (row >= 12) {
        parentGroup = southCliffs;
      } else if (row <= 2) {
        parentGroup = northCliffs;
      } else if (col <= 2) {
        parentGroup = westCliffs;
      } else if (col >= 10) {
        parentGroup = eastCliffs;
      }

      if (cell === 'exp') {
        // Cracked sealed expansion boulder barricade at (1,6) and (11,6)
        const expGroup = new THREE.Group();
        expGroup.position.set(x, 0, z);
        parentGroup.add(expGroup);

        // Dark tunnel frame behind boulders
        const frame = new THREE.Mesh(unitBoxGeo, matObsidianDeep);
        frame.scale.set(TILE_SIZE * 0.96, 2.15, TILE_SIZE * 1.1);
        frame.position.y = 1.07;
        expGroup.add(frame);

        // Stacked jagged boulders + glowing golden expansion crack seams
        const boulders: Array<[number, number, number, number, number, number]> = [
          [0, 0.44, 0, 0.98, 0.86, 0.94],
          [col === 1 ? 0.16 : -0.16, 1.12, -0.14, 0.72, 0.68, 0.7],
          [col === 1 ? 0.12 : -0.12, 1.18, 0.22, 0.68, 0.58, 0.62],
        ];
        for (const [bx, by, bz, sx, sy, sz] of boulders) {
          const b = new THREE.Mesh(unitBoxGeo, matBasaltCliff);
          b.position.set(bx, by, bz);
          b.scale.set(sx, sy, sz);
          b.rotation.set((r1 - 0.5) * 0.15, (r2 - 0.5) * 0.3, 0);
          b.castShadow = enableShadows;
          expGroup.add(b);
        }

        // Glowing golden expansion crack veins facing inward + top rim glow
        const inwardX = col === 1 ? 0.54 : -0.54;
        const crack1 = new THREE.Mesh(unitBoxGeo, matExpCrack);
        crack1.scale.set(0.11, 0.92, 0.14);
        crack1.position.set(inwardX, 0.95, 0);
        crack1.rotation.x = 0.35;
        expGroup.add(crack1);

        const crack2 = new THREE.Mesh(unitBoxGeo, matExpCrack);
        crack2.scale.set(0.1, 0.62, 0.11);
        crack2.position.set(inwardX, 0.7, 0.22);
        crack2.rotation.x = -0.52;
        expGroup.add(crack2);

        const crackTop = new THREE.Mesh(unitBoxGeo, matExpCrack);
        crackTop.scale.set(0.55, 0.1, 0.14);
        crackTop.position.set(0, 1.54, 0.04);
        crackTop.rotation.y = 0.4;
        expGroup.add(crackTop);
        continue;
      }

      // Stepped jagged basalt cliff column — gracefully terraced around South Core Grotto & SE Amethyst Crystal Vein (9,10)
      const isSouthRim = row >= 12;
      const isCrystalAlcoveTerrace =
        (col >= 10 && row >= 8) || (col === 9 && row >= 11);
      const baseHeight = isSouthRim
        ? 0.62 + r1 * 0.34
        : isCrystalAlcoveTerrace
          ? 0.85 + r1 * 0.45
          : edgeTouch
            ? 1.52 + r1 * 1.12
            : 2.22 + r1 * 1.15;

      // Primary rock tier (extends slightly below floor to seal void cleanly)
      const block = new THREE.Mesh(unitBoxGeo, matBasaltCliff);
      block.scale.set(
        TILE_SIZE * (0.98 + r2 * 0.08),
        baseHeight + 0.55,
        TILE_SIZE * (0.98 + r1 * 0.08),
      );
      block.position.set(x, (baseHeight - 0.55) / 2, z);
      block.castShadow = enableShadows && edgeTouch && !isSouthRim;
      block.receiveShadow = enableShadows;
      parentGroup.add(block);

      // Secondary stepped rocky terrace cap (sculpted craggy relief instead of flat boxes)
      if (!isSouthRim && !isCrystalAlcoveTerrace && r1 > 0.22) {
        const capH = 0.42 + r2 * 0.68;
        const cap = new THREE.Mesh(unitBoxGeo, matObsidianDeep);
        cap.scale.set(
          TILE_SIZE * (0.58 + r1 * 0.28),
          capH,
          TILE_SIZE * (0.58 + r2 * 0.28),
        );
        cap.position.set(
          x + (r1 - 0.5) * 0.24,
          baseHeight + capH / 2 - 0.06,
          z + (r2 - 0.5) * 0.24,
        );
        cap.castShadow = enableShadows && edgeTouch;
        parentGroup.add(cap);
      }

      // Embedded glowing violet/cyan crystal slivers jutting visibly from interior cliff walls
      if (edgeTouch && !isSouthRim && r2 > 0.52) {
        const useCyan = r1 > 0.58;
        const crystal = new THREE.Mesh(
          crystalSliverGeo,
          useCyan ? matCliffCrystalCyan : matCliffCrystalViolet,
        );
        crystal.scale.setScalar(1.25 + r1 * 0.45);
        crystal.position.set(
          x + (col < 6 ? 0.48 : -0.48),
          Math.min(baseHeight - 0.12, 1.05 + r1 * 0.72),
          z + (row < 7 ? 0.42 : -0.42),
        );
        crystal.rotation.set(0.32, r1 * Math.PI, col < 6 ? -0.48 : 0.48);
        parentGroup.add(crystal);
      }

      // Overhanging blocky stalactite silhouettes along North & upper cliff rims
      if (edgeTouch && row <= 5 && r1 > 0.44) {
        const ledge = new THREE.Mesh(unitBoxGeo, matObsidianDeep);
        ledge.scale.set(0.62, 0.34, 0.86);
        ledge.position.set(x, baseHeight - 0.14, z + 0.48);
        parentGroup.add(ledge);

        const stal = new THREE.Mesh(unitBoxGeo, matBasaltCliff);
        stal.scale.set(0.24, 0.66 + r2 * 0.42, 0.24);
        stal.position.set(x + (r2 - 0.5) * 0.18, baseHeight - 0.56, z + 0.68);
        parentGroup.add(stal);

        const stalTip = new THREE.Mesh(unitBoxGeo, matObsidianDeep);
        stalTip.scale.set(0.12, 0.36, 0.12);
        stalTip.position.set(x + (r2 - 0.5) * 0.18, baseHeight - 0.96, z + 0.68);
        parentGroup.add(stalTip);
      }
    }
  }

  // =========================================================================
  // 4. NORTH CAVE TUNNEL ENTRANCE GATE (Col 3, Row 1)
  // =========================================================================
  const gateGroup = new THREE.Group();
  const gatePos = gridToWorld(GATE_COL, GATE_ROW);
  gateGroup.position.set(gatePos.x, 0, gatePos.z - TILE_SIZE * 0.32);
  northCliffs.add(gateGroup);

  // Timber & stone cave tunnel frame
  const timberPostGeo = track(new THREE.BoxGeometry(0.28, 2.32, 0.32));
  for (const sx of [-1, 1]) {
    const post = new THREE.Mesh(timberPostGeo, matTimber);
    post.position.set(sx * 0.64, 1.16, 0.16);
    post.castShadow = enableShadows;
    gateGroup.add(post);
  }
  const timberBeam = new THREE.Mesh(
    track(new THREE.BoxGeometry(1.78, 0.34, 0.44)),
    matTimber,
  );
  timberBeam.position.set(0, 2.26, 0.16);
  timberBeam.castShadow = enableShadows;
  gateGroup.add(timberBeam);

  // Jagged rock arch overhang above cave entrance
  const archRock = new THREE.Mesh(
    track(new THREE.BoxGeometry(2.1, 0.65, 0.92)),
    matBasaltCliff,
  );
  archRock.position.set(0, 2.72, -0.04);
  gateGroup.add(archRock);

  // Deep shadowy tunnel behind portcullis
  const matVoidTunnel = track(new THREE.MeshBasicMaterial({ color: 0x040509 }));
  const tunnel = new THREE.Mesh(
    track(new THREE.BoxGeometry(1.16, 2.1, 0.95)),
    matVoidTunnel,
  );
  tunnel.position.set(0, 1.05, -0.42);
  gateGroup.add(tunnel);

  // Chunky dark-iron portcullis bars (physically slides upward 420ms on START RAID!)
  const gateBarsGroup = new THREE.Group();
  gateGroup.add(gateBarsGroup);
  const vBarGeo = track(new THREE.BoxGeometry(0.08, 2.08, 0.08));
  for (let i = -2; i <= 2; i++) {
    const bar = new THREE.Mesh(vBarGeo, matForgedIron);
    bar.position.set(i * 0.22, 1.04, 0.08);
    gateBarsGroup.add(bar);
  }
  const hBarGeo = track(new THREE.BoxGeometry(1.14, 0.08, 0.09));
  for (const hy of [0.56, 1.24, 1.88]) {
    const hBar = new THREE.Mesh(hBarGeo, matForgedIron);
    hBar.position.set(0, hy, 0.08);
    gateBarsGroup.add(hBar);
  }

  // Pulsing crimson keystone rune
  const keystoneGeo = track(new THREE.OctahedronGeometry(0.18, 0));
  keystoneGeo.scale(0.9, 1.32, 0.7);
  const gateKeystoneMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xdc2626,
      emissiveIntensity: 1.5,
      roughness: 0.2,
      flatShading: true,
    }),
  );
  const keystone = new THREE.Mesh(keystoneGeo, gateKeystoneMat);
  keystone.position.set(0, 2.28, 0.42);
  gateGroup.add(keystone);

  // Two hanging gate lanterns
  const lanternBodyGeo = track(new THREE.BoxGeometry(0.2, 0.26, 0.2));
  const lanternGlowGeo = track(new THREE.BoxGeometry(0.14, 0.16, 0.14));
  const matLanternGlow = track(
    new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xea580c,
      emissiveIntensity: 1.4,
      roughness: 0.2,
    }),
  );
  for (const sx of [-1, 1]) {
    const cage = new THREE.Mesh(lanternBodyGeo, matForgedIron);
    cage.position.set(sx * 0.78, 1.82, 0.42);
    gateGroup.add(cage);
    const glow = new THREE.Mesh(lanternGlowGeo, matLanternGlow);
    glow.position.set(sx * 0.78, 1.82, 0.42);
    gateGroup.add(glow);
  }

  const gateLight = new THREE.PointLight(0xef4444, 4.4, 7.2, 1.7);
  gateLight.position.set(gatePos.x, 2.1, gatePos.z + 0.55);
  root.add(gateLight);

  const proxyMat = track(new THREE.MeshBasicMaterial({ visible: false }));
  const gateProxy = new THREE.Mesh(
    track(new THREE.BoxGeometry(1.9, 2.5, 1.3)),
    proxyMat,
  );
  gateProxy.position.set(gatePos.x, 1.25, gatePos.z - 0.15);
  gateProxy.userData = { kind: 'gate', col: GATE_COL, row: GATE_ROW };
  root.add(gateProxy);
  interactables.push(gateProxy);

  // =========================================================================
  // 5. SOUTH ELEVATED DUNGEON CORE SANCTUARY GROTTO (Col 6, Row 12)
  // =========================================================================
  const coreWorld = gridToWorld(CORE_COL, CORE_ROW);
  const altarGroup = new THREE.Group();
  altarGroup.position.set(coreWorld.x, 0, coreWorld.z);
  root.add(altarGroup);

  // Raised circular sanctuary stone rim
  const grottoDais = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.84, 0.94, 0.12, 8)),
    matObsidianDeep,
  );
  grottoDais.position.y = 0.06;
  grottoDais.rotation.y = Math.PI / 8;
  grottoDais.receiveShadow = enableShadows;
  altarGroup.add(grottoDais);

  // Glowing amethyst floor rune
  const coreRuneTex = track(createCoreRuneFloorTexture());
  const coreFloorRuneMat = track(
    new THREE.MeshBasicMaterial({
      map: coreRuneTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.86,
    }),
  );
  const coreRunePlane = new THREE.Mesh(
    track(new THREE.PlaneGeometry(TILE_SIZE * 1.28, TILE_SIZE * 1.28)),
    coreFloorRuneMat,
  );
  coreRunePlane.rotation.x = -Math.PI / 2;
  coreRunePlane.position.y = 0.125;
  altarGroup.add(coreRunePlane);

  // Stepped octagonal pedestal with gold inlays
  const pedBase = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.5, 0.58, 0.22, 8)),
    matObsidianDeep,
  );
  pedBase.position.y = 0.21;
  pedBase.rotation.y = Math.PI / 8;
  pedBase.castShadow = enableShadows;
  altarGroup.add(pedBase);

  const pedGold = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.45, 0.49, 0.07, 8)),
    matOrnateGold,
  );
  pedGold.position.y = 0.34;
  pedGold.rotation.y = Math.PI / 8;
  altarGroup.add(pedGold);

  const pedMid = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.38, 0.44, 0.28, 8)),
    matTileDark,
  );
  pedMid.position.y = 0.51;
  pedMid.rotation.y = Math.PI / 8;
  pedMid.castShadow = enableShadows;
  altarGroup.add(pedMid);

  const pedCap = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.45, 0.36, 0.1, 8)),
    matForgedIron,
  );
  pedCap.position.y = 0.69;
  pedCap.rotation.y = Math.PI / 8;
  altarGroup.add(pedCap);

  // Flanking glowing amethyst sanctuary crystal stalagmites
  for (const sx of [-1, 1]) {
    const stal = new THREE.Mesh(crystalSliverGeo, matCliffCrystalViolet);
    stal.position.set(sx * 1.28, 0.42, 0.32);
    stal.scale.set(1.2, 1.35, 1.2);
    stal.rotation.z = -sx * 0.22;
    altarGroup.add(stal);
  }

  // Floating Dungeon Core Crystal
  const coreGroup = new THREE.Group();
  coreGroup.position.set(coreWorld.x, 1.5, coreWorld.z);
  root.add(coreGroup);

  const coreOuterGeo = track(new THREE.OctahedronGeometry(0.4, 0));
  coreOuterGeo.scale(0.85, 1.44, 0.85);
  const coreOuterMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0x7c3aed,
      emissive: 0x6d28d9,
      emissiveIntensity: 0.82,
      roughness: 0.14,
      metalness: 0.12,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
      flatShading: true,
      transparent: true,
      opacity: 0.86,
    }),
  );
  const coreOuterMesh = new THREE.Mesh(coreOuterGeo, coreOuterMat);
  coreOuterMesh.castShadow = enableShadows;
  coreGroup.add(coreOuterMesh);

  const coreInnerGeo = track(new THREE.OctahedronGeometry(0.21, 0));
  coreInnerGeo.scale(0.82, 1.38, 0.82);
  const coreInnerMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xe879f9,
      emissive: 0xd946ef,
      emissiveIntensity: 1.55,
      roughness: 0.12,
      flatShading: true,
    }),
  );
  const coreInnerMesh = new THREE.Mesh(coreInnerGeo, coreInnerMat);
  coreGroup.add(coreInnerMesh);

  const coreRingGroup = new THREE.Group();
  coreGroup.add(coreRingGroup);
  const cRing = new THREE.Mesh(
    track(new THREE.TorusGeometry(0.62, 0.03, 6, 8)),
    matOrnateGold,
  );
  cRing.rotation.x = Math.PI / 2;
  coreRingGroup.add(cRing);

  const coreLight = new THREE.PointLight(0xa855f7, 7.6, 9.6, 1.65);
  coreLight.position.set(coreWorld.x, 1.65, coreWorld.z);
  root.add(coreLight);

  const coreProxy = new THREE.Mesh(
    track(new THREE.BoxGeometry(1.2, 2.2, 1.2)),
    proxyMat,
  );
  coreProxy.position.set(coreWorld.x, 1.1, coreWorld.z);
  coreProxy.userData = { kind: 'core', col: CORE_COL, row: CORE_ROW };
  root.add(coreProxy);
  interactables.push(coreProxy);

  // =========================================================================
  // 6. SIX PRE-BUILT INTERACTIVE CAVERN ALCOVE PROPS + LIVE REACTIONS
  // =========================================================================
  const matCoal = track(
    new THREE.MeshStandardMaterial({
      color: 0x7c2d12,
      emissive: 0xea580c,
      emissiveIntensity: 1.35,
      roughness: 0.7,
    }),
  );
  const matFlameRed = track(
    new THREE.MeshStandardMaterial({
      color: 0xdc2626,
      emissive: 0xef4444,
      emissiveIntensity: 1.2,
      roughness: 0.25,
      transparent: true,
      opacity: 0.9,
    }),
  );
  const matFlameOrange = track(
    new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xea580c,
      emissiveIntensity: 1.42,
      roughness: 0.2,
    }),
  );
  const matFlameTip = track(
    new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.55,
      roughness: 0.15,
    }),
  );

  // Prop Animation States
  let dummyPivot: THREE.Group | null = null;
  let dummyAngle = 0;
  let dummyVel = 0;

  let puddleRippleMesh: THREE.Mesh | null = null;
  let puddleRippleMat: THREE.MeshBasicMaterial | null = null;
  let puddleRippleProgress = 1;
  const puddleBubbles: THREE.Mesh[] = [];

  const mushroomCapMats: THREE.MeshStandardMaterial[] = [];
  let mushroomFlare = 0;

  let campfireFlames: { outer: THREE.Mesh; inner: THREE.Mesh; tip: THREE.Mesh } | null = null;
  let campfirePot: THREE.Mesh | null = null;
  let campfireFlare = 0;

  let chestLidPivot: THREE.Group | null = null;
  let chestOpenTimer = 0;
  let chestGlintMat: THREE.MeshStandardMaterial | null = null;

  let crystalClusterMat: THREE.MeshStandardMaterial | null = null;
  let crystalFlare = 0;

  const propsGroup = new THREE.Group();
  root.add(propsGroup);

  const torches: TorchBrazierHandle[] = [];

  for (const prop of CAVERN_PROPS) {
    const pw = gridToWorld(prop.col, prop.row);
    const pGroup = new THREE.Group();
    pGroup.position.set(pw.x, 0.035, pw.z);
    propsGroup.add(pGroup);

    if (prop.id === 'dummy') {
      // 1. Battered Training Dummy & Weapon Rack (Col 2, Row 2)
      const base = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.56, 0.1, 0.56)),
        matTimber,
      );
      base.position.y = 0.05;
      pGroup.add(base);

      dummyPivot = new THREE.Group();
      dummyPivot.position.y = 0.1;
      pGroup.add(dummyPivot);

      const post = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.14, 1.05, 0.14)),
        matTimber,
      );
      post.position.y = 0.52;
      post.castShadow = enableShadows;
      dummyPivot.add(post);

      const crossbar = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.76, 0.12, 0.12)),
        matTimber,
      );
      crossbar.position.y = 0.72;
      dummyPivot.add(crossbar);

      const strawMat = track(
        new THREE.MeshStandardMaterial({ color: 0xca9a52, roughness: 0.88 }),
      );
      const sack = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.42, 0.54, 0.3)),
        strawMat,
      );
      sack.position.y = 0.64;
      sack.castShadow = enableShadows;
      dummyPivot.add(sack);

      const headSack = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.28, 0.28, 0.26)),
        strawMat,
      );
      headSack.position.y = 1.08;
      dummyPivot.add(headSack);

      const helm = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.32, 0.1, 0.3)),
        matForgedIron,
      );
      helm.position.y = 1.24;
      dummyPivot.add(helm);

      // Small weapon rack tucked behind dummy
      const rack = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.42, 0.44, 0.12)),
        matTimber,
      );
      rack.position.set(-0.24, 0.24, -0.34);
      pGroup.add(rack);
    } else if (prop.id === 'puddle') {
      // 2. Bubbling Underground Moss Puddle (Col 2, Row 6)
      const mossMat = track(
        new THREE.MeshStandardMaterial({ color: 0x166534, roughness: 0.82 }),
      );
      const waterMat = track(
        new THREE.MeshStandardMaterial({
          color: 0x06b6d4,
          emissive: 0x0891b2,
          emissiveIntensity: 0.68,
          roughness: 0.12,
          metalness: 0.22,
          transparent: true,
          opacity: 0.88,
        }),
      );
      const pool = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.48, 0.52, 0.06, 8)),
        waterMat,
      );
      pool.position.y = 0.03;
      pGroup.add(pool);

      // Mossy rim stones
      const rockGeo = track(new THREE.BoxGeometry(0.22, 0.14, 0.2));
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const rim = new THREE.Mesh(rockGeo, i % 2 === 0 ? mossMat : matObsidianDeep);
        rim.position.set(Math.cos(a) * 0.48, 0.07, Math.sin(a) * 0.48);
        rim.rotation.y = a;
        pGroup.add(rim);
      }

      // 3 rising water bubbles
      const bGeo = track(new THREE.SphereGeometry(0.065, 8, 6));
      for (const [bx, bz] of [[-0.14, -0.1], [0.16, 0.08], [-0.04, 0.18]]) {
        const b = new THREE.Mesh(bGeo, waterMat);
        b.position.set(bx, 0.07, bz);
        pGroup.add(b);
        puddleBubbles.push(b);
      }

      // Expanding water ripple ring
      puddleRippleMat = track(
        new THREE.MeshBasicMaterial({
          color: 0x67e8f9,
          transparent: true,
          opacity: 0,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
      );
      puddleRippleMesh = new THREE.Mesh(
        track(new THREE.RingGeometry(0.14, 0.22, 20)),
        puddleRippleMat,
      );
      puddleRippleMesh.rotation.x = -Math.PI / 2;
      puddleRippleMesh.position.y = 0.08;
      pGroup.add(puddleRippleMesh);
    } else if (prop.id === 'mushrooms') {
      // 3. Luminous Cavern Mushroom Cluster (Col 2, Row 7)
      const stemMat = track(
        new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.7 }),
      );
      const specs: Array<[number, number, number, number, string]> = [
        [0, 0, 0.46, 0.34, '#A855F7'],
        [-0.26, 0.18, 0.32, 0.24, '#38BDF8'],
        [0.24, -0.18, 0.36, 0.26, '#E879F9'],
        [-0.2, -0.22, 0.24, 0.18, '#38BDF8'],
        [0.22, 0.22, 0.26, 0.2, '#A855F7'],
      ];
      for (const [mx, mz, h, capW, hex] of specs) {
        const stem = new THREE.Mesh(
          track(new THREE.BoxGeometry(capW * 0.36, h, capW * 0.36)),
          stemMat,
        );
        stem.position.set(mx, h / 2, mz);
        pGroup.add(stem);

        const capMat = track(
          new THREE.MeshStandardMaterial({
            color: hex,
            emissive: hex,
            emissiveIntensity: 1.05,
            roughness: 0.25,
          }),
        );
        mushroomCapMats.push(capMat);
        const cap = new THREE.Mesh(
          track(new THREE.BoxGeometry(capW, capW * 0.46, capW)),
          capMat,
        );
        cap.position.set(mx, h + capW * 0.16, mz);
        cap.castShadow = enableShadows;
        pGroup.add(cap);
      }
    } else if (prop.id === 'campfire') {
      // 4. Crackling Campfire & Stew Pot (Col 10, Row 6)
      const ringStoneGeo = track(new THREE.BoxGeometry(0.18, 0.14, 0.18));
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const st = new THREE.Mesh(ringStoneGeo, matObsidianDeep);
        st.position.set(Math.cos(a) * 0.42, 0.07, Math.sin(a) * 0.42);
        st.rotation.y = a;
        pGroup.add(st);
      }
      // Crossed logs + glowing coals
      const logGeo = track(new THREE.BoxGeometry(0.56, 0.1, 0.12));
      for (const rot of [0.35, -0.65, 1.25]) {
        const log = new THREE.Mesh(logGeo, matTimber);
        log.position.y = 0.08;
        log.rotation.y = rot;
        pGroup.add(log);
      }
      const coals = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.26, 0.3, 0.09, 6)),
        matCoal,
      );
      coals.position.y = 0.07;
      pGroup.add(coals);

      // 3-layer crackling fire
      const outer = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.28, 0.38, 0.28)),
        matFlameRed,
      );
      outer.position.y = 0.28;
      outer.rotation.y = Math.PI / 4;
      pGroup.add(outer);

      const inner = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.2, 0.3, 0.2)),
        matFlameOrange,
      );
      inner.position.y = 0.34;
      pGroup.add(inner);

      const tip = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.12, 0.2, 0.12)),
        matFlameTip,
      );
      tip.position.y = 0.46;
      pGroup.add(tip);
      campfireFlames = { outer, inner, tip };

      // Tripod poles + hanging iron stew pot
      const poleGeo = track(new THREE.BoxGeometry(0.06, 0.96, 0.06));
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2 + 0.3;
        const pole = new THREE.Mesh(poleGeo, matForgedIron);
        pole.position.set(Math.cos(a) * 0.24, 0.45, Math.sin(a) * 0.24);
        pole.rotation.z = Math.cos(a) * 0.24;
        pole.rotation.x = -Math.sin(a) * 0.24;
        pGroup.add(pole);
      }
      campfirePot = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.2, 0.16, 0.24, 8)),
        matForgedIron,
      );
      campfirePot.position.y = 0.56;
      campfirePot.castShadow = enableShadows;
      pGroup.add(campfirePot);

      const stewMat = track(
        new THREE.MeshStandardMaterial({
          color: 0x84cc16,
          emissive: 0x65a30d,
          emissiveIntensity: 0.75,
        }),
      );
      const stew = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.16, 0.16, 0.04, 8)),
        stewMat,
      );
      stew.position.y = 0.67;
      pGroup.add(stew);

      torches.push({
        outerFlame: outer,
        innerFlame: inner,
        tipFlame: tip,
        origin: new THREE.Vector3(pw.x, 0.45, pw.z),
        phase: 0.7,
      });
    } else if (prop.id === 'bones') {
      // 5. Bone Pile & Cracked Treasure Chest (Col 10, Row 7)
      const boneMat = track(
        new THREE.MeshStandardMaterial({ color: 0xe7e5df, roughness: 0.6 }),
      );
      // Chest base
      const chestBase = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.62, 0.3, 0.42)),
        matTimber,
      );
      chestBase.position.set(0.08, 0.15, -0.06);
      chestBase.castShadow = enableShadows;
      pGroup.add(chestBase);

      const chestBand = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.66, 0.08, 0.46)),
        matForgedIron,
      );
      chestBand.position.set(0.08, 0.22, -0.06);
      pGroup.add(chestBand);

      chestGlintMat = track(
        new THREE.MeshStandardMaterial({
          color: 0xfbbf24,
          emissive: 0xf59e0b,
          emissiveIntensity: 0.85,
          metalness: 0.9,
          roughness: 0.2,
        }),
      );
      const goldCoins = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.5, 0.12, 0.3)),
        chestGlintMat,
      );
      goldCoins.position.set(0.08, 0.27, -0.06);
      pGroup.add(goldCoins);

      // Hinged chest lid
      chestLidPivot = new THREE.Group();
      chestLidPivot.position.set(0.08, 0.3, -0.27);
      pGroup.add(chestLidPivot);

      const lid = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.64, 0.15, 0.44)),
        matTimber,
      );
      lid.position.set(0, 0.075, 0.21);
      chestLidPivot.add(lid);

      const clasp = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.12, 0.12, 0.06)),
        matBrightGold,
      );
      clasp.position.set(0, 0.03, 0.44);
      chestLidPivot.add(clasp);

      // Blocky skull & bones beside chest
      const skull = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.22, 0.2, 0.2)),
        boneMat,
      );
      skull.position.set(-0.32, 0.11, 0.24);
      skull.rotation.y = 0.45;
      pGroup.add(skull);

      const boneGeo = track(new THREE.BoxGeometry(0.32, 0.06, 0.07));
      for (const [bx, bz, ry] of [[-0.28, -0.18, 0.6], [-0.14, 0.3, -0.4]]) {
        const bn = new THREE.Mesh(boneGeo, boneMat);
        bn.position.set(bx, 0.04, bz);
        bn.rotation.y = ry;
        pGroup.add(bn);
      }
    } else if (prop.id === 'crystal') {
      // 6. Shimmering Amethyst Crystal Vein (Col 9, Row 10)
      crystalClusterMat = track(
        new THREE.MeshStandardMaterial({
          color: 0xd8b4fe,
          emissive: 0xa855f7,
          emissiveIntensity: 1.55,
          roughness: 0.12,
          metalness: 0.25,
          flatShading: true,
        }),
      );
      const baseRock = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.78, 0.24, 0.78)),
        matObsidianDeep,
      );
      baseRock.position.y = 0.12;
      pGroup.add(baseRock);

      // Soft amethyst crystal floor aura disc
      const auraDisc = new THREE.Mesh(
        track(new THREE.CircleGeometry(0.68, 18)),
        track(
          new THREE.MeshBasicMaterial({
            color: 0xa855f7,
            transparent: true,
            opacity: 0.22,
            depthWrite: false,
          }),
        ),
      );
      auraDisc.rotation.x = -Math.PI / 2;
      auraDisc.position.y = 0.025;
      pGroup.add(auraDisc);

      const shardGeo = track(new THREE.OctahedronGeometry(0.22, 0));
      shardGeo.scale(0.72, 2.55, 0.72);
      const shards: Array<[number, number, number, number, number, number]> = [
        [0, 0.74, 0, 1.32, 0.04, -0.05],
        [-0.26, 0.54, 0.16, 0.94, 0.24, 0.26],
        [0.24, 0.58, -0.14, 0.98, -0.2, -0.28],
        [0.08, 0.44, 0.26, 0.76, 0.32, -0.1],
        [-0.14, 0.42, -0.24, 0.72, -0.28, 0.18],
      ];
      for (const [sx, sy, sz, sc, rx, rz] of shards) {
        const sh = new THREE.Mesh(shardGeo, crystalClusterMat);
        sh.position.set(sx, sy, sz);
        sh.scale.setScalar(sc);
        sh.rotation.set(rx, sx * 3, rz);
        sh.castShadow = enableShadows;
        pGroup.add(sh);
      }
    }
  }

  // Add 4 wall-mounted cavern sconces along key winding bends
  const bracketGeo = track(new THREE.BoxGeometry(0.14, 0.38, 0.22));
  const bowlGeo = track(new THREE.BoxGeometry(0.32, 0.14, 0.32));
  const fOuterGeo = track(new THREE.BoxGeometry(0.2, 0.28, 0.2));
  const fInnerGeo = track(new THREE.BoxGeometry(0.13, 0.22, 0.13));
  const fTipGeo = track(new THREE.BoxGeometry(0.08, 0.14, 0.08));

  const sconceTiles: Array<{ col: number; row: number; ox: number; oz: number; rotY: number }> = [
    { col: 2, row: 4, ox: -0.45, oz: 0, rotY: Math.PI / 2 },
    { col: 7, row: 4, ox: 0.45, oz: 0, rotY: -Math.PI / 2 },
    { col: 4, row: 10, ox: -0.45, oz: 0, rotY: Math.PI / 2 },
    { col: 8, row: 10, ox: 0.45, oz: 0, rotY: -Math.PI / 2 },
  ];

  sconceTiles.forEach((sc, idx) => {
    const w = gridToWorld(sc.col, sc.row);
    const tGroup = new THREE.Group();
    tGroup.position.set(w.x + sc.ox, 1.32, w.z + sc.oz);
    tGroup.rotation.y = sc.rotY;
    root.add(tGroup);

    const br = new THREE.Mesh(bracketGeo, matForgedIron);
    br.position.set(0, -0.14, -0.12);
    tGroup.add(br);
    const bl = new THREE.Mesh(bowlGeo, matForgedIron);
    bl.position.set(0, 0.04, 0.04);
    tGroup.add(bl);

    const outerFlame = new THREE.Mesh(fOuterGeo, matFlameRed);
    outerFlame.position.set(0, 0.24, 0.04);
    outerFlame.rotation.y = Math.PI / 4;
    tGroup.add(outerFlame);

    const innerFlame = new THREE.Mesh(fInnerGeo, matFlameOrange);
    innerFlame.position.set(0, 0.3, 0.04);
    tGroup.add(innerFlame);

    const tipFlame = new THREE.Mesh(fTipGeo, matFlameTip);
    tipFlame.position.set(0, 0.4, 0.04);
    tGroup.add(tipFlame);

    torches.push({
      outerFlame,
      innerFlame,
      tipFlame,
      origin: new THREE.Vector3(w.x + sc.ox, 1.48, w.z + sc.oz),
      phase: idx * 1.4 + 1.2,
    });
  });

  // 3 pooled warm cavern PointLights (Campfire alcove, West Puddle/Mushrooms, Mid-North bend)
  const campfirePos = gridToWorld(10, 6);
  const puddlePos = gridToWorld(2, 6);
  const midNorthPos = gridToWorld(5, 4);
  const torchLights: Array<{ light: THREE.PointLight; baseIntensity: number; phase: number }> = [];
  const lightDefs: Array<[number, number, number, number, number]> = [
    [campfirePos.x - 0.3, 1.5, campfirePos.z, 7.6, 0xf59e0b],
    [puddlePos.x + 0.5, 1.7, puddlePos.z + 0.4, 5.2, 0x38bdf8],
    [midNorthPos.x, 2.2, midNorthPos.z, 5.8, 0xf59e0b],
  ];
  lightDefs.forEach(([lx, ly, lz, intensity, color], i) => {
    const pl = new THREE.PointLight(color, intensity, 9.5, 1.65);
    pl.position.set(lx, ly, lz);
    root.add(pl);
    torchLights.push({ light: pl, baseIntensity: intensity, phase: i * 2.1 });
  });

  // =========================================================================
  // 7. ORGANIC ARCHITECT GRIDLINES (ONLY ON BUILDABLE CAVERN FLOOR TILES!)
  // =========================================================================
  const architectGridGroup = new THREE.Group();
  architectGridGroup.position.y = 0.048;
  root.add(architectGridGroup);

  const gridGoldMat = track(
    new THREE.LineBasicMaterial({
      color: 0xc89b3c,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    }),
  );
  const gridCoreMat = track(
    new THREE.LineBasicMaterial({
      color: 0x8b5cf6,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    }),
  );
  const gridGateMat = track(
    new THREE.LineBasicMaterial({
      color: 0xef4444,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    }),
  );

  // Per-tile crisp gold hairline grid ONLY across buildable cavern floor tiles
  const gridVerts: number[] = [];
  const half = TILE_SIZE * 0.49;
  for (const t of CAVERN_FLOOR_TILES) {
    const { x, z } = gridToWorld(t.col, t.row);
    gridVerts.push(
      x - half, 0, z - half, x + half, 0, z - half,
      x + half, 0, z - half, x + half, 0, z + half,
      x + half, 0, z + half, x - half, 0, z + half,
      x - half, 0, z + half, x - half, 0, z - half,
    );
  }
  const gridGeo = track(new THREE.BufferGeometry());
  gridGeo.setAttribute('position', new THREE.Float32BufferAttribute(gridVerts, 3));
  architectGridGroup.add(new THREE.LineSegments(gridGeo, gridGoldMat));

  const makeTileOutline = (col: number, row: number, mat: THREE.LineBasicMaterial) => {
    const { x, z } = gridToWorld(col, row);
    const h = TILE_SIZE * 0.47;
    const pts = [
      x - h, 0.012, z - h, x + h, 0.012, z - h,
      x + h, 0.012, z - h, x + h, 0.012, z + h,
      x + h, 0.012, z + h, x - h, 0.012, z + h,
      x - h, 0.012, z + h, x - h, 0.012, z - h,
    ];
    const g = track(new THREE.BufferGeometry());
    g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    architectGridGroup.add(new THREE.LineSegments(g, mat));
  };
  makeTileOutline(CAVERN_CORE_COL, CAVERN_CORE_ROW, gridCoreMat);
  makeTileOutline(CAVERN_GATE_COL, CAVERN_GATE_ROW, gridGateMat);

  // Tile Selection Highlight Ring
  const tileHighlightGroup = new THREE.Group();
  tileHighlightGroup.visible = false;
  tileHighlightGroup.position.y = 0.056;
  root.add(tileHighlightGroup);

  const tileHighlightMat = track(
    new THREE.MeshBasicMaterial({
      color: 0x10b981,
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
    }),
  );
  const hlPlane = new THREE.Mesh(
    track(new THREE.PlaneGeometry(TILE_SIZE * 0.92, TILE_SIZE * 0.92)),
    tileHighlightMat,
  );
  hlPlane.rotation.x = -Math.PI / 2;
  tileHighlightGroup.add(hlPlane);

  const hlEdge = TILE_SIZE * 0.47;
  const hlPts = [
    -hlEdge, 0.015, -hlEdge, hlEdge, 0.015, -hlEdge,
    hlEdge, 0.015, -hlEdge, hlEdge, 0.015, hlEdge,
    hlEdge, 0.015, hlEdge, -hlEdge, 0.015, hlEdge,
    -hlEdge, 0.015, hlEdge, -hlEdge, 0.015, -hlEdge,
  ];
  const hlLineGeo = track(new THREE.BufferGeometry());
  hlLineGeo.setAttribute('position', new THREE.Float32BufferAttribute(hlPts, 3));
  const tileHighlightLineMat = track(
    new THREE.LineBasicMaterial({
      color: 0x10b981,
      transparent: true,
      opacity: 0.95,
    }),
  );
  tileHighlightGroup.add(new THREE.LineSegments(hlLineGeo, tileHighlightLineMat));

  // Guard Post Home Ring + Dotted Tether (shown when inspecting or relocating a roaming monster!)
  const guardPostGroup = new THREE.Group();
  guardPostGroup.visible = false;
  root.add(guardPostGroup);

  const gpRingMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xc084fc,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  const gpRing = new THREE.Mesh(
    track(new THREE.RingGeometry(0.42, 0.54, 24)),
    gpRingMat,
  );
  gpRing.rotation.x = -Math.PI / 2;
  gpRing.position.y = 0.068;
  guardPostGroup.add(gpRing);

  const gpTetherMat = track(
    new THREE.LineDashedMaterial({
      color: 0xe879f9,
      dashSize: 0.22,
      gapSize: 0.16,
      transparent: true,
      opacity: 0.85,
    }),
  );
  const gpTetherGeo = track(new THREE.BufferGeometry());
  const gpTetherPositions = new Float32Array(6);
  gpTetherGeo.setAttribute('position', new THREE.BufferAttribute(gpTetherPositions, 3));
  const gpTetherLine = new THREE.Line(gpTetherGeo, gpTetherMat);
  guardPostGroup.add(gpTetherLine);

  const guardPostIndicator: GuardPostIndicatorHandle = {
    group: guardPostGroup,
    update: ({ visible, homeCol, homeRow, monsterX, monsterZ, elapsed }) => {
      guardPostGroup.visible = visible;
      if (!visible) return;
      const hw = gridToWorld(homeCol, homeRow);
      gpRing.position.set(hw.x, 0.072, hw.z);
      const pulse = 1 + Math.sin(elapsed * 4.5) * 0.06;
      gpRing.scale.setScalar(pulse);
      gpRingMat.opacity = 0.65 + 0.25 * Math.sin(elapsed * 4.5);

      const posAttr = gpTetherGeo.getAttribute('position') as THREE.BufferAttribute;
      posAttr.setXYZ(0, hw.x, 0.14, hw.z);
      posAttr.setXYZ(1, monsterX, 0.22, monsterZ);
      posAttr.needsUpdate = true;
      gpTetherLine.computeLineDistances();
    },
  };

  // =========================================================================
  // 8. PLAYABLE ARTICULATED BLOCKY DUNGEON MASTER AVATAR
  // =========================================================================
  const dmSpawn = gridToWorld(CAVERN_DM_SPAWN_COL, CAVERN_DM_SPAWN_ROW);
  const dmRoot = new THREE.Group();
  dmRoot.position.set(dmSpawn.x, 0.035, dmSpawn.z);
  dmRoot.rotation.y = Math.PI;
  root.add(dmRoot);

  const dmShadow = new THREE.Mesh(shadowDiscGeo, contactShadowMat);
  dmShadow.rotation.x = -Math.PI / 2;
  dmShadow.position.set(0, 0.012, 0);
  dmShadow.scale.setScalar(0.5);
  dmRoot.add(dmShadow);

  const matCloak = track(
    new THREE.MeshStandardMaterial({
      color: 0x141620,
      roughness: 0.84,
      metalness: 0.08,
    }),
  );
  const matCloakTrim = track(
    new THREE.MeshStandardMaterial({
      color: 0x222536,
      roughness: 0.72,
      metalness: 0.16,
    }),
  );
  const matVioletSash = track(
    new THREE.MeshStandardMaterial({
      color: 0x5b21b6,
      emissive: 0x2e1065,
      emissiveIntensity: 0.35,
      roughness: 0.65,
    }),
  );
  const matFaceVoid = track(new THREE.MeshBasicMaterial({ color: 0x05060a }));
  const matEyeMagenta = track(
    new THREE.MeshStandardMaterial({
      color: 0xe879f9,
      emissive: 0xd946ef,
      emissiveIntensity: 1.75,
      roughness: 0.1,
    }),
  );

  const legUpperGeo = track(new THREE.BoxGeometry(0.18, 0.24, 0.2));
  const shinGuardGeo = track(new THREE.BoxGeometry(0.2, 0.16, 0.22));
  const bootGeo = track(new THREE.BoxGeometry(0.21, 0.12, 0.26));

  const buildLeg = (xOffset: number): THREE.Group => {
    const legGroup = new THREE.Group();
    legGroup.position.set(xOffset, 0.44, 0);
    dmRoot.add(legGroup);

    const upper = new THREE.Mesh(legUpperGeo, matCloak);
    upper.position.y = -0.12;
    upper.castShadow = enableShadows;
    legGroup.add(upper);

    const shin = new THREE.Mesh(shinGuardGeo, matForgedIron);
    shin.position.set(0, -0.28, 0.01);
    shin.castShadow = enableShadows;
    legGroup.add(shin);

    const boot = new THREE.Mesh(bootGeo, matCloak);
    boot.position.set(0, -0.38, 0.03);
    boot.castShadow = enableShadows;
    legGroup.add(boot);

    return legGroup;
  };
  const leftLegGroup = buildLeg(-0.14);
  const rightLegGroup = buildLeg(0.14);

  const bodyGroup = new THREE.Group();
  bodyGroup.position.set(0, 0.44, 0);
  dmRoot.add(bodyGroup);

  const torso = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.54, 0.56, 0.34)),
    matCloak,
  );
  torso.position.y = 0.28;
  torso.castShadow = enableShadows;
  bodyGroup.add(torso);

  const sash = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.18, 0.54, 0.36)),
    matVioletSash,
  );
  sash.position.set(0, 0.27, 0.01);
  bodyGroup.add(sash);

  const belt = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.57, 0.08, 0.37)),
    matForgedIron,
  );
  belt.position.y = 0.08;
  bodyGroup.add(belt);
  const buckle = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.13, 0.11, 0.39)),
    matBrightGold,
  );
  buckle.position.y = 0.08;
  bodyGroup.add(buckle);

  const capeGeo = track(new THREE.BoxGeometry(0.56, 0.82, 0.065));
  capeGeo.translate(0, -0.41, 0);
  const capeMesh = new THREE.Mesh(capeGeo, matCloak);
  capeMesh.position.set(0, 0.52, -0.19);
  capeMesh.rotation.x = 0.14;
  capeMesh.castShadow = enableShadows;
  bodyGroup.add(capeMesh);

  const pauldronGeo = track(new THREE.BoxGeometry(0.24, 0.14, 0.38));
  const pauldronGoldGeo = track(new THREE.BoxGeometry(0.26, 0.045, 0.4));
  for (const sx of [-1, 1]) {
    const p = new THREE.Mesh(pauldronGeo, matCloakTrim);
    p.position.set(sx * 0.34, 0.5, 0);
    p.castShadow = enableShadows;
    bodyGroup.add(p);

    const pg = new THREE.Mesh(pauldronGoldGeo, matOrnateGold);
    pg.position.set(sx * 0.34, 0.57, 0);
    bodyGroup.add(pg);
  }

  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.77, 0.01);
  bodyGroup.add(headGroup);

  const hood = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.46, 0.44, 0.44)),
    matCloak,
  );
  hood.castShadow = enableShadows;
  headGroup.add(hood);

  const hoodGold = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.48, 0.05, 0.46)),
    matOrnateGold,
  );
  hoodGold.position.set(0, 0.2, 0.01);
  headGroup.add(hoodGold);

  const face = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.34, 0.28, 0.06)),
    matFaceVoid,
  );
  face.position.set(0, -0.02, 0.2);
  headGroup.add(face);

  const eyeGeo = track(new THREE.BoxGeometry(0.08, 0.045, 0.03));
  for (const sx of [-1, 1]) {
    const eye = new THREE.Mesh(eyeGeo, matEyeMagenta);
    eye.position.set(sx * 0.08, 0.02, 0.235);
    headGroup.add(eye);
  }

  const crown = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.5, 0.085, 0.48)),
    matForgedIron,
  );
  crown.position.y = 0.25;
  headGroup.add(crown);

  const crest = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.1, 0.17, 0.08)),
    matBrightGold,
  );
  crest.position.set(0, 0.34, 0.2);
  headGroup.add(crest);

  const hornGeo = track(new THREE.BoxGeometry(0.085, 0.24, 0.085));
  for (const sx of [-1, 1]) {
    const horn = new THREE.Mesh(hornGeo, matForgedIron);
    horn.position.set(sx * 0.24, 0.37, 0.04);
    horn.rotation.z = -sx * 0.32;
    headGroup.add(horn);
  }

  // Gleaming 3D Golden Overlord Crown (permanently equipped at Dungeon Rank S!)
  const overlordCrownGroup = new THREE.Group();
  overlordCrownGroup.position.set(0, 0.44, 0);
  overlordCrownGroup.visible = false;
  headGroup.add(overlordCrownGroup);

  const crownGoldMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xd97706,
      emissiveIntensity: 0.72,
      roughness: 0.2,
      metalness: 0.9,
    }),
  );
  const crownGemMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xe879f9,
      emissive: 0xc026d3,
      emissiveIntensity: 1.5,
      roughness: 0.14,
    }),
  );
  const crownBand = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.5, 0.1, 0.5)),
    crownGoldMat,
  );
  overlordCrownGroup.add(crownBand);
  const spikeGeo = track(new THREE.BoxGeometry(0.085, 0.2, 0.085));
  const spikeOffsets: Array<[number, number, number]> = [
    [0, 0.14, 0.21],
    [-0.19, 0.11, 0.19],
    [0.19, 0.11, 0.19],
    [-0.19, 0.11, -0.19],
    [0.19, 0.11, -0.19],
  ];
  for (const [sx, sy, sz] of spikeOffsets) {
    const sp = new THREE.Mesh(spikeGeo, crownGoldMat);
    sp.position.set(sx, sy, sz);
    overlordCrownGroup.add(sp);
  }
  const crownGem = new THREE.Mesh(
    track(new THREE.OctahedronGeometry(0.075, 0)),
    crownGemMat,
  );
  crownGem.position.set(0, 0.04, 0.27);
  overlordCrownGroup.add(crownGem);

  const armGeo = track(new THREE.BoxGeometry(0.18, 0.44, 0.19));
  const gloveGeo = track(new THREE.BoxGeometry(0.16, 0.11, 0.18));

  const leftArmGroup = new THREE.Group();
  leftArmGroup.position.set(-0.36, 0.46, 0);
  bodyGroup.add(leftArmGroup);
  const lArm = new THREE.Mesh(armGeo, matCloak);
  lArm.position.y = -0.2;
  lArm.castShadow = enableShadows;
  leftArmGroup.add(lArm);
  const lGlove = new THREE.Mesh(gloveGeo, matForgedIron);
  lGlove.position.y = -0.44;
  leftArmGroup.add(lGlove);

  const rightArmGroup = new THREE.Group();
  rightArmGroup.position.set(0.36, 0.46, 0.03);
  bodyGroup.add(rightArmGroup);
  const rArm = new THREE.Mesh(armGeo, matCloak);
  rArm.position.y = -0.2;
  rArm.castShadow = enableShadows;
  rightArmGroup.add(rArm);
  const rGlove = new THREE.Mesh(gloveGeo, matForgedIron);
  rGlove.position.y = -0.44;
  rightArmGroup.add(rGlove);

  const staffGroup = new THREE.Group();
  staffGroup.position.set(0.02, -0.44, 0.08);
  staffGroup.rotation.x = 0.25;
  rightArmGroup.add(staffGroup);

  const shaft = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.062, 1.68, 0.062)),
    matForgedIron,
  );
  shaft.position.y = 0.34;
  shaft.castShadow = enableShadows;
  staffGroup.add(shaft);

  const sCollar = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.12, 0.08, 0.12)),
    matOrnateGold,
  );
  sCollar.position.y = 1.14;
  staffGroup.add(sCollar);

  const sCrystalGeo = track(new THREE.OctahedronGeometry(0.115, 0));
  sCrystalGeo.scale(0.85, 1.38, 0.85);
  const sCrystalMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xa855f7,
      emissive: 0xd946ef,
      emissiveIntensity: 1.65,
      roughness: 0.14,
      flatShading: true,
    }),
  );
  const staffCrystal = new THREE.Mesh(sCrystalGeo, sCrystalMat);
  staffCrystal.position.y = 1.34;
  staffGroup.add(staffCrystal);

  // =========================================================================
  // 9. SHOCKWAVE RING & POOLED PARTICLES (CAMPFIRE, MUSHROOM SPORES, CORE)
  // =========================================================================
  const pulseRingMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xe879f9,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  const pulseRingMesh = new THREE.Mesh(
    track(new THREE.RingGeometry(0.76, 1.0, 32)),
    pulseRingMat,
  );
  pulseRingMesh.rotation.x = -Math.PI / 2;
  pulseRingMesh.position.y = 0.07;
  pulseRingMesh.visible = false;
  root.add(pulseRingMesh);

  const EMBER_COUNT = 64;
  const emberMesh = new THREE.InstancedMesh(
    track(new THREE.BoxGeometry(0.068, 0.068, 0.068)),
    track(new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9 })),
    EMBER_COUNT,
  );
  emberMesh.frustumCulled = false;
  root.add(emberMesh);

  const embers: CryptEmberParticle[] = [];
  const cAmber = new THREE.Color('#F59E0B');
  const cGold = new THREE.Color('#FBBF24');
  const cMag = new THREE.Color('#E879F9');
  const cCyan = new THREE.Color('#38BDF8');

  const mushPos = gridToWorld(2, 7);

  for (let i = 0; i < EMBER_COUNT; i++) {
    const mode = i % 4;
    const isCoreSpark = mode === 0;
    let ox = coreWorld.x;
    let oy = 1.1;
    let oz = coreWorld.z;
    if (mode === 0) {
      const a = (i * 2.399) % (Math.PI * 2);
      const r = 0.35 + ((i * 13) % 100) * 0.006;
      ox = coreWorld.x + Math.cos(a) * r;
      oy = 0.9 + (i % 5) * 0.1;
      oz = coreWorld.z + Math.sin(a) * r;
    } else if (mode === 1) {
      // Bioluminescent mushroom spores
      ox = mushPos.x + ((((i * 17) % 10) - 5) * 0.07);
      oy = 0.45;
      oz = mushPos.z + ((((i * 23) % 10) - 5) * 0.07);
    } else {
      const torch = torches[i % torches.length];
      ox = torch.origin.x + ((((i * 11) % 10) - 5) * 0.04);
      oy = torch.origin.y + 0.15;
      oz = torch.origin.z + ((((i * 19) % 10) - 5) * 0.04);
    }

    const maxLife = 1.9 + ((i * 31) % 100) * 0.022;
    embers.push({
      originX: ox,
      originY: oy,
      originZ: oz,
      vy: mode === 1 ? 0.28 + (i % 3) * 0.05 : isCoreSpark ? 0.38 : 0.58 + (i % 4) * 0.07,
      driftPhase: i * 0.85,
      driftRadius: mode === 1 ? 0.22 : isCoreSpark ? 0.16 : 0.11,
      life: (i * 0.37) % maxLife,
      maxLife,
      baseScale: 0.72,
      isCoreSpark,
    });
    emberMesh.setColorAt(
      i,
      mode === 0 ? cMag : mode === 1 ? cCyan : i % 2 === 0 ? cAmber : cGold,
    );
  }
  if (emberMesh.instanceColor) emberMesh.instanceColor.needsUpdate = true;

  const BURST_POOL = 56;
  const burstMesh = new THREE.InstancedMesh(
    track(new THREE.BoxGeometry(0.088, 0.088, 0.088)),
    track(new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9 })),
    BURST_POOL,
  );
  burstMesh.frustumCulled = false;
  root.add(burstMesh);

  const burstParticles: BurstParticle[] = [];
  const cDust = new THREE.Color('#64748B');
  for (let i = 0; i < BURST_POOL; i++) {
    burstParticles.push({
      active: false,
      x: 0,
      y: -10,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      life: 0,
      maxLife: 0.5,
      scale: 0,
      isViolet: false,
    });
    burstMesh.setColorAt(i, cDust);
  }
  if (burstMesh.instanceColor) burstMesh.instanceColor.needsUpdate = true;

  // =========================================================================
  // 10. BALANCED 3-POINT CAVERN LIGHTING RIG (EXPANDED FOR 11x13 GROTTO)
  // =========================================================================
  const hemiLight = new THREE.HemisphereLight(0x7566b8, 0x0b0c12, 1.02);
  scene.add(hemiLight);

  const keyLight = new THREE.DirectionalLight(0xffe1be, 1.28);
  keyLight.position.set(8.5, 14.5, 9.5);
  if (enableShadows) {
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 2;
    keyLight.shadow.camera.far = 36;
    const d = 10.2;
    keyLight.shadow.camera.left = -d;
    keyLight.shadow.camera.right = d;
    keyLight.shadow.camera.top = d;
    keyLight.shadow.camera.bottom = -d;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.025;
  }
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight(0x8b5cf6, 0.9);
  rimLight.position.set(-7.5, 6.5, -8.5);
  scene.add(rimLight);

  // =========================================================================
  // 11. PROP REACTION TRIGGER, LIVE ANIMATION & THEME RESKINNER
  // =========================================================================
  const triggerPropReaction = (propId: CavernPropId) => {
    if (propId === 'dummy') {
      dummyVel = 7.4;
    } else if (propId === 'puddle') {
      puddleRippleProgress = 0;
    } else if (propId === 'mushrooms') {
      mushroomFlare = 1.0;
    } else if (propId === 'campfire') {
      campfireFlare = 1.0;
    } else if (propId === 'bones') {
      chestOpenTimer = 2.0;
    } else if (propId === 'crystal') {
      crystalFlare = 1.0;
    }
  };

  const animateCavernProps = (dt: number, elapsed: number, isBattery: boolean) => {
    // 1. Training Dummy damped spring wobble
    if (dummyPivot) {
      const springK = 62;
      const damping = 7.2;
      const accel = -springK * dummyAngle - damping * dummyVel;
      dummyVel += accel * dt;
      dummyAngle += dummyVel * dt;
      dummyPivot.rotation.z = Math.max(-0.42, Math.min(0.42, dummyAngle));
      dummyPivot.rotation.x = Math.sin(dummyAngle * 2) * 0.1;
    }

    // 2. Moss Puddle bubbles & expanding water ripple
    puddleBubbles.forEach((b, idx) => {
      const s = 0.6 + 0.5 * Math.sin(elapsed * 2.8 + idx * 2.1);
      b.scale.setScalar(Math.max(0.25, s));
      b.position.y = 0.065 + Math.max(0, Math.sin(elapsed * 2.8 + idx * 2.1)) * 0.04;
    });
    if (puddleRippleMesh && puddleRippleMat) {
      if (puddleRippleProgress < 1) {
        puddleRippleProgress = Math.min(1, puddleRippleProgress + dt * 1.6);
        puddleRippleMesh.visible = true;
        puddleRippleMesh.scale.setScalar(0.6 + puddleRippleProgress * 2.2);
        puddleRippleMat.opacity = (1 - puddleRippleProgress) * 0.85;
      } else {
        puddleRippleMesh.visible = false;
      }
    }

    // 3. Bioluminescent Mushrooms pulse + flare
    if (mushroomFlare > 0) mushroomFlare = Math.max(0, mushroomFlare - dt * 1.4);
    mushroomCapMats.forEach((m, idx) => {
      m.emissiveIntensity =
        0.95 + Math.sin(elapsed * 2.4 + idx * 1.1) * 0.25 + mushroomFlare * 0.85;
    });

    // 4. Campfire flame flare & bubbling stew pot sway
    if (campfireFlare > 0) campfireFlare = Math.max(0, campfireFlare - dt * 1.6);
    if (campfireFlames && campfirePot) {
      const boost = 1 + campfireFlare * 0.4;
      campfireFlames.tip.scale.y = (0.9 + Math.sin(elapsed * 12) * 0.2) * boost;
      campfirePot.rotation.z = Math.sin(elapsed * (isBattery ? 1.2 : 3.2)) * 0.04;
    }

    // 5. Cracked Treasure Chest hinged lid creak + gold glint
    if (chestLidPivot && chestGlintMat) {
      if (chestOpenTimer > 0) {
        chestOpenTimer = Math.max(0, chestOpenTimer - dt);
        const targetOpen = -0.82;
        chestLidPivot.rotation.x += (targetOpen - chestLidPivot.rotation.x) * Math.min(1, dt * 8);
        chestGlintMat.emissiveIntensity = 1.45 + Math.sin(elapsed * 12) * 0.25;
      } else {
        chestLidPivot.rotation.x += (0 - chestLidPivot.rotation.x) * Math.min(1, dt * 6);
        chestGlintMat.emissiveIntensity = 0.72;
      }
    }

    // 6. Amethyst Crystal Vein shimmer + Expansion crack pulse
    if (crystalFlare > 0) crystalFlare = Math.max(0, crystalFlare - dt * 1.5);
    if (crystalClusterMat) {
      crystalClusterMat.emissiveIntensity =
        1.15 + Math.sin(elapsed * 2.6) * 0.22 + crystalFlare * 0.85;
    }
    matExpCrack.emissiveIntensity = 0.85 + Math.sin(elapsed * 2.1) * 0.35;
  };

  const applyTheme = (themeId: DungeonThemeId) => {
    const theme = getThemeDef(themeId);
    if (themeId === 'obsidian_crypt') {
      matTileLight.color.set('#ffffff');
      matTileDark.color.set('#ffffff');
      matBasaltCliff.color.set('#ffffff');
    } else {
      // Blend theme tint gracefully over stone textures so cracks & strata remain crisp
      matTileLight.color.set(theme.tileLightHex).lerp(new THREE.Color('#ffffff'), 0.42);
      matTileDark.color.set(theme.tileDarkHex).lerp(new THREE.Color('#ffffff'), 0.38);
      matBasaltCliff.color.set(theme.wallHex).lerp(new THREE.Color('#ffffff'), 0.46);
    }
    matFlameOrange.emissive.set(theme.flameHex);
  };

  return {
    root,
    dmRig: {
      root: dmRoot,
      bodyGroup,
      leftLegGroup,
      rightLegGroup,
      leftArmGroup,
      rightArmGroup,
      capeMesh,
      staffCrystal,
      overlordCrownGroup,
      contactShadow: dmShadow,
    },
    coreGroup,
    coreOuterMesh,
    coreInnerMesh,
    coreRingGroup,
    coreFloorRuneMat,
    coreLight,
    gateKeystoneMat,
    gateBarsGroup,
    gateLight,
    torches,
    torchLights,
    wallSides,
    architectGridGroup,
    architectGridMaterials: [gridGoldMat, gridCoreMat, gridGateMat],
    tileHighlightGroup,
    tileHighlightMat,
    tileHighlightLineMat,
    guardPostIndicator,
    pulseRingMesh,
    pulseRingMat,
    emberMesh,
    embers,
    burstMesh,
    burstParticles,
    interactables,
    triggerPropReaction,
    animateCavernProps,
    applyTheme,
    disposables,
  };
}
