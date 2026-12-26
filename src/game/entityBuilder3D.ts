import * as THREE from 'three';
import { TILE_SIZE, gridToWorld, type GridCoord } from './cryptPhysics';
import {
  getElementById,
  getThemeDef,
  type DungeonThemeId,
  type MonsterPersonalityId,
} from './shopCatalog';
import { getCurrentEvolutionNode } from './evolutionCatalog';
import type { CapturedPrisoner } from './progressionEngine';
import type { PlacedMonster, PlacedStructure } from './dungeonState';
import type { MonsterAmbientAgent, MonsterEmoteType } from './monsterLifeAI';
import { buildEquippedWeaponMesh3D } from './lootBuilder3D';

export interface AnimatedMonsterHandle {
  id: string;
  col: number;
  row: number;
  root: THREE.Group;
  bodyGroup: THREE.Group;
  headGroup: THREE.Group;
  leftLeg: THREE.Group | null;
  rightLeg: THREE.Group | null;
  leftArm: THREE.Group | null;
  rightArm: THREE.Group | null;
  spiderLegs: THREE.Group[];
  weaponGroup: THREE.Group;
  orbGroup: THREE.Group | null;
  emoteSprite: THREE.Sprite;
  currentEmote: MonsterEmoteType;
  buffAuraRing: THREE.Mesh;
  buffAuraMat: THREE.MeshBasicMaterial;
  buffSparks: THREE.Mesh[];
  buffSparkMat: THREE.MeshBasicMaterial;
  buffBadgeSprite: THREE.Sprite;
  currentBuffKey: string;
  personalityId: MonsterPersonalityId;
  monsterId: PlacedMonster['monsterId'];
  baseY: number;
  baseScale: number;
  emoteHeightY: number;
  dropElapsed: number;
  phaseOffset: number;
  raycastTarget: THREE.Mesh;
  disposables: Array<{ dispose: () => void }>;
}

export interface AnimatedStructureHandle {
  id: string;
  col: number;
  row: number;
  itemId: PlacedStructure['itemId'];
  root: THREE.Group;
  bodyGroup: THREE.Group;
  dropElapsed: number;
  phaseOffset: number;
  flameParts?: { outer: THREE.Mesh; inner: THREE.Mesh; tip: THREE.Mesh };
  spinPart?: THREE.Object3D;
  pulseMat?: THREE.MeshStandardMaterial;
  bubbleMeshes?: THREE.Mesh[];
  prisonerGroup?: THREE.Group;
  prisonerArm?: THREE.Group;
  prisonerJob?: CapturedPrisoner['job'];
  raycastTarget: THREE.Mesh;
  disposables: Array<{ dispose: () => void }>;
}

export interface RoutePathHandle {
  group: THREE.Group;
  updatePath: (path: GridCoord[] | null) => void;
  animate: (elapsedTime: number, visibilityAlpha: number) => void;
  dispose: () => void;
}

export interface PlacementGhostHandle {
  group: THREE.Group;
  update: (params: {
    visible: boolean;
    col: number;
    row: number;
    valid: boolean;
    solid: boolean;
    rotatable: boolean;
    rotation: 0 | 1 | 2 | 3;
    auraRadiusTiles: number;
    elapsedTime: number;
  }) => void;
  dispose: () => void;
}

function makeMat(
  disposables: Array<{ dispose: () => void }>,
  params: THREE.MeshStandardMaterialParameters,
): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial(params);
  disposables.push(m);
  return m;
}

function trackGeo<T extends THREE.BufferGeometry>(
  disposables: Array<{ dispose: () => void }>,
  geo: T,
): T {
  disposables.push(geo);
  return geo;
}

// Shared cached crisp floating emote textures (zero per-frame canvas allocations!)
const emoteTextureCache = new Map<string, THREE.CanvasTexture>();

function getEmoteTexture(emote: Exclude<MonsterEmoteType, null>): THREE.CanvasTexture {
  const cached = emoteTextureCache.get(emote);
  if (cached) return cached;

  const size = 128;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  // Sleek dark obsidian circular badge with golden-amethyst border
  const cx = size / 2;
  const cy = size / 2;
  ctx.beginPath();
  ctx.arc(cx, cy, 46, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(13, 15, 24, 0.9)';
  ctx.fill();

  const borderColor =
    emote === '♥'
      ? '#F472B6'
      : emote === '🔥'
        ? '#F59E0B'
        : emote === '💧'
          ? '#38BDF8'
          : emote === '💎'
            ? '#C084FC'
            : emote === '⚔️'
              ? '#FBBF24'
              : '#94A3B8';
  ctx.lineWidth = 5;
  ctx.strokeStyle = borderColor;
  ctx.stroke();

  ctx.font = 'bold 50px "Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#F8FAFC';
  ctx.fillText(emote, cx, cy + 3);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  emoteTextureCache.set(emote, tex);
  return tex;
}

// Shared cached overhead mini buff icon badges (🔥 Torch, 🏴 Banner, ⚔️ Gear/Warlord, ⚡ Rally)
const buffBadgeTextureCache = new Map<string, THREE.CanvasTexture>();

function getBuffBadgeTexture(icons: string[], borderHex: string): THREE.CanvasTexture {
  const key = `${icons.join('')}|${borderHex}`;
  const cached = buffBadgeTextureCache.get(key);
  if (cached) return cached;

  const w = 256;
  const h = 84;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;

  const count = Math.max(1, Math.min(4, icons.length));
  const pillW = Math.min(w - 16, 46 + count * 46);
  const x0 = (w - pillW) / 2;
  const y0 = 12;
  const pillH = h - 24;
  const r = pillH / 2;

  ctx.beginPath();
  ctx.moveTo(x0 + r, y0);
  ctx.lineTo(x0 + pillW - r, y0);
  ctx.arcTo(x0 + pillW, y0, x0 + pillW, y0 + r, r);
  ctx.arcTo(x0 + pillW, y0 + pillH, x0 + pillW - r, y0 + pillH, r);
  ctx.lineTo(x0 + r, y0 + pillH);
  ctx.arcTo(x0, y0 + pillH, x0, y0 + r, r);
  ctx.arcTo(x0, y0, x0 + r, y0, r);
  ctx.closePath();

  ctx.fillStyle = 'rgba(13, 15, 24, 0.88)';
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = borderHex;
  ctx.stroke();

  ctx.font = 'bold 34px "Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#F8FAFC';
  const step = pillW / (count + 0.5);
  const startX = x0 + (pillW - step * (count - 1)) / 2;
  for (let i = 0; i < count; i++) {
    ctx.fillText(icons[i], startX + i * step, h / 2 + 2);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  buffBadgeTextureCache.set(key, tex);
  return tex;
}

// ===========================================================================
// 1. +50% LARGER BOLD ARTICULATED 3D MONSTER BUILDER (ALL 10 FAMILIES)
// ===========================================================================
export function buildMonsterMesh3D(
  monster: PlacedMonster,
  enableShadows: boolean,
): AnimatedMonsterHandle {
  const disposables: Array<{ dispose: () => void }> = [];
  const root = new THREE.Group();
  const world = gridToWorld(monster.col, monster.row);
  root.position.set(world.x, 0.035, world.z);
  root.rotation.y = Math.PI;

  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const headGroup = new THREE.Group();
  bodyGroup.add(headGroup);

  const weaponGroup = new THREE.Group();

  let leftLeg: THREE.Group | null = null;
  let rightLeg: THREE.Group | null = null;
  let leftArm: THREE.Group | null = null;
  let rightArm: THREE.Group | null = null;
  const spiderLegs: THREE.Group[] = [];
  let orbGroup: THREE.Group | null = null;

  const elementDef = getElementById(monster.elementId);
  const wardrobe = monster.wardrobe ?? {
    clothHex: '#4C1D95',
    trimHex: '#FBBF24',
    hasHelmCap: false,
    hasShoulderBand: false,
    weaponVariant: 1 as const,
  };
  const clothMat = makeMat(disposables, {
    color: wardrobe.clothHex,
    roughness: 0.72,
    metalness: 0.14,
  });
  const trimMat = makeMat(disposables, {
    color: elementDef ? elementDef.hex : wardrobe.trimHex,
    roughness: 0.35,
    metalness: 0.7,
    emissive: elementDef ? elementDef.hex : '#000000',
    emissiveIntensity: elementDef ? 0.58 : 0,
  });
  const ironMat = makeMat(disposables, {
    color: '#94A3B8',
    roughness: 0.3,
    metalness: 0.84,
  });
  const darkIronMat = makeMat(disposables, {
    color: '#334155',
    roughness: 0.42,
    metalness: 0.75,
  });

  const addPart = (
    parent: THREE.Object3D,
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    x: number,
    y: number,
    z: number,
    rx = 0,
    ry = 0,
    rz = 0,
  ): THREE.Mesh => {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    mesh.rotation.set(rx, ry, rz);
    mesh.castShadow = enableShadows;
    mesh.receiveShadow = enableShadows;
    parent.add(mesh);
    return mesh;
  };

  let baseY = 0;
  let emoteHeightY = 1.65;
  let shadowRadius = 0.48;
  const evoNode = getCurrentEvolutionNode(monster);
  const baseScale = monster.isThrall
    ? Math.min(1.26, (monster.thrallProfile?.modelScale ?? 1.0) * 1.04)
    : evoNode?.modelScaleMult ?? 1.0;

  if (monster.isThrall && monster.thrallProfile) {
    // Shadow-Touched Dark Thrall Defender (Obsidian Armor + Glowing #E879F9 Eyes!)
    const prof = monster.thrallProfile;
    emoteHeightY = 1.92;
    shadowRadius = 0.52;
    const obsArmor = makeMat(disposables, {
      color: '#181426',
      roughness: 0.42,
      metalness: 0.58,
    });
    const shadowSkin = makeMat(disposables, {
      color: '#2B243D',
      roughness: 0.65,
    });
    const thrallEye = makeMat(disposables, {
      color: '#E879F9',
      emissive: '#E879F9',
      emissiveIntensity: 2.0,
    });
    const thrallTrim = makeMat(disposables, {
      color: elementDef ? elementDef.glowHex : '#C084FC',
      emissive: elementDef ? elementDef.hex : '#9333EA',
      emissiveIntensity: 0.95,
      roughness: 0.25,
      metalness: 0.72,
    });

    const legGeo = trackGeo(disposables, new THREE.BoxGeometry(0.18, 0.44, 0.2));
    leftLeg = new THREE.Group();
    leftLeg.position.set(-0.14, 0.44, 0);
    bodyGroup.add(leftLeg);
    addPart(leftLeg, legGeo, obsArmor, 0, -0.22, 0);

    rightLeg = new THREE.Group();
    rightLeg.position.set(0.14, 0.44, 0);
    bodyGroup.add(rightLeg);
    addPart(rightLeg, legGeo, obsArmor, 0, -0.22, 0);

    const torsoW = prof.classId === 'tank' ? 0.6 : 0.5;
    addPart(bodyGroup, trackGeo(disposables, new THREE.BoxGeometry(torsoW, 0.56, 0.3)), obsArmor, 0, 0.72, 0);
    addPart(bodyGroup, trackGeo(disposables, new THREE.BoxGeometry(torsoW + 0.04, 0.1, 0.34)), thrallTrim, 0, 0.5, 0);
    addPart(bodyGroup, trackGeo(disposables, new THREE.BoxGeometry(torsoW * 0.88, 0.68, 0.08)), clothMat, 0, 0.62, -0.19, 0.14);

    headGroup.position.set(0, 1.2, 0);
    addPart(headGroup, trackGeo(disposables, new THREE.BoxGeometry(0.4, 0.4, 0.4)), shadowSkin, 0, 0, 0);
    addPart(headGroup, trackGeo(disposables, new THREE.BoxGeometry(0.44, 0.14, 0.44)), obsArmor, 0, 0.2, 0);
    addPart(headGroup, trackGeo(disposables, new THREE.BoxGeometry(0.08, 0.06, 0.05)), thrallEye, -0.09, 0.02, 0.2);
    addPart(headGroup, trackGeo(disposables, new THREE.BoxGeometry(0.08, 0.06, 0.05)), thrallEye, 0.09, 0.02, 0.2);

    const armGeo = trackGeo(disposables, new THREE.BoxGeometry(0.16, 0.44, 0.18));
    leftArm = new THREE.Group();
    leftArm.position.set(-(torsoW / 2 + 0.1), 0.92, 0);
    bodyGroup.add(leftArm);
    addPart(leftArm, armGeo, obsArmor, 0, -0.18, 0);
    if (prof.classId === 'tank') {
      addPart(leftArm, trackGeo(disposables, new THREE.BoxGeometry(0.1, 0.6, 0.42)), obsArmor, -0.1, -0.2, 0.14);
      addPart(leftArm, trackGeo(disposables, new THREE.BoxGeometry(0.12, 0.18, 0.18)), thrallTrim, -0.11, -0.2, 0.16);
    }

    rightArm = new THREE.Group();
    rightArm.position.set(torsoW / 2 + 0.1, 0.92, 0);
    bodyGroup.add(rightArm);
    addPart(rightArm, armGeo, obsArmor, 0, -0.18, 0);
    rightArm.add(weaponGroup);
    if (prof.classId === 'mage') {
      addPart(weaponGroup, trackGeo(disposables, new THREE.BoxGeometry(0.07, 1.0, 0.07)), darkIronMat, 0, -0.1, 0.18);
      addPart(weaponGroup, trackGeo(disposables, new THREE.OctahedronGeometry(0.16, 0)), thrallTrim, 0, 0.46, 0.18);
    } else if (prof.classId === 'archer') {
      addPart(weaponGroup, trackGeo(disposables, new THREE.BoxGeometry(0.07, 0.54, 0.08)), darkIronMat, 0, -0.22, 0.22);
      addPart(weaponGroup, trackGeo(disposables, new THREE.BoxGeometry(0.05, 0.12, 0.36)), thrallTrim, 0, -0.22, 0.34);
    } else {
      addPart(weaponGroup, trackGeo(disposables, new THREE.BoxGeometry(0.09, 0.68, 0.07)), thrallTrim, 0, -0.1, 0.32, 0.72);
    }

    // Subtle dark-violet thrall floor ring
    const thrallAuraMat = new THREE.MeshBasicMaterial({
      color: '#E879F9',
      transparent: true,
      opacity: 0.42,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    disposables.push(thrallAuraMat);
    const tRing = new THREE.Mesh(trackGeo(disposables, new THREE.RingGeometry(0.42, 0.52, 20)), thrallAuraMat);
    tRing.rotation.x = -Math.PI / 2;
    tRing.position.y = 0.025;
    bodyGroup.add(tRing);
  } else if (monster.monsterId === 'goblin') {
    // Bold ~0.86x DM height blocky Goblin Brawler!
    emoteHeightY = 1.56;
    shadowRadius = 0.46;
    const skin = makeMat(disposables, { color: '#65A30D', roughness: 0.58 });
    const eyeMat = makeMat(disposables, {
      color: '#FBBF24',
      emissive: '#F59E0B',
      emissiveIntensity: 1.45,
    });

    // Articulated chunky legs (hip y = 0.34)
    const legGeo = trackGeo(disposables, new THREE.BoxGeometry(0.19, 0.34, 0.2));
    leftLeg = new THREE.Group();
    leftLeg.position.set(-0.14, 0.34, 0);
    bodyGroup.add(leftLeg);
    addPart(leftLeg, legGeo, darkIronMat, 0, -0.17, 0);

    rightLeg = new THREE.Group();
    rightLeg.position.set(0.14, 0.34, 0);
    bodyGroup.add(rightLeg);
    addPart(rightLeg, legGeo, darkIronMat, 0, -0.17, 0);

    // Stocky torso + leather tunic + belt
    addPart(bodyGroup, trackGeo(disposables, new THREE.BoxGeometry(0.5, 0.44, 0.34)), clothMat, 0, 0.56, 0);
    addPart(bodyGroup, trackGeo(disposables, new THREE.BoxGeometry(0.53, 0.1, 0.37)), trimMat, 0, 0.4, 0);

    // Articulated arms (shoulder y = 0.72)
    const armGeo = trackGeo(disposables, new THREE.BoxGeometry(0.16, 0.38, 0.16));
    leftArm = new THREE.Group();
    leftArm.position.set(-0.34, 0.72, 0);
    bodyGroup.add(leftArm);
    addPart(leftArm, armGeo, skin, 0, -0.16, 0.04, -0.22);

    rightArm = new THREE.Group();
    rightArm.position.set(0.34, 0.72, 0);
    bodyGroup.add(rightArm);
    addPart(rightArm, armGeo, skin, 0, -0.16, 0.06, -0.45);
    rightArm.add(weaponGroup);

    // Jagged cleaver/dagger in right hand
    const bladeLen = wardrobe.weaponVariant === 2 ? 0.48 : 0.38;
    addPart(weaponGroup, trackGeo(disposables, new THREE.BoxGeometry(0.08, 0.16, 0.08)), trimMat, 0.02, -0.34, 0.16);
    addPart(weaponGroup, trackGeo(disposables, new THREE.BoxGeometry(0.09, bladeLen, 0.12)), ironMat, 0.02, -0.22, 0.32, 0.75);

    // Articulated Head with big expressive pointed ears & glowing amber eyes
    headGroup.position.set(0, 0.98, 0.02);
    addPart(headGroup, trackGeo(disposables, new THREE.BoxGeometry(0.46, 0.38, 0.4)), skin, 0, 0, 0);
    const earGeo = trackGeo(disposables, new THREE.BoxGeometry(0.28, 0.11, 0.1));
    addPart(headGroup, earGeo, skin, -0.32, 0.05, 0, 0, 0, 0.34);
    addPart(headGroup, earGeo, skin, 0.32, 0.05, 0, 0, 0, -0.34);
    const eyeGeo = trackGeo(disposables, new THREE.BoxGeometry(0.09, 0.07, 0.04));
    addPart(headGroup, eyeGeo, eyeMat, -0.11, 0.03, 0.2);
    addPart(headGroup, eyeGeo, eyeMat, 0.11, 0.03, 0.2);

    if (wardrobe.hasHelmCap) {
      addPart(headGroup, trackGeo(disposables, new THREE.BoxGeometry(0.49, 0.11, 0.43)), darkIronMat, 0, 0.21, 0);
    }
    if (wardrobe.hasShoulderBand) {
      addPart(bodyGroup, trackGeo(disposables, new THREE.BoxGeometry(0.2, 0.14, 0.24)), trimMat, -0.34, 0.76, 0);
    }
  } else if (monster.monsterId === 'skeleton_footman') {
    // Tall ~1.0x DM height heroic Skeleton Footman!
    emoteHeightY = 1.78;
    shadowRadius = 0.48;
    const boneMat = makeMat(disposables, { color: '#F1EFEA', roughness: 0.52 });
    const darkSocket = makeMat(disposables, { color: '#0B0C12', roughness: 0.9 });
    const eyeGlow = makeMat(disposables, {
      color: '#38BDF8',
      emissive: '#0EA5E9',
      emissiveIntensity: 1.5,
    });

    // Articulated skeletal legs (hip y = 0.48)
    const legGeo = trackGeo(disposables, new THREE.BoxGeometry(0.15, 0.48, 0.15));
    leftLeg = new THREE.Group();
    leftLeg.position.set(-0.14, 0.48, 0);
    bodyGroup.add(leftLeg);
    addPart(leftLeg, legGeo, boneMat, 0, -0.24, 0);

    rightLeg = new THREE.Group();
    rightLeg.position.set(0.14, 0.48, 0);
    bodyGroup.add(rightLeg);
    addPart(rightLeg, legGeo, boneMat, 0, -0.24, 0);

    // Pelvis + ribcage torso + tattered sash
    addPart(bodyGroup, trackGeo(disposables, new THREE.BoxGeometry(0.42, 0.14, 0.26)), boneMat, 0, 0.52, 0);
    addPart(bodyGroup, trackGeo(disposables, new THREE.BoxGeometry(0.15, 0.46, 0.15)), boneMat, 0, 0.78, -0.05);
    for (let r = 0; r < 3; r++) {
      addPart(bodyGroup, trackGeo(disposables, new THREE.BoxGeometry(0.46, 0.075, 0.28)), boneMat, 0, 0.66 + r * 0.13, 0.01);
    }
    addPart(bodyGroup, trackGeo(disposables, new THREE.BoxGeometry(0.38, 0.24, 0.3)), clothMat, 0, 0.48, 0);
    if (wardrobe.hasShoulderBand) {
      addPart(bodyGroup, trackGeo(disposables, new THREE.BoxGeometry(0.22, 0.14, 0.26)), darkIronMat, -0.32, 0.96, 0);
      addPart(bodyGroup, trackGeo(disposables, new THREE.BoxGeometry(0.22, 0.14, 0.26)), darkIronMat, 0.32, 0.96, 0);
    }

    // Articulated blocky skull
    headGroup.position.set(0, 1.22, 0);
    addPart(headGroup, trackGeo(disposables, new THREE.BoxGeometry(0.42, 0.38, 0.38)), boneMat, 0, 0, 0);
    addPart(headGroup, trackGeo(disposables, new THREE.BoxGeometry(0.11, 0.1, 0.05)), darkSocket, -0.1, 0.02, 0.18);
    addPart(headGroup, trackGeo(disposables, new THREE.BoxGeometry(0.11, 0.1, 0.05)), darkSocket, 0.1, 0.02, 0.18);
    addPart(headGroup, trackGeo(disposables, new THREE.BoxGeometry(0.06, 0.06, 0.05)), eyeGlow, -0.1, 0.02, 0.2);
    addPart(headGroup, trackGeo(disposables, new THREE.BoxGeometry(0.06, 0.06, 0.05)), eyeGlow, 0.1, 0.02, 0.2);
    if (wardrobe.hasHelmCap) {
      addPart(headGroup, trackGeo(disposables, new THREE.BoxGeometry(0.46, 0.12, 0.42)), darkIronMat, 0, 0.22, 0);
    }

    // Articulated arms + round buckler + iron broadsword
    const armGeo = trackGeo(disposables, new THREE.BoxGeometry(0.13, 0.46, 0.13));
    leftArm = new THREE.Group();
    leftArm.position.set(-0.32, 0.92, 0);
    bodyGroup.add(leftArm);
    addPart(leftArm, armGeo, boneMat, 0, -0.2, 0.06, -0.35);
    addPart(leftArm, trackGeo(disposables, new THREE.BoxGeometry(0.11, 0.4, 0.36)), darkIronMat, -0.1, -0.28, 0.18);

    rightArm = new THREE.Group();
    rightArm.position.set(0.32, 0.92, 0);
    bodyGroup.add(rightArm);
    addPart(rightArm, armGeo, boneMat, 0, -0.2, 0.08, -0.55);
    rightArm.add(weaponGroup);
    addPart(weaponGroup, trackGeo(disposables, new THREE.BoxGeometry(0.22, 0.07, 0.08)), trimMat, 0.02, -0.36, 0.22);
    addPart(weaponGroup, trackGeo(disposables, new THREE.BoxGeometry(0.09, 0.62, 0.12)), ironMat, 0.02, -0.14, 0.44, 0.72);
  } else if (monster.monsterId === 'cave_slime') {
    // Big ~0.86-tile chunky translucent Cave Slime (shifts color to Magic Element upon Evolution!)
    emoteHeightY = 1.32;
    shadowRadius = 0.56;
    const slimeColor = elementDef ? elementDef.hex : '#10B981';
    const slimeGlow = elementDef ? elementDef.glowHex : '#34D399';
    const outerSlime = makeMat(disposables, {
      color: slimeColor,
      emissive: slimeColor,
      emissiveIntensity: 0.55,
      roughness: 0.12,
      metalness: 0.08,
      transparent: true,
      opacity: 0.78,
    });
    const coreMat = makeMat(disposables, {
      color: slimeGlow,
      emissive: slimeGlow,
      emissiveIntensity: 1.45,
      roughness: 0.18,
    });
    const eyeMat = makeMat(disposables, { color: '#0B0C12', roughness: 0.3 });

    addPart(bodyGroup, trackGeo(disposables, new THREE.BoxGeometry(0.84, 0.68, 0.84)), outerSlime, 0, 0.34, 0);
    addPart(bodyGroup, trackGeo(disposables, new THREE.BoxGeometry(0.42, 0.34, 0.42)), coreMat, 0, 0.34, 0);
    // Floating eyes inside headGroup so slime peeks slightly!
    headGroup.position.set(0, 0.42, 0);
    addPart(headGroup, trackGeo(disposables, new THREE.BoxGeometry(0.12, 0.12, 0.07)), eyeMat, -0.19, 0, 0.4);
    addPart(headGroup, trackGeo(disposables, new THREE.BoxGeometry(0.12, 0.12, 0.07)), eyeMat, 0.19, 0, 0.4);
    if (wardrobe.hasHelmCap) {
      addPart(headGroup, trackGeo(disposables, new THREE.BoxGeometry(0.32, 0.14, 0.32)), trimMat, 0, 0.32, 0);
    }
    bodyGroup.add(weaponGroup);
  } else if (monster.monsterId === 'cave_spiderling') {
    // Wide ~0.94-tile span arachnid with 6 individually articulated skittering legs!
    emoteHeightY = 1.24;
    shadowRadius = 0.56;
    const chitinMat = makeMat(disposables, { color: '#2E1A47', roughness: 0.44, metalness: 0.28 });
    const abdomenMat = makeMat(disposables, { color: '#4C1D95', roughness: 0.42, metalness: 0.24 });
    const eyeMat = makeMat(disposables, {
      color: '#EF4444',
      emissive: '#DC2626',
      emissiveIntensity: 1.6,
    });

    addPart(bodyGroup, trackGeo(disposables, new THREE.BoxGeometry(0.48, 0.28, 0.42)), chitinMat, 0, 0.32, 0.12);
    addPart(bodyGroup, trackGeo(disposables, new THREE.BoxGeometry(0.62, 0.38, 0.54)), abdomenMat, 0, 0.38, -0.32);
    addPart(bodyGroup, trackGeo(disposables, new THREE.BoxGeometry(0.24, 0.09, 0.24)), trimMat, 0, 0.58, -0.32);

    headGroup.position.set(0, 0.34, 0.34);
    const eGeo = trackGeo(disposables, new THREE.BoxGeometry(0.075, 0.075, 0.06));
    for (const ex of [-0.15, -0.05, 0.05, 0.15]) {
      addPart(headGroup, eGeo, eyeMat, ex, 0.02, 0.02);
    }

    // 6 Articulated Tripod Legs (3 Left, 3 Right)
    const upperLegGeo = trackGeo(disposables, new THREE.BoxGeometry(0.36, 0.08, 0.08));
    const lowerLegGeo = trackGeo(disposables, new THREE.BoxGeometry(0.08, 0.32, 0.08));
    for (const side of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        const legPivot = new THREE.Group();
        legPivot.position.set(side * 0.24, 0.32, 0.22 - i * 0.24);
        legPivot.rotation.y = side * (0.28 - i * 0.26);
        bodyGroup.add(legPivot);
        addPart(legPivot, upperLegGeo, chitinMat, side * 0.18, 0.04, 0, 0, 0, side * 0.24);
        addPart(legPivot, lowerLegGeo, chitinMat, side * 0.36, -0.14, 0, 0, 0, side * -0.18);
        spiderLegs.push(legPivot);
      }
    }
    bodyGroup.add(weaponGroup);
  } else {
    // High-rank monsters scaled bold (+50%): 1.05x to 1.45x DM height!
    const bulk =
      monster.monsterId === 'stone_golem_core' || monster.monsterId === 'gargoyle_hatchling'
        ? 1.42
        : monster.monsterId === 'orc_grunt'
          ? 1.32
          : 1.12;
    emoteHeightY = 1.68 * bulk;
    shadowRadius = 0.52 * bulk;
    const accentMat = makeMat(disposables, {
      color:
        monster.monsterId === 'dire_wolf_pup'
          ? '#64748B'
          : monster.monsterId === 'ember_imp'
            ? '#DC2626'
            : monster.monsterId === 'orc_grunt'
              ? '#4D7C0F'
              : monster.monsterId === 'stone_golem_core'
                ? '#334155'
                : monster.monsterId === 'shadow_wraith'
                  ? '#1E1B4B'
                  : '#27272A',
      roughness: 0.55,
      metalness: monster.monsterId === 'stone_golem_core' ? 0.35 : 0.18,
    });
    const eyeColor = elementDef ? elementDef.glowHex : '#F59E0B';
    const eyeMat = makeMat(disposables, {
      color: eyeColor,
      emissive: eyeColor,
      emissiveIntensity: 1.5,
    });
    const isFloating = monster.monsterId === 'ember_imp' || monster.monsterId === 'shadow_wraith';
    baseY = isFloating ? 0.3 : 0;

    if (monster.monsterId === 'dire_wolf_pup') {
      emoteHeightY = 1.42;
      addPart(bodyGroup, trackGeo(disposables, new THREE.BoxGeometry(0.46, 0.38, 0.74)), accentMat, 0, 0.44, 0);
      headGroup.position.set(0, 0.62, 0.44);
      addPart(headGroup, trackGeo(disposables, new THREE.BoxGeometry(0.38, 0.34, 0.4)), accentMat, 0, 0, 0);
      addPart(headGroup, trackGeo(disposables, new THREE.BoxGeometry(0.08, 0.07, 0.04)), eyeMat, -0.1, 0.05, 0.2);
      addPart(headGroup, trackGeo(disposables, new THREE.BoxGeometry(0.08, 0.07, 0.04)), eyeMat, 0.1, 0.05, 0.2);
      const lGeo = trackGeo(disposables, new THREE.BoxGeometry(0.13, 0.34, 0.13));
      leftLeg = new THREE.Group();
      leftLeg.position.set(-0.16, 0.34, 0.24);
      bodyGroup.add(leftLeg);
      addPart(leftLeg, lGeo, darkIronMat, 0, -0.17, 0);
      addPart(leftLeg, lGeo, darkIronMat, 0.32, -0.17, -0.48);

      rightLeg = new THREE.Group();
      rightLeg.position.set(0.16, 0.34, 0.24);
      bodyGroup.add(rightLeg);
      addPart(rightLeg, lGeo, darkIronMat, 0, -0.17, 0);
      addPart(rightLeg, lGeo, darkIronMat, -0.32, -0.17, -0.48);
      bodyGroup.add(weaponGroup);
    } else {
      addPart(bodyGroup, trackGeo(disposables, new THREE.BoxGeometry(0.54 * bulk, 0.56 * bulk, 0.36 * bulk)), accentMat, 0, 0.64 * bulk, 0);
      headGroup.position.set(0, 1.08 * bulk, 0);
      addPart(headGroup, trackGeo(disposables, new THREE.BoxGeometry(0.42 * bulk, 0.38 * bulk, 0.38 * bulk)), accentMat, 0, 0, 0);
      addPart(headGroup, trackGeo(disposables, new THREE.BoxGeometry(0.09, 0.07, 0.04)), eyeMat, -0.11 * bulk, 0.02, 0.2 * bulk);
      addPart(headGroup, trackGeo(disposables, new THREE.BoxGeometry(0.09, 0.07, 0.04)), eyeMat, 0.11 * bulk, 0.02, 0.2 * bulk);
      if (!isFloating) {
        const lGeo = trackGeo(disposables, new THREE.BoxGeometry(0.18 * bulk, 0.38 * bulk, 0.18 * bulk));
        leftLeg = new THREE.Group();
        leftLeg.position.set(-0.16 * bulk, 0.38 * bulk, 0);
        bodyGroup.add(leftLeg);
        addPart(leftLeg, lGeo, darkIronMat, 0, -0.19 * bulk, 0);

        rightLeg = new THREE.Group();
        rightLeg.position.set(0.16 * bulk, 0.38 * bulk, 0);
        bodyGroup.add(rightLeg);
        addPart(rightLeg, lGeo, darkIronMat, 0, -0.19 * bulk, 0);
      }
      rightArm = new THREE.Group();
      rightArm.position.set(0.36 * bulk, 0.8 * bulk, 0);
      bodyGroup.add(rightArm);
      rightArm.add(weaponGroup);
      addPart(weaponGroup, trackGeo(disposables, new THREE.BoxGeometry(0.14 * bulk, 0.56 * bulk, 0.14 * bulk)), trimMat, 0.02, -0.18 * bulk, 0.22, 0.4);
    }
  }

  // Orbiting arcane/elemental motes
  if (
    elementDef ||
    monster.personalityId === 'arcane_minded' ||
    monster.personalityId === 'devoted'
  ) {
    orbGroup = new THREE.Group();
    orbGroup.position.y = emoteHeightY * 0.58;
    bodyGroup.add(orbGroup);
    const orbHex = elementDef
      ? elementDef.glowHex
      : monster.personalityId === 'devoted'
        ? '#A855F7'
        : '#E879F9';
    const orbMat = makeMat(disposables, {
      color: orbHex,
      emissive: orbHex,
      emissiveIntensity: 1.5,
      roughness: 0.2,
    });
    const orbGeo = trackGeo(disposables, new THREE.OctahedronGeometry(0.068, 0));
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      const mote = new THREE.Mesh(orbGeo, orbMat);
      mote.position.set(Math.cos(a) * 0.56, Math.sin(a * 2) * 0.08, Math.sin(a) * 0.56);
      orbGroup.add(mote);
    }
  }

  // =========================================================================
  // STEP 5 EVOLUTION STAGE 2-7 (AND DRACONIC 2-4) 3D VISUAL MORPHING!
  // =========================================================================
  if (!monster.isThrall && monster.stage >= 2) {
    const evoAccentHex = elementDef
      ? elementDef.glowHex
      : monster.stage >= 6
        ? '#FACC15'
        : '#C89B3C';
    const evoTrimMat = makeMat(disposables, {
      color: evoAccentHex,
      emissive: elementDef ? elementDef.hex : '#D97706',
      emissiveIntensity: monster.stage >= 5 ? 0.85 : 0.45,
      roughness: 0.25,
      metalness: 0.82,
    });
    const warplateMat = makeMat(disposables, {
      color: '#1F2433',
      roughness: 0.34,
      metalness: 0.78,
    });

    // Stage 3+: Heavy shoulder pauldrons & cloak banner on armored fighters
    if (monster.stage >= 3 && leftArm && rightArm) {
      const pauldronGeo = trackGeo(disposables, new THREE.BoxGeometry(0.26, 0.16, 0.28));
      addPart(leftArm, pauldronGeo, monster.stage >= 5 ? warplateMat : evoTrimMat, 0, 0.06, 0);
      addPart(rightArm, pauldronGeo, monster.stage >= 5 ? warplateMat : evoTrimMat, 0, 0.06, 0);
    }

    // Stage 4+: Glowing arcane weapon shard + elite crest / Moon-Cursed Werewolf bipedal tilt
    if (monster.stage >= 4) {
      const glowGem = new THREE.Mesh(
        trackGeo(disposables, new THREE.OctahedronGeometry(0.11, 0)),
        evoTrimMat,
      );
      glowGem.position.set(0.02, -0.18, 0.34);
      weaponGroup.add(glowGem);
      if (evoNode?.isWerewolfBipedal) {
        bodyGroup.rotation.x = -0.16;
      }
    }

    // Stage 5+ (or Draconic Stage 3+): Ornate dark-iron floor aura ring!
    if (monster.stage >= 5 || (monster.monsterId === 'gargoyle_hatchling' && monster.stage >= 3)) {
      const auraMat = new THREE.MeshBasicMaterial({
        color: evoAccentHex,
        transparent: true,
        opacity: 0.45,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      disposables.push(auraMat);
      const aura = new THREE.Mesh(
        trackGeo(disposables, new THREE.RingGeometry(0.48, 0.62, 24)),
        auraMat,
      );
      aura.rotation.x = -Math.PI / 2;
      aura.position.y = 0.025;
      bodyGroup.add(aura);
    }

    // Stage 6+ (or Draconic Stage 4): Floating spiked crest / Mythic Sovereign Crown!
    const isApex =
      monster.stage >= 7 ||
      (monster.monsterId === 'gargoyle_hatchling' && monster.stage >= 4);
    if (monster.stage >= 6 || isApex) {
      const crestRing = new THREE.Mesh(
        trackGeo(disposables, new THREE.TorusGeometry(0.28, 0.04, 6, 16)),
        evoTrimMat,
      );
      crestRing.rotation.x = Math.PI / 2;
      crestRing.position.set(0, 0.34, 0);
      headGroup.add(crestRing);

      if (isApex) {
        const crownSpikeGeo = trackGeo(disposables, new THREE.BoxGeometry(0.07, 0.18, 0.07));
        for (const [cx, cz] of [[0, 0.22], [-0.18, 0.14], [0.18, 0.14], [0, -0.22]]) {
          addPart(headGroup, crownSpikeGeo, evoTrimMat, cx, 0.42, cz);
        }
      }
    }

    // Ensure orbGroup exists for Stage 6+ or newly element-awakened evolutions
    if (!orbGroup && (elementDef || monster.stage >= 6)) {
      orbGroup = new THREE.Group();
      orbGroup.position.set(0, 0.9, 0);
      bodyGroup.add(orbGroup);
      const orbGeo = trackGeo(disposables, new THREE.OctahedronGeometry(0.08, 0));
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2;
        const m = new THREE.Mesh(orbGeo, evoTrimMat);
        m.position.set(Math.cos(a) * 0.56, Math.sin(a * 2) * 0.1, Math.sin(a) * 0.56);
        orbGroup.add(m);
      }
    }
  }

  // Step 6: Equip visible 3D weapon / relic mesh onto the monster when gear is equipped!
  if (monster.equippedItem) {
    weaponGroup.clear();
    const builtGear = buildEquippedWeaponMesh3D(monster.equippedItem, enableShadows);
    for (const d of builtGear.disposables) disposables.push(d);
    if (!weaponGroup.parent) {
      // Non-biped monsters (slime, spider, dragon) mount equipped gear floating/strapped beside body
      weaponGroup.position.set(0.56, 0.56, 0.24);
      bodyGroup.add(weaponGroup);
    }
    weaponGroup.add(builtGear.group);
  }

  bodyGroup.scale.setScalar(baseScale);
  emoteHeightY = emoteHeightY * Math.min(1.38, baseScale);
  shadowRadius = shadowRadius * Math.min(1.32, baseScale);

  // Floating Minimalist Icon Emote Sprite (🔥 ⚔️ 💎 💧 ✦ ♥ 💤 💬)
  const emoteMat = new THREE.SpriteMaterial({
    map: getEmoteTexture('♥'),
    transparent: true,
    depthWrite: false,
    depthTest: false,
  });
  disposables.push(emoteMat);
  const emoteSprite = new THREE.Sprite(emoteMat);
  emoteSprite.visible = false;
  emoteSprite.position.set(0, emoteHeightY + 0.28, 0);
  emoteSprite.scale.set(0.56, 0.56, 1);
  emoteSprite.renderOrder = 25;
  root.add(emoteSprite);

  // Step 6: Visible 3D Monster Buff & Gear Aura Ring, Rising Micro-Sparks & Mini Overhead Buff Badge
  const buffAuraMat = new THREE.MeshBasicMaterial({
    color: '#F59E0B',
    transparent: true,
    opacity: 0.62,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  disposables.push(buffAuraMat);
  const buffAuraRing = new THREE.Mesh(
    trackGeo(disposables, new THREE.RingGeometry(shadowRadius * 1.05, shadowRadius * 1.38, 22)),
    buffAuraMat,
  );
  buffAuraRing.rotation.x = -Math.PI / 2;
  buffAuraRing.position.y = 0.022;
  buffAuraRing.visible = false;
  root.add(buffAuraRing);

  const buffSparkMat = new THREE.MeshBasicMaterial({
    color: '#F59E0B',
    transparent: true,
    opacity: 0.85,
  });
  disposables.push(buffSparkMat);
  const sparkGeo = trackGeo(disposables, new THREE.OctahedronGeometry(0.065, 0));
  const buffSparks: THREE.Mesh[] = [];
  for (let i = 0; i < 3; i++) {
    const sp = new THREE.Mesh(sparkGeo, buffSparkMat);
    sp.visible = false;
    root.add(sp);
    buffSparks.push(sp);
  }

  const buffBadgeMat = new THREE.SpriteMaterial({
    map: getBuffBadgeTexture(['🔥'], '#F59E0B'),
    transparent: true,
    depthWrite: false,
    depthTest: false,
  });
  disposables.push(buffBadgeMat);
  const buffBadgeSprite = new THREE.Sprite(buffBadgeMat);
  buffBadgeSprite.visible = false;
  buffBadgeSprite.position.set(0, emoteHeightY + 0.14, 0);
  buffBadgeSprite.scale.set(1.12, 0.37, 1);
  buffBadgeSprite.renderOrder = 24;
  root.add(buffBadgeSprite);

  // Dark grounded contact shadow disc
  const shadowMat = new THREE.MeshBasicMaterial({
    color: '#06070C',
    transparent: true,
    opacity: 0.52,
    depthWrite: false,
  });
  disposables.push(shadowMat);
  const shadowDisc = new THREE.Mesh(
    trackGeo(disposables, new THREE.CircleGeometry(shadowRadius, 18)),
    shadowMat,
  );
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = 0.012;
  root.add(shadowDisc);

  // Generous raycast proxy box so tapping roaming monsters is effortless on mobile!
  const proxyMat = new THREE.MeshBasicMaterial({ visible: false });
  disposables.push(proxyMat);
  const raycastTarget = new THREE.Mesh(
    trackGeo(disposables, new THREE.BoxGeometry(1.18, emoteHeightY + 0.2, 1.18)),
    proxyMat,
  );
  raycastTarget.position.set(0, emoteHeightY * 0.48, 0);
  raycastTarget.userData = {
    kind: 'monster',
    entityId: monster.id,
    col: monster.col,
    row: monster.row,
  };
  root.add(raycastTarget);

  return {
    id: monster.id,
    col: monster.col,
    row: monster.row,
    root,
    bodyGroup,
    headGroup,
    leftLeg,
    rightLeg,
    leftArm,
    rightArm,
    spiderLegs,
    weaponGroup,
    orbGroup,
    emoteSprite,
    currentEmote: null,
    buffAuraRing,
    buffAuraMat,
    buffSparks,
    buffSparkMat,
    buffBadgeSprite,
    currentBuffKey: '',
    personalityId: monster.personalityId,
    monsterId: monster.monsterId,
    baseY,
    baseScale,
    emoteHeightY,
    dropElapsed: 0,
    phaseOffset: (monster.col * 1.7 + monster.row * 2.3) % 6.28,
    raycastTarget,
    disposables,
  };
}

export function updateMonsterBuffVisuals(
  h: AnimatedMonsterHandle,
  auraHex: string | null,
  icons: string[],
  elapsed: number,
  inRaid: boolean,
): void {
  const hasAura = Boolean(auraHex);
  h.buffAuraRing.visible = hasAura;
  if (hasAura && auraHex) {
    h.buffAuraMat.color.set(auraHex);
    const pulse = 0.5 + 0.5 * Math.sin(elapsed * 4.4 + h.phaseOffset);
    h.buffAuraRing.scale.setScalar(0.95 + pulse * 0.14);
    h.buffAuraMat.opacity = 0.48 + pulse * 0.28;

    h.buffSparkMat.color.set(auraHex);
    for (let i = 0; i < h.buffSparks.length; i++) {
      const sp = h.buffSparks[i];
      sp.visible = true;
      const cycle = (elapsed * 0.72 + h.phaseOffset * 0.2 + i / h.buffSparks.length) % 1;
      const angle = elapsed * 1.9 + i * ((Math.PI * 2) / h.buffSparks.length);
      const rad = 0.44 + Math.sin(cycle * Math.PI) * 0.12;
      sp.position.set(
        Math.cos(angle) * rad,
        0.2 + cycle * (h.emoteHeightY * 0.85),
        Math.sin(angle) * rad,
      );
      sp.scale.setScalar(Math.sin(cycle * Math.PI) * 1.1);
      sp.rotation.y += 0.08;
    }
  } else {
    for (let i = 0; i < h.buffSparks.length; i++) {
      h.buffSparks[i].visible = false;
    }
  }

  if (icons.length > 0 && !h.emoteSprite.visible) {
    const borderHex = auraHex ?? '#38BDF8';
    const key = `${icons.join('')}|${borderHex}`;
    if (h.currentBuffKey !== key) {
      h.currentBuffKey = key;
      const mat = h.buffBadgeSprite.material as THREE.SpriteMaterial;
      mat.map = getBuffBadgeTexture(icons, borderHex);
      mat.needsUpdate = true;
    }
    h.buffBadgeSprite.visible = true;
    const baseOffsetY = inRaid ? h.emoteHeightY + 0.62 : h.emoteHeightY + 0.2;
    h.buffBadgeSprite.position.y = baseOffsetY + Math.sin(elapsed * 3.1 + h.phaseOffset) * 0.05;
  } else {
    h.buffBadgeSprite.visible = false;
  }
}

export function animateMonsterHandle(
  h: AnimatedMonsterHandle,
  dt: number,
  elapsed: number,
  agent?: MonsterAmbientAgent,
): void {
  // 1. Sync live roaming position & facing yaw from living ambient AI agent
  if (agent) {
    h.root.position.x = agent.worldX;
    h.root.position.z = agent.worldZ;
    h.root.rotation.y = agent.facingYaw;

    // Floating Emote Sprite sync
    if (agent.emote) {
      if (h.currentEmote !== agent.emote) {
        h.currentEmote = agent.emote;
        (h.emoteSprite.material as THREE.SpriteMaterial).map = getEmoteTexture(agent.emote);
        (h.emoteSprite.material as THREE.SpriteMaterial).needsUpdate = true;
      }
      h.emoteSprite.visible = true;
      h.emoteSprite.position.y =
        h.emoteHeightY + 0.38 + Math.sin(elapsed * 4.2 + h.phaseOffset) * 0.09;
      const popScale = agent.saluteHop > 0.15 ? 0.88 : 0.74;
      h.emoteSprite.scale.set(popScale, popScale, 1);
    } else {
      h.emoteSprite.visible = false;
      h.currentEmote = null;
    }
  }

  // 2. Smooth drop-in landing bounce when summoned
  let dropY = 0;
  if (h.dropElapsed < 0.24) {
    h.dropElapsed = Math.min(0.24, h.dropElapsed + dt);
    const t = h.dropElapsed / 0.24;
    if (t < 0.72) {
      const f = t / 0.72;
      dropY = (1 - f * f) * (TILE_SIZE * 0.65);
    } else {
      const b = (t - 0.72) / 0.28;
      dropY = Math.sin(b * Math.PI) * 0.1;
    }
  }

  const t = elapsed + h.phaseOffset;
  const isMoving = agent && (agent.state === 'walking' || agent.state === 'relocating');
  const isNapping = agent && agent.state === 'napping';
  const isInteracting = agent && agent.state === 'interacting';
  const saluteBounce = agent && agent.saluteHop > 0 ? Math.sin(agent.saluteHop * Math.PI) * 0.34 : 0;

  // Reset scale cleanly preserving Evolution Stage stature!
  const sBase = h.baseScale;
  h.bodyGroup.scale.set(sBase, sBase, sBase);
  h.bodyGroup.rotation.set(0, 0, 0);
  h.headGroup.rotation.set(0, 0, 0);

  if (h.monsterId === 'cave_slime') {
    // Elastic squash-and-stretch Cave Slime hops!
    const hopFreq = isMoving ? 2.1 : 3.0;
    const phase = isMoving && agent ? agent.walkCycle * hopFreq : t * hopFreq;
    const bounce = isNapping ? 0 : Math.abs(Math.sin(phase));
    const amp = isMoving ? 0.36 : 0.14;
    h.bodyGroup.position.y = h.baseY + dropY + bounce * amp + saluteBounce;
    const stretch = isNapping ? 0.76 : 1 + bounce * (isMoving ? 0.28 : 0.15);
    const squash = isNapping ? 1.18 : 1 - bounce * (isMoving ? 0.18 : 0.11);
    h.bodyGroup.scale.set(squash * sBase, stretch * sBase, squash * sBase);
    h.headGroup.rotation.y = Math.sin(t * 1.8) * 0.18;
  } else if (h.monsterId === 'cave_spiderling') {
    // 6-Leg Alternating Tripod Skitter!
    const skitterPhase = isMoving && agent ? agent.walkCycle * 3.4 : t * 2.2;
    const skitterAmp = isMoving ? 0.42 : 0.06;
    h.spiderLegs.forEach((leg, idx) => {
      const side = idx < 3 ? -1 : 1;
      const tripod = idx % 2 === 0 ? 1 : -1;
      leg.rotation.z = side * Math.sin(skitterPhase * tripod + idx) * skitterAmp;
      leg.rotation.x = Math.cos(skitterPhase * tripod + idx) * skitterAmp * 0.6;
    });
    h.bodyGroup.position.y =
      h.baseY + dropY + (isNapping ? -0.1 : Math.abs(Math.sin(skitterPhase)) * (isMoving ? 0.07 : 0.02)) + saluteBounce;
    h.headGroup.rotation.y = Math.sin(t * 2.8) * 0.22;
  } else {
    // Articulated Biped / Quadruped Locomotion, Prop Swings & Personality Stances!
    const stride = isMoving && agent ? Math.sin(agent.walkCycle * 1.9) : 0;
    const strideAbs = Math.abs(stride);

    if (h.leftLeg && h.rightLeg) {
      h.leftLeg.rotation.x = isMoving ? stride * 0.72 : 0;
      h.rightLeg.rotation.x = isMoving ? -stride * 0.72 : 0;
    }
    if (h.leftArm) {
      h.leftArm.rotation.x = isMoving
        ? -stride * 0.62
        : isInteracting && agent?.targetPropId === 'campfire'
          ? -0.75 + Math.sin(t * 5) * 0.12
          : Math.sin(t * 2.4) * 0.08;
    }
    if (h.rightArm) {
      const swingKick = agent && agent.swingAnim > 0 ? Math.sin(agent.swingAnim * Math.PI) * -1.35 : 0;
      h.rightArm.rotation.x =
        swingKick !== 0
          ? swingKick
          : isMoving
            ? stride * 0.55
            : isInteracting && agent?.targetPropId === 'campfire'
              ? -0.75 + Math.cos(t * 5) * 0.12
              : Math.sin(t * 2.8) * 0.12;
    }

    // Body posture: Goblin hunched scamper, Napping cozy crouch, Greeting hop!
    const bobAmp = isMoving ? 0.09 : h.personalityId === 'reckless' ? 0.045 : 0.025;
    const bobY = isNapping
      ? -0.22
      : isMoving
        ? strideAbs * bobAmp
        : Math.sin(t * 3.0) * bobAmp;
    h.bodyGroup.position.y = h.baseY + dropY + bobY + saluteBounce;
    h.bodyGroup.rotation.x = isNapping
      ? 0.35
      : isMoving
        ? h.monsterId === 'goblin'
          ? 0.22
          : 0.1
        : 0;
    h.bodyGroup.rotation.z = isMoving ? stride * 0.08 : 0;

    // Expressive smooth head glances
    h.headGroup.rotation.y = isMoving
      ? Math.sin(t * 2.1) * 0.14
      : isNapping
        ? 0
        : Math.sin(t * 1.45) * (h.personalityId === 'greedy' ? 0.42 : 0.24);
    h.headGroup.rotation.x = isNapping ? 0.35 : 0;
  }

  if (h.orbGroup) {
    h.orbGroup.rotation.y += dt * 1.9;
  }
}

// ===========================================================================
// 2. 3D PLACED STRUCTURE BUILDER (4 WALLS/BUFF PROPS + 6 TRAPS)
// ===========================================================================
export function buildStructureMesh3D(
  struct: PlacedStructure,
  themeId: DungeonThemeId,
  enableShadows: boolean,
  occupant?: CapturedPrisoner | null,
): AnimatedStructureHandle {
  const disposables: Array<{ dispose: () => void }> = [];
  const theme = getThemeDef(themeId);
  const root = new THREE.Group();
  const world = gridToWorld(struct.col, struct.row);
  root.position.set(world.x, 0.035, world.z);
  root.rotation.y = -struct.rotation * (Math.PI / 2);

  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const stoneMat = makeMat(disposables, {
    color: theme.tileLightHex,
    roughness: 0.78,
    metalness: 0.14,
  });
  const deepStoneMat = makeMat(disposables, {
    color: theme.wallHex,
    roughness: 0.82,
    metalness: 0.18,
  });
  const ironMat = makeMat(disposables, {
    color: '#475569',
    roughness: 0.35,
    metalness: 0.8,
  });
  const goldMat = makeMat(disposables, {
    color: '#C89B3C',
    roughness: 0.3,
    metalness: 0.85,
  });

  let flameParts: AnimatedStructureHandle['flameParts'];
  let spinPart: THREE.Object3D | undefined;
  let pulseMat: THREE.MeshStandardMaterial | undefined;
  let bubbleMeshes: THREE.Mesh[] | undefined;
  let prisonerGroup: THREE.Group | undefined;
  let prisonerArm: THREE.Group | undefined;
  let prisonerJob: CapturedPrisoner['job'] | undefined;
  let proxyHeight = 1.05;

  if (struct.itemId === 'basalt_wall' || struct.itemId === 'barbed_wall') {
    const h = 1.04;
    const base = new THREE.Mesh(
      trackGeo(disposables, new THREE.BoxGeometry(TILE_SIZE * 0.94, h, TILE_SIZE * 0.94)),
      stoneMat,
    );
    base.position.y = h / 2;
    base.castShadow = enableShadows;
    base.receiveShadow = enableShadows;
    bodyGroup.add(base);

    const cap = new THREE.Mesh(
      trackGeo(disposables, new THREE.BoxGeometry(TILE_SIZE * 0.98, 0.14, TILE_SIZE * 0.98)),
      deepStoneMat,
    );
    cap.position.y = h + 0.05;
    cap.castShadow = enableShadows;
    bodyGroup.add(cap);

    const trim = new THREE.Mesh(
      trackGeo(disposables, new THREE.BoxGeometry(TILE_SIZE * 0.82, 0.05, TILE_SIZE * 0.82)),
      struct.itemId === 'barbed_wall' ? ironMat : stoneMat,
    );
    trim.position.y = h + 0.135;
    bodyGroup.add(trim);

    const studGeo = trackGeo(disposables, new THREE.BoxGeometry(0.11, 0.05, 0.11));
    for (const sx of [-0.38, 0.38]) {
      for (const sz of [-0.38, 0.38]) {
        const stud = new THREE.Mesh(studGeo, ironMat);
        stud.position.set(sx, h + 0.14, sz);
        bodyGroup.add(stud);
      }
    }

    if (struct.itemId === 'barbed_wall') {
      const band = new THREE.Mesh(
        trackGeo(disposables, new THREE.BoxGeometry(TILE_SIZE * 0.98, 0.16, TILE_SIZE * 0.98)),
        ironMat,
      );
      band.position.y = 0.52;
      bodyGroup.add(band);

      const barbGeo = trackGeo(disposables, new THREE.ConeGeometry(0.06, 0.22, 4));
      const barbMat = makeMat(disposables, {
        color: '#CBD5E1',
        metalness: 0.88,
        roughness: 0.24,
      });
      for (const side of [-1, 1]) {
        for (const offset of [-0.3, 0.3]) {
          const b1 = new THREE.Mesh(barbGeo, barbMat);
          b1.position.set(side * (TILE_SIZE * 0.5), 0.52, offset);
          b1.rotation.z = -side * (Math.PI / 2);
          bodyGroup.add(b1);

          const b2 = new THREE.Mesh(barbGeo, barbMat);
          b2.position.set(offset, 0.52, side * (TILE_SIZE * 0.5));
          b2.rotation.x = side * (Math.PI / 2);
          bodyGroup.add(b2);
        }
      }
    }
  } else if (struct.itemId === 'torch_brazier') {
    const plinth = new THREE.Mesh(
      trackGeo(disposables, new THREE.CylinderGeometry(0.28, 0.38, 0.52, 6)),
      deepStoneMat,
    );
    plinth.position.y = 0.26;
    plinth.castShadow = enableShadows;
    bodyGroup.add(plinth);

    const bowl = new THREE.Mesh(
      trackGeo(disposables, new THREE.BoxGeometry(0.56, 0.18, 0.56)),
      ironMat,
    );
    bowl.position.y = 0.58;
    bodyGroup.add(bowl);

    const goldRing = new THREE.Mesh(
      trackGeo(disposables, new THREE.BoxGeometry(0.6, 0.06, 0.6)),
      goldMat,
    );
    goldRing.position.y = 0.67;
    bodyGroup.add(goldRing);

    const fRed = makeMat(disposables, {
      color: '#DC2626',
      emissive: theme.flameHex,
      emissiveIntensity: 1.25,
      transparent: true,
      opacity: 0.9,
    });
    const fOrg = makeMat(disposables, {
      color: theme.flameHex,
      emissive: theme.flameHex,
      emissiveIntensity: 1.45,
    });
    const fTip = makeMat(disposables, {
      color: '#FBBF24',
      emissive: '#F59E0B',
      emissiveIntensity: 1.55,
    });

    const outer = new THREE.Mesh(trackGeo(disposables, new THREE.BoxGeometry(0.32, 0.42, 0.32)), fRed);
    outer.position.y = 0.88;
    outer.rotation.y = Math.PI / 4;
    bodyGroup.add(outer);

    const inner = new THREE.Mesh(trackGeo(disposables, new THREE.BoxGeometry(0.22, 0.34, 0.22)), fOrg);
    inner.position.y = 0.94;
    bodyGroup.add(inner);

    const tip = new THREE.Mesh(trackGeo(disposables, new THREE.BoxGeometry(0.12, 0.22, 0.12)), fTip);
    tip.position.y = 1.1;
    bodyGroup.add(tip);
    flameParts = { outer, inner, tip };

    const auraMat = new THREE.MeshBasicMaterial({
      color: '#FBBF24',
      transparent: true,
      opacity: 0.24,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    disposables.push(auraMat);
    const auraRing = new THREE.Mesh(
      trackGeo(disposables, new THREE.RingGeometry(0.46, 0.54, 24)),
      auraMat,
    );
    auraRing.rotation.x = -Math.PI / 2;
    auraRing.position.y = 0.02;
    bodyGroup.add(auraRing);
  } else if (struct.itemId === 'soul_banner') {
    const base = new THREE.Mesh(
      trackGeo(disposables, new THREE.BoxGeometry(0.54, 0.2, 0.54)),
      deepStoneMat,
    );
    base.position.y = 0.1;
    bodyGroup.add(base);

    const pole = new THREE.Mesh(
      trackGeo(disposables, new THREE.BoxGeometry(0.12, 1.5, 0.12)),
      ironMat,
    );
    pole.position.y = 0.85;
    pole.castShadow = enableShadows;
    bodyGroup.add(pole);

    const cross = new THREE.Mesh(
      trackGeo(disposables, new THREE.BoxGeometry(0.68, 0.09, 0.09)),
      goldMat,
    );
    cross.position.y = 1.42;
    bodyGroup.add(cross);

    const cloth = new THREE.Mesh(
      trackGeo(disposables, new THREE.BoxGeometry(0.54, 0.72, 0.05)),
      makeMat(disposables, { color: '#4C1D95', roughness: 0.72 }),
    );
    cloth.position.set(0, 1.02, 0.05);
    bodyGroup.add(cloth);

    const skullMat = makeMat(disposables, {
      color: '#E879F9',
      emissive: '#8B5CF6',
      emissiveIntensity: 1.45,
    });
    const skull = new THREE.Mesh(trackGeo(disposables, new THREE.OctahedronGeometry(0.18, 0)), skullMat);
    skull.position.y = 1.66;
    bodyGroup.add(skull);
    pulseMat = skullMat;
    proxyHeight = 1.6;
  } else if (struct.itemId === 'floor_spikes') {
    proxyHeight = 0.35;
    const plate = new THREE.Mesh(
      trackGeo(disposables, new THREE.BoxGeometry(TILE_SIZE * 0.88, 0.07, TILE_SIZE * 0.88)),
      deepStoneMat,
    );
    plate.position.y = 0.035;
    plate.receiveShadow = enableShadows;
    bodyGroup.add(plate);

    const spikeGeo = trackGeo(disposables, new THREE.ConeGeometry(0.065, 0.24, 4));
    const spikeMat = makeMat(disposables, {
      color: '#CBD5E1',
      metalness: 0.88,
      roughness: 0.22,
    });
    for (const sx of [-0.3, 0, 0.3]) {
      for (const sz of [-0.3, 0, 0.3]) {
        const sp = new THREE.Mesh(spikeGeo, spikeMat);
        sp.position.set(sx, 0.16, sz);
        sp.castShadow = enableShadows;
        bodyGroup.add(sp);
      }
    }
  } else if (struct.itemId === 'sticky_tar_pit') {
    proxyHeight = 0.3;
    const rim = new THREE.Mesh(
      trackGeo(disposables, new THREE.BoxGeometry(TILE_SIZE * 0.9, 0.06, TILE_SIZE * 0.9)),
      deepStoneMat,
    );
    rim.position.y = 0.03;
    bodyGroup.add(rim);

    const tarMat = makeMat(disposables, {
      color: '#0D0E14',
      roughness: 0.12,
      metalness: 0.35,
    });
    const pool = new THREE.Mesh(
      trackGeo(disposables, new THREE.BoxGeometry(TILE_SIZE * 0.78, 0.07, TILE_SIZE * 0.78)),
      tarMat,
    );
    pool.position.y = 0.04;
    bodyGroup.add(pool);

    bubbleMeshes = [];
    const bGeo = trackGeo(disposables, new THREE.SphereGeometry(0.08, 8, 6));
    for (const [bx, bz] of [[-0.18, -0.15], [0.2, 0.12], [-0.06, 0.22]]) {
      const b = new THREE.Mesh(bGeo, tarMat);
      b.position.set(bx, 0.08, bz);
      bodyGroup.add(b);
      bubbleMeshes.push(b);
    }
  } else if (struct.itemId === 'dart_wall') {
    const body = new THREE.Mesh(
      trackGeo(disposables, new THREE.BoxGeometry(TILE_SIZE * 0.94, 1.02, TILE_SIZE * 0.94)),
      stoneMat,
    );
    body.position.y = 0.51;
    body.castShadow = enableShadows;
    bodyGroup.add(body);

    const cap = new THREE.Mesh(
      trackGeo(disposables, new THREE.BoxGeometry(TILE_SIZE * 0.98, 0.14, TILE_SIZE * 0.98)),
      deepStoneMat,
    );
    cap.position.y = 1.07;
    bodyGroup.add(cap);

    const brassFrame = new THREE.Mesh(
      trackGeo(disposables, new THREE.BoxGeometry(0.54, 0.26, 0.12)),
      goldMat,
    );
    brassFrame.position.set(0, 0.58, -TILE_SIZE * 0.46);
    bodyGroup.add(brassFrame);

    const slit = new THREE.Mesh(
      trackGeo(disposables, new THREE.BoxGeometry(0.36, 0.1, 0.14)),
      makeMat(disposables, { color: '#07080D', roughness: 0.9 }),
    );
    slit.position.set(0, 0.58, -TILE_SIZE * 0.47);
    bodyGroup.add(slit);
  } else if (struct.itemId === 'flame_jet') {
    proxyHeight = 0.35;
    const grate = new THREE.Mesh(
      trackGeo(disposables, new THREE.BoxGeometry(TILE_SIZE * 0.88, 0.08, TILE_SIZE * 0.88)),
      ironMat,
    );
    grate.position.y = 0.04;
    bodyGroup.add(grate);

    pulseMat = makeMat(disposables, {
      color: '#F97316',
      emissive: '#EA580C',
      emissiveIntensity: 1.3,
    });
    const emberCore = new THREE.Mesh(
      trackGeo(disposables, new THREE.BoxGeometry(TILE_SIZE * 0.64, 0.09, TILE_SIZE * 0.64)),
      pulseMat,
    );
    emberCore.position.y = 0.045;
    bodyGroup.add(emberCore);
  } else if (struct.itemId === 'frost_rune') {
    proxyHeight = 0.3;
    const slab = new THREE.Mesh(
      trackGeo(disposables, new THREE.BoxGeometry(TILE_SIZE * 0.88, 0.06, TILE_SIZE * 0.88)),
      stoneMat,
    );
    slab.position.y = 0.03;
    bodyGroup.add(slab);

    pulseMat = makeMat(disposables, {
      color: '#38BDF8',
      emissive: '#0EA5E9',
      emissiveIntensity: 1.35,
    });
    const sigil = new THREE.Mesh(
      trackGeo(disposables, new THREE.RingGeometry(0.24, 0.34, 6)),
      pulseMat,
    );
    sigil.rotation.x = -Math.PI / 2;
    sigil.position.y = 0.07;
    bodyGroup.add(sigil);
  } else if (struct.itemId === 'dungeon_prison_cell') {
    // 1x1 Dark-Iron Barred Holding Cage with Amethyst Containment Runes & Overhead Lantern!
    proxyHeight = 1.48;
    const cageFloor = new THREE.Mesh(
      trackGeo(disposables, new THREE.BoxGeometry(TILE_SIZE * 0.94, 0.1, TILE_SIZE * 0.94)),
      deepStoneMat,
    );
    cageFloor.position.y = 0.05;
    cageFloor.receiveShadow = enableShadows;
    bodyGroup.add(cageFloor);

    const cageRoof = new THREE.Mesh(
      trackGeo(disposables, new THREE.BoxGeometry(TILE_SIZE * 0.96, 0.12, TILE_SIZE * 0.96)),
      ironMat,
    );
    cageRoof.position.y = 1.38;
    cageRoof.castShadow = enableShadows;
    bodyGroup.add(cageRoof);

    const cornerGeo = trackGeo(disposables, new THREE.BoxGeometry(0.11, 1.34, 0.11));
    const barGeo = trackGeo(disposables, new THREE.BoxGeometry(0.045, 1.28, 0.045));
    const half = TILE_SIZE * 0.43;

    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const post = new THREE.Mesh(cornerGeo, ironMat);
        post.position.set(sx * half, 0.72, sz * half);
        post.castShadow = enableShadows;
        bodyGroup.add(post);
      }
    }
    for (const offset of [-0.22, 0, 0.22]) {
      for (const side of [-1, 1]) {
        const bFB = new THREE.Mesh(barGeo, ironMat);
        bFB.position.set(offset, 0.72, side * half);
        bodyGroup.add(bFB);
        const bLR = new THREE.Mesh(barGeo, ironMat);
        bLR.position.set(side * half, 0.72, offset);
        bodyGroup.add(bLR);
      }
    }

    // Glowing Amethyst Containment Rune Ring on Cage Floor
    pulseMat = makeMat(disposables, {
      color: '#C084FC',
      emissive: '#9333EA',
      emissiveIntensity: 1.35,
    });
    const rune = new THREE.Mesh(
      trackGeo(disposables, new THREE.RingGeometry(0.32, 0.42, 8)),
      pulseMat,
    );
    rune.rotation.x = -Math.PI / 2;
    rune.position.y = 0.115;
    bodyGroup.add(rune);

    // Overhead Lantern
    const lanternMat = makeMat(disposables, {
      color: '#FBBF24',
      emissive: '#F59E0B',
      emissiveIntensity: 1.5,
    });
    const lantern = new THREE.Mesh(
      trackGeo(disposables, new THREE.BoxGeometry(0.16, 0.2, 0.16)),
      lanternMat,
    );
    lantern.position.set(0, 1.24, 0);
    bodyGroup.add(lantern);

    // Render the EXACT Captured Adventurer visibly inside the cell when occupied!
    if (occupant) {
      const pProf = occupant.profile;
      prisonerJob = occupant.job;
      prisonerGroup = new THREE.Group();
      prisonerGroup.position.set(0, 0.11, 0);
      prisonerGroup.scale.setScalar(0.68);
      bodyGroup.add(prisonerGroup);

      const pPrimary = makeMat(disposables, { color: pProf.wardrobe.primaryHex, roughness: 0.65 });
      const pSkin = makeMat(disposables, { color: pProf.wardrobe.skinHex, roughness: 0.72 });
      const pTrim = makeMat(disposables, { color: pProf.wardrobe.trimHex, roughness: 0.35, metalness: 0.7 });

      const legs = new THREE.Mesh(trackGeo(disposables, new THREE.BoxGeometry(0.32, 0.4, 0.22)), deepStoneMat);
      legs.position.y = 0.2;
      prisonerGroup.add(legs);

      const torso = new THREE.Mesh(trackGeo(disposables, new THREE.BoxGeometry(0.46, 0.5, 0.28)), pPrimary);
      torso.position.y = 0.64;
      prisonerGroup.add(torso);

      const head = new THREE.Mesh(trackGeo(disposables, new THREE.BoxGeometry(0.36, 0.36, 0.36)), pSkin);
      head.position.y = 1.08;
      prisonerGroup.add(head);

      const helmBand = new THREE.Mesh(trackGeo(disposables, new THREE.BoxGeometry(0.4, 0.12, 0.4)), pTrim);
      helmBand.position.y = 1.24;
      prisonerGroup.add(helmBand);

      prisonerArm = new THREE.Group();
      prisonerArm.position.set(0.3, 0.82, 0);
      prisonerGroup.add(prisonerArm);
      const armMesh = new THREE.Mesh(trackGeo(disposables, new THREE.BoxGeometry(0.14, 0.38, 0.14)), pPrimary);
      armMesh.position.y = -0.16;
      prisonerArm.add(armMesh);

      if (occupant.job === 'miner') {
        // Tiny mining pickaxe!
        const handle = new THREE.Mesh(trackGeo(disposables, new THREE.BoxGeometry(0.06, 0.42, 0.06)), goldMat);
        handle.position.set(0, -0.32, 0.18);
        handle.rotation.x = Math.PI * 0.42;
        prisonerArm.add(handle);
        const pickHead = new THREE.Mesh(trackGeo(disposables, new THREE.BoxGeometry(0.32, 0.07, 0.07)), ironMat);
        pickHead.position.set(0, -0.26, 0.36);
        prisonerArm.add(pickHead);
      } else if (occupant.job === 'siphoner') {
        // Floating arcane siphon crystal
        const orb = new THREE.Mesh(trackGeo(disposables, new THREE.OctahedronGeometry(0.12, 0)), pulseMat);
        orb.position.set(0, -0.22, 0.24);
        prisonerArm.add(orb);
      }
    }
  } else if (struct.itemId === 'void_sawblade') {
    proxyHeight = 0.42;
    const trackBox = new THREE.Mesh(
      trackGeo(disposables, new THREE.BoxGeometry(TILE_SIZE * 0.9, 0.08, TILE_SIZE * 0.4)),
      deepStoneMat,
    );
    trackBox.position.y = 0.04;
    bodyGroup.add(trackBox);

    const blade = new THREE.Mesh(
      trackGeo(disposables, new THREE.CylinderGeometry(0.32, 0.32, 0.05, 8)),
      makeMat(disposables, {
        color: '#CBD5E1',
        emissive: '#9333EA',
        emissiveIntensity: 0.45,
        metalness: 0.9,
        roughness: 0.2,
      }),
    );
    blade.rotation.x = Math.PI / 2;
    blade.position.y = 0.22;
    bodyGroup.add(blade);
    spinPart = blade;
  }

  const proxyMat = new THREE.MeshBasicMaterial({ visible: false });
  disposables.push(proxyMat);
  const raycastTarget = new THREE.Mesh(
    trackGeo(disposables, new THREE.BoxGeometry(TILE_SIZE * 0.94, proxyHeight, TILE_SIZE * 0.94)),
    proxyMat,
  );
  raycastTarget.position.y = proxyHeight / 2;
  raycastTarget.userData = {
    kind: 'structure',
    entityId: struct.id,
    col: struct.col,
    row: struct.row,
  };
  root.add(raycastTarget);

  return {
    id: struct.id,
    col: struct.col,
    row: struct.row,
    itemId: struct.itemId,
    root,
    bodyGroup,
    dropElapsed: 0,
    phaseOffset: (struct.col * 1.3 + struct.row * 2.1) % 6.28,
    flameParts,
    spinPart,
    pulseMat,
    bubbleMeshes,
    prisonerGroup,
    prisonerArm,
    prisonerJob,
    raycastTarget,
    disposables,
  };
}

export function animateStructureHandle(
  h: AnimatedStructureHandle,
  dt: number,
  elapsed: number,
  isBattery: boolean,
): void {
  if (h.dropElapsed < 0.22) {
    h.dropElapsed = Math.min(0.22, h.dropElapsed + dt);
    const t = h.dropElapsed / 0.22;
    if (t < 0.72) {
      const f = t / 0.72;
      h.bodyGroup.position.y = (1 - f * f) * (TILE_SIZE * 0.55);
    } else {
      const b = (t - 0.72) / 0.28;
      h.bodyGroup.position.y = Math.sin(b * Math.PI) * 0.06;
    }
  } else {
    h.bodyGroup.position.y = 0;
  }

  if (h.flameParts) {
    const speed = isBattery ? 0.35 : 1.0;
    const t = elapsed * speed + h.phaseOffset;
    const f1 = Math.sin(t * 9.0);
    const f2 = Math.cos(t * 13.5);
    const fl = 0.5 + f1 * 0.26 + f2 * 0.16;
    h.flameParts.outer.scale.set(0.92 + f1 * 0.07, 0.88 + fl * 0.3, 0.92 - f2 * 0.07);
    h.flameParts.inner.scale.set(0.9 + f2 * 0.08, 0.86 + fl * 0.36, 0.9 + f1 * 0.08);
    h.flameParts.tip.scale.setScalar(0.84 + fl * 0.34);
  }
  if (h.spinPart) {
    h.spinPart.rotation.y += dt * 7.5;
  }
  if (h.pulseMat) {
    h.pulseMat.emissiveIntensity = 1.15 + Math.sin(elapsed * 3.5 + h.phaseOffset) * 0.35;
  }
  if (h.bubbleMeshes) {
    h.bubbleMeshes.forEach((b, idx) => {
      const s = 0.65 + 0.5 * Math.sin(elapsed * 2.2 + h.phaseOffset + idx * 1.8);
      b.scale.setScalar(Math.max(0.25, s));
    });
  }
  if (h.prisonerGroup) {
    const t = elapsed + h.phaseOffset;
    if (h.prisonerJob === 'miner' && h.prisonerArm) {
      // Rhythmic pickaxe mining swing!
      h.prisonerArm.rotation.x = -0.35 - Math.abs(Math.sin(t * 4.4)) * 1.15;
      h.prisonerGroup.position.x = 0;
      h.prisonerGroup.rotation.y = Math.sin(t * 0.8) * 0.4;
    } else if (h.prisonerJob === 'siphoner' && h.prisonerArm) {
      h.prisonerArm.rotation.x = -0.85 + Math.sin(t * 3.0) * 0.2;
      h.prisonerGroup.rotation.y = t * 0.6;
    } else {
      // Pacing inside cell!
      h.prisonerGroup.position.x = Math.sin(t * 1.2) * 0.14;
      h.prisonerGroup.rotation.y = Math.cos(t * 1.2) > 0 ? Math.PI / 2 : -Math.PI / 2;
    }
  }
}

// ===========================================================================
// 3. LIVE DOTTED ROUTE PATH PREVIEW (ENTRANCE TUNNEL -> CORE GROTTO)
// ===========================================================================
export function createRoutePathPreview(): RoutePathHandle {
  const group = new THREE.Group();
  const MAX_NODES = 160;
  const nodeGeo = new THREE.OctahedronGeometry(0.095, 0);
  nodeGeo.scale(1, 0.42, 1);

  const nodeMat = new THREE.MeshBasicMaterial({
    color: '#FBBF24',
    transparent: true,
    opacity: 0.85,
    depthWrite: false,
  });

  const instanced = new THREE.InstancedMesh(nodeGeo, nodeMat, MAX_NODES);
  instanced.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  instanced.frustumCulled = false;
  group.add(instanced);

  const colorGold = new THREE.Color('#FBBF24');
  const colorAmethyst = new THREE.Color('#E879F9');
  const scratchColor = new THREE.Color();
  const scratchPos = new THREE.Vector3();
  const scratchQuat = new THREE.Quaternion();
  const scratchScale = new THREE.Vector3();
  const scratchMat4 = new THREE.Matrix4();

  let samples: Array<{ x: number; z: number; progress: number }> = [];

  const updatePath = (path: GridCoord[] | null) => {
    samples = [];
    if (!path || path.length < 2) return;

    const worldPts = path.map((p) => gridToWorld(p.col, p.row));
    const segments = worldPts.length - 1;
    const dotsPerTile = 3;
    const totalDots = Math.min(MAX_NODES, segments * dotsPerTile);

    for (let i = 0; i < totalDots; i++) {
      const u = i / Math.max(1, totalDots - 1);
      const segFloat = u * segments;
      const segIdx = Math.min(segments - 1, Math.floor(segFloat));
      const localT = segFloat - segIdx;
      const a = worldPts[segIdx];
      const b = worldPts[segIdx + 1];
      samples.push({
        x: a.x + (b.x - a.x) * localT,
        z: a.z + (b.z - a.z) * localT,
        progress: u,
      });
    }
  };

  const animate = (elapsedTime: number, visibilityAlpha: number) => {
    const visible = visibilityAlpha > 0.02 && samples.length > 0;
    group.visible = visible;
    if (!visible) return;

    nodeMat.opacity = visibilityAlpha * 0.86;

    for (let i = 0; i < MAX_NODES; i++) {
      if (i >= samples.length) {
        scratchPos.set(0, -10, 0);
        scratchScale.setScalar(0);
        scratchMat4.compose(scratchPos, scratchQuat, scratchScale);
        instanced.setMatrixAt(i, scratchMat4);
        continue;
      }
      const s = samples[i];
      const wave = 0.5 + 0.5 * Math.sin(s.progress * 22 - elapsedTime * 5.2);
      const scale = 0.76 + wave * 0.48;
      scratchPos.set(s.x, 0.12 + wave * 0.035, s.z);
      scratchQuat.setFromAxisAngle(
        THREE.Object3D.DEFAULT_UP,
        elapsedTime * 1.4 + s.progress * 4,
      );
      scratchScale.setScalar(scale);
      scratchMat4.compose(scratchPos, scratchQuat, scratchScale);
      instanced.setMatrixAt(i, scratchMat4);

      scratchColor.lerpColors(colorAmethyst, colorGold, 0.35 + wave * 0.65);
      instanced.setColorAt(i, scratchColor);
    }
    instanced.instanceMatrix.needsUpdate = true;
    if (instanced.instanceColor) instanced.instanceColor.needsUpdate = true;
  };

  return {
    group,
    updatePath,
    animate,
    dispose: () => {
      nodeGeo.dispose();
      nodeMat.dispose();
    },
  };
}

// ===========================================================================
// 4. LIVE PLACEMENT GHOST PREVIEW (GREEN/RED + AURA RING + DART ARROW)
// ===========================================================================
export function createPlacementGhost(): PlacementGhostHandle {
  const group = new THREE.Group();
  group.visible = false;

  const boxGeo = new THREE.BoxGeometry(TILE_SIZE * 0.92, 0.96, TILE_SIZE * 0.92);
  const boxMat = new THREE.MeshBasicMaterial({
    color: '#10B981',
    transparent: true,
    opacity: 0.32,
    depthWrite: false,
  });
  const ghostBox = new THREE.Mesh(boxGeo, boxMat);
  ghostBox.position.y = 0.48;
  group.add(ghostBox);

  const edgeGeo = new THREE.EdgesGeometry(boxGeo);
  const edgeMat = new THREE.LineBasicMaterial({
    color: '#34D399',
    transparent: true,
    opacity: 0.92,
  });
  const ghostEdges = new THREE.LineSegments(edgeGeo, edgeMat);
  ghostEdges.position.y = 0.48;
  group.add(ghostEdges);

  const arrowGroup = new THREE.Group();
  const arrowShaftGeo = new THREE.BoxGeometry(0.14, 0.04, 0.72);
  const arrowHeadGeo = new THREE.ConeGeometry(0.22, 0.34, 4);
  const arrowMat = new THREE.MeshBasicMaterial({
    color: '#FBBF24',
    transparent: true,
    opacity: 0.9,
    depthWrite: false,
  });
  const shaft = new THREE.Mesh(arrowShaftGeo, arrowMat);
  shaft.position.set(0, 0.16, -TILE_SIZE * 0.82);
  arrowGroup.add(shaft);
  const head = new THREE.Mesh(arrowHeadGeo, arrowMat);
  head.rotation.x = -Math.PI / 2;
  head.position.set(0, 0.16, -TILE_SIZE * 1.24);
  arrowGroup.add(head);
  group.add(arrowGroup);

  const auraGeo = new THREE.RingGeometry(0.95, 1.0, 48);
  const auraMat = new THREE.MeshBasicMaterial({
    color: '#FBBF24',
    transparent: true,
    opacity: 0.55,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const auraRing = new THREE.Mesh(auraGeo, auraMat);
  auraRing.rotation.x = -Math.PI / 2;
  auraRing.position.y = 0.09;
  group.add(auraRing);

  return {
    group,
    update: ({
      visible,
      col,
      row,
      valid,
      solid,
      rotatable,
      rotation,
      auraRadiusTiles,
      elapsedTime,
    }) => {
      group.visible = visible;
      if (!visible) return;
      const world = gridToWorld(col, row);
      group.position.set(world.x, 0.04, world.z);

      const heightScale = solid ? 1.0 : 0.22;
      ghostBox.scale.set(1, heightScale, 1);
      ghostBox.position.y = 0.48 * heightScale;
      ghostEdges.scale.set(1, heightScale, 1);
      ghostEdges.position.y = 0.48 * heightScale;

      const pulse = 0.5 + 0.5 * Math.sin(elapsedTime * 5.2);
      if (valid) {
        boxMat.color.set('#10B981');
        edgeMat.color.set('#34D399');
        boxMat.opacity = 0.24 + pulse * 0.14;
      } else {
        boxMat.color.set('#EF4444');
        edgeMat.color.set('#F87171');
        boxMat.opacity = 0.34 + pulse * 0.18;
      }

      arrowGroup.visible = rotatable;
      if (rotatable) {
        arrowGroup.rotation.y = -rotation * (Math.PI / 2);
      }

      auraRing.visible = auraRadiusTiles > 0;
      if (auraRadiusTiles > 0) {
        const radius = auraRadiusTiles * TILE_SIZE;
        auraRing.scale.setScalar(radius);
        auraMat.opacity = 0.35 + pulse * 0.25;
      }
    },
    dispose: () => {
      boxGeo.dispose();
      boxMat.dispose();
      edgeGeo.dispose();
      edgeMat.dispose();
      arrowShaftGeo.dispose();
      arrowHeadGeo.dispose();
      arrowMat.dispose();
      auraGeo.dispose();
      auraMat.dispose();
    },
  };
}

// ===========================================================================
// 5. CORE LEVEL 1-6 3D VISUAL EVOLUTION SYNC
// ===========================================================================
export interface CoreEvolutionHandle {
  group: THREE.Group;
  syncLevel: (level: number) => void;
  animate: (dt: number, elapsed: number) => void;
  dispose: () => void;
}

export function createCoreEvolutionAttachments(
  coreGroup: THREE.Group,
  coreOuterMesh: THREE.Mesh,
  coreInnerMesh: THREE.Mesh,
): CoreEvolutionHandle {
  const disposables: Array<{ dispose: () => void }> = [];
  const group = new THREE.Group();
  coreGroup.add(group);

  const goldMat = makeMat(disposables, {
    color: '#FBBF24',
    emissive: '#D97706',
    emissiveIntensity: 0.72,
    roughness: 0.22,
    metalness: 0.88,
  });
  const runeRingMat = makeMat(disposables, {
    color: '#2E1A47',
    emissive: '#8B5CF6',
    emissiveIntensity: 0.95,
    roughness: 0.3,
    metalness: 0.72,
  });
  const shardMat = makeMat(disposables, {
    color: '#C084FC',
    emissive: '#A855F7',
    emissiveIntensity: 1.35,
    roughness: 0.16,
    metalness: 0.25,
  });

  const lv2Crown = new THREE.Group();
  const spireGeo = trackGeo(disposables, new THREE.OctahedronGeometry(0.11, 0));
  spireGeo.scale(0.65, 1.8, 0.65);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const sp = new THREE.Mesh(spireGeo, goldMat);
    sp.position.set(Math.cos(a) * 0.46, -0.04, Math.sin(a) * 0.46);
    lv2Crown.add(sp);
  }
  group.add(lv2Crown);

  const lv3Ring = new THREE.Mesh(
    trackGeo(disposables, new THREE.TorusGeometry(0.78, 0.045, 6, 12)),
    runeRingMat,
  );
  lv3Ring.rotation.x = Math.PI / 2;
  group.add(lv3Ring);

  const lv4Ring = new THREE.Mesh(
    trackGeo(disposables, new THREE.TorusGeometry(0.94, 0.036, 6, 16)),
    goldMat,
  );
  lv4Ring.rotation.x = Math.PI / 3;
  group.add(lv4Ring);

  const lv5Shards = new THREE.Group();
  const obGeo = trackGeo(disposables, new THREE.BoxGeometry(0.12, 0.48, 0.12));
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const ob = new THREE.Mesh(obGeo, shardMat);
    ob.position.set(Math.cos(a) * 0.7, 0.14, Math.sin(a) * 0.7);
    lv5Shards.add(ob);
  }
  group.add(lv5Shards);

  const lv6Halo = new THREE.Mesh(
    trackGeo(disposables, new THREE.TorusGeometry(0.58, 0.048, 8, 24)),
    goldMat,
  );
  lv6Halo.rotation.x = Math.PI / 2;
  lv6Halo.position.y = 0.74;
  group.add(lv6Halo);

  const syncLevel = (level: number) => {
    const scaleBoost = 1 + (level - 1) * 0.085;
    coreOuterMesh.scale.setScalar(scaleBoost);
    coreInnerMesh.scale.setScalar(scaleBoost * 1.06);

    lv2Crown.visible = level >= 2;
    lv3Ring.visible = level >= 3;
    lv4Ring.visible = level >= 4;
    lv5Shards.visible = level >= 5;
    lv6Halo.visible = level >= 6;
  };

  syncLevel(1);

  return {
    group,
    syncLevel,
    animate: (dt, elapsed) => {
      if (lv2Crown.visible) lv2Crown.rotation.y -= dt * 0.55;
      if (lv3Ring.visible) {
        lv3Ring.rotation.z += dt * 0.75;
        lv3Ring.rotation.x = Math.PI / 2 + Math.sin(elapsed * 1.1) * 0.25;
      }
      if (lv4Ring.visible) {
        lv4Ring.rotation.z -= dt * 0.95;
        lv4Ring.rotation.y += dt * 0.4;
      }
      if (lv5Shards.visible) {
        lv5Shards.rotation.y += dt * 0.65;
        lv5Shards.position.y = Math.sin(elapsed * 2.4) * 0.06;
      }
      if (lv6Halo.visible) {
        lv6Halo.rotation.z -= dt * 1.2;
      }
    },
    dispose: () => {
      for (const d of disposables) d.dispose();
    },
  };
}
