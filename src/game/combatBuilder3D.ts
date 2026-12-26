import * as THREE from 'three';
import {
  ADVENTURER_RANK_SCALES,
  type AdventurerProfile,
} from './adventurerCatalog';
import type {
  LiveAdventurer,
  LiveCombatEffect,
  LiveProjectile,
} from './raidEngine';
import { getElementById } from './shopCatalog';

export interface AnimatedAdventurerHandle {
  id: string;
  profile: AdventurerProfile;
  root: THREE.Group;
  bodyGroup: THREE.Group;
  headGroup: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  weaponGroup: THREE.Group;
  orbGroup: THREE.Group | null;
  bastionShieldMesh: THREE.Mesh;
  iceBlockMesh: THREE.Mesh;
  burnEmbersGroup: THREE.Group;
  slowRingMesh: THREE.Mesh;
  targetRingMesh: THREE.Mesh;
  hpBarCanvas: HTMLCanvasElement;
  hpBarCtx: CanvasRenderingContext2D;
  hpBarTex: THREE.CanvasTexture;
  hpBarSprite: THREE.Sprite;
  lastHpRatio: number;
  barkSprite: THREE.Sprite;
  barkCanvas: HTMLCanvasElement;
  barkCtx: CanvasRenderingContext2D;
  barkTex: THREE.CanvasTexture;
  lastBarkText: string | null;
  hitFlashMats: THREE.MeshStandardMaterial[];
  deathElapsed: number;
  raycastTarget: THREE.Mesh;
  disposables: Array<{ dispose: () => void }>;
}

export interface CombatOverlayHandle {
  hpSprite: THREE.Sprite;
  hpCanvas: HTMLCanvasElement;
  hpCtx: CanvasRenderingContext2D;
  hpTex: THREE.CanvasTexture;
  lastHpKey: string;
  alertSprite: THREE.Sprite;
  rallyRing: THREE.Mesh;
  burnGroup: THREE.Group;
  slowRing: THREE.Mesh;
  curseHalo: THREE.Group;
  dispose: () => void;
}

export interface FloatingCombatTextItem {
  sprite: THREE.Sprite;
  material: THREE.SpriteMaterial;
  texture: THREE.CanvasTexture;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  elapsed: number;
  duration: number;
  baseScale: number;
  isCrit: boolean;
}

export interface CombatVfxManager {
  group: THREE.Group;
  syncProjectilesAndEffects: (
    projectiles: readonly LiveProjectile[],
    effects: readonly LiveCombatEffect[],
    dt: number,
    elapsed: number,
  ) => void;
  spawnFloatingText: (params: {
    x: number;
    y: number;
    z: number;
    text: string;
    colorHex: string;
    scale?: number;
    isCrit?: boolean;
  }) => void;
  clearAll: () => void;
  dispose: () => void;
}

function trackGeo<T extends THREE.BufferGeometry>(
  disposables: Array<{ dispose: () => void }>,
  geo: T,
): T {
  disposables.push(geo);
  return geo;
}

function makeMat(
  disposables: Array<{ dispose: () => void }>,
  params: THREE.MeshStandardMaterialParameters,
): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial(params);
  disposables.push(m);
  return m;
}

function drawUnitHpBar(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  hpRatio: number,
  badgeText: string,
  badgeHex: string,
  fillHex: string,
  shieldHits: number,
): void {
  ctx.clearRect(0, 0, width, height);

  // Dark pill container
  ctx.fillStyle = 'rgba(11, 12, 18, 0.88)';
  ctx.beginPath();
  ctx.roundRect(4, 14, width - 8, 28, 7);
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = badgeHex;
  ctx.stroke();

  // Rank/Level badge on left
  ctx.fillStyle = badgeHex;
  ctx.beginPath();
  ctx.roundRect(7, 17, 56, 22, 5);
  ctx.fill();

  ctx.font = 'bold 14px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#0B0C12';
  ctx.fillText(badgeText, 35, 29);

  // HP bar track
  const barX = 68;
  const barW = width - 78;
  ctx.fillStyle = '#1A1D2B';
  ctx.fillRect(barX, 20, barW, 16);

  const clamped = Math.max(0, Math.min(1, hpRatio));
  ctx.fillStyle = fillHex;
  ctx.fillRect(barX, 20, Math.round(barW * clamped), 16);

  if (shieldHits > 0) {
    ctx.strokeStyle = '#FEF08A';
    ctx.lineWidth = 3;
    ctx.strokeRect(barX, 20, barW, 16);
  }
}

// ===========================================================================
// 1. ARTICULATED BLOCKY 3D ADVENTURER BUILDER (ALL 4 CLASSES + RANK E-S GEAR)
// ===========================================================================
export function buildAdventurerMesh3D(
  profile: AdventurerProfile,
  enableShadows: boolean,
): AnimatedAdventurerHandle {
  const disposables: Array<{ dispose: () => void }> = [];
  const hitFlashMats: THREE.MeshStandardMaterial[] = [];

  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);
  bodyGroup.scale.setScalar(profile.modelScale);

  const w = profile.wardrobe;
  const rankScale = ADVENTURER_RANK_SCALES[profile.rank];
  const elDef = getElementById(profile.elementId);

  const skinMat = makeMat(disposables, { color: w.skinHex, roughness: 0.72 });
  const hairMat = makeMat(disposables, { color: w.hairHex, roughness: 0.76 });
  const primaryMat = makeMat(disposables, {
    color: w.primaryHex,
    roughness: profile.classId === 'tank' ? 0.35 : 0.62,
    metalness: profile.classId === 'tank' ? 0.65 : 0.25,
  });
  const secondaryMat = makeMat(disposables, {
    color: w.secondaryHex,
    roughness: 0.68,
    metalness: 0.2,
  });
  const trimMat = makeMat(disposables, {
    color: w.trimHex,
    roughness: 0.28,
    metalness: 0.78,
  });
  const steelMat = makeMat(disposables, {
    color: '#CBD5E1',
    roughness: 0.25,
    metalness: 0.85,
  });
  const woodMat = makeMat(disposables, { color: '#6B4423', roughness: 0.85 });
  const eyeMat = makeMat(disposables, {
    color: '#111827',
    roughness: 0.3,
  });
  hitFlashMats.push(primaryMat, secondaryMat, skinMat);

  // Legs (articulated hip pivots)
  const legGeo = trackGeo(disposables, new THREE.BoxGeometry(0.18, 0.42, 0.2));
  const bootGeo = trackGeo(disposables, new THREE.BoxGeometry(0.2, 0.14, 0.24));

  const leftLeg = new THREE.Group();
  leftLeg.position.set(-0.13, 0.42, 0);
  const lLegMesh = new THREE.Mesh(legGeo, secondaryMat);
  lLegMesh.position.y = -0.18;
  lLegMesh.castShadow = enableShadows;
  leftLeg.add(lLegMesh);
  const lBoot = new THREE.Mesh(bootGeo, trimMat);
  lBoot.position.set(0, -0.35, 0.02);
  leftLeg.add(lBoot);
  bodyGroup.add(leftLeg);

  const rightLeg = new THREE.Group();
  rightLeg.position.set(0.13, 0.42, 0);
  const rLegMesh = new THREE.Mesh(legGeo, secondaryMat);
  rLegMesh.position.y = -0.18;
  rLegMesh.castShadow = enableShadows;
  rightLeg.add(rLegMesh);
  const rBoot = new THREE.Mesh(bootGeo, trimMat);
  rBoot.position.set(0, -0.35, 0.02);
  rightLeg.add(rBoot);
  bodyGroup.add(rightLeg);

  // Torso (broad Tank chest, lithe Archer tunic, robed Mage coat, armored Fighter cuirass)
  const torsoW = profile.classId === 'tank' ? 0.62 : profile.classId === 'fighter' ? 0.52 : 0.46;
  const torsoD = profile.classId === 'tank' ? 0.36 : 0.28;
  const torso = new THREE.Mesh(
    trackGeo(disposables, new THREE.BoxGeometry(torsoW, 0.56, torsoD)),
    primaryMat,
  );
  torso.position.y = 0.7;
  torso.castShadow = enableShadows;
  bodyGroup.add(torso);

  // Belt & breastplate trim
  const belt = new THREE.Mesh(
    trackGeo(disposables, new THREE.BoxGeometry(torsoW + 0.04, 0.1, torsoD + 0.04)),
    trimMat,
  );
  belt.position.y = 0.48;
  bodyGroup.add(belt);

  if (profile.classId === 'mage') {
    // Flowing mage robe skirt
    const skirt = new THREE.Mesh(
      trackGeo(disposables, new THREE.BoxGeometry(0.5, 0.34, 0.32)),
      primaryMat,
    );
    skirt.position.y = 0.32;
    bodyGroup.add(skirt);
  }

  // Cloak
  if (w.cloakHex) {
    const cloakMat = makeMat(disposables, { color: w.cloakHex, roughness: 0.8 });
    const cloak = new THREE.Mesh(
      trackGeo(disposables, new THREE.BoxGeometry(torsoW * 0.9, 0.64, 0.08)),
      cloakMat,
    );
    cloak.position.set(0, 0.62, -torsoD * 0.56);
    cloak.rotation.x = 0.14;
    bodyGroup.add(cloak);
  }

  // Head + Eyes + Headgear
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.0, 0);
  bodyGroup.add(headGroup);

  const head = new THREE.Mesh(
    trackGeo(disposables, new THREE.BoxGeometry(0.38, 0.38, 0.38)),
    skinMat,
  );
  head.position.y = 0.19;
  head.castShadow = enableShadows;
  headGroup.add(head);

  const eyeGeo = trackGeo(disposables, new THREE.BoxGeometry(0.06, 0.06, 0.04));
  for (const ex of [-0.09, 0.09]) {
    const eye = new THREE.Mesh(eyeGeo, eyeMat);
    eye.position.set(ex, 0.21, 0.19);
    headGroup.add(eye);
  }

  if (w.headgear === 'greathelm') {
    const helm = new THREE.Mesh(
      trackGeo(disposables, new THREE.BoxGeometry(0.44, 0.44, 0.44)),
      primaryMat,
    );
    helm.position.y = 0.21;
    headGroup.add(helm);
    const visor = new THREE.Mesh(
      trackGeo(disposables, new THREE.BoxGeometry(0.34, 0.08, 0.06)),
      eyeMat,
    );
    visor.position.set(0, 0.21, 0.21);
    headGroup.add(visor);
    const plume = new THREE.Mesh(
      trackGeo(disposables, new THREE.BoxGeometry(0.1, 0.22, 0.28)),
      trimMat,
    );
    plume.position.set(0, 0.48, -0.02);
    headGroup.add(plume);
  } else if (w.headgear === 'kettle_helm' || w.headgear === 'horned_helm') {
    const cap = new THREE.Mesh(
      trackGeo(disposables, new THREE.BoxGeometry(0.44, 0.18, 0.44)),
      steelMat,
    );
    cap.position.y = 0.34;
    headGroup.add(cap);
    const brim = new THREE.Mesh(
      trackGeo(disposables, new THREE.BoxGeometry(0.52, 0.06, 0.52)),
      trimMat,
    );
    brim.position.y = 0.27;
    headGroup.add(brim);
    if (w.headgear === 'horned_helm') {
      const hornGeo = trackGeo(disposables, new THREE.BoxGeometry(0.08, 0.24, 0.08));
      for (const sx of [-1, 1]) {
        const horn = new THREE.Mesh(hornGeo, trimMat);
        horn.position.set(sx * 0.26, 0.42, 0);
        horn.rotation.z = sx * -0.45;
        headGroup.add(horn);
      }
    }
  } else if (w.headgear === 'wizard_hat') {
    const brim = new THREE.Mesh(
      trackGeo(disposables, new THREE.CylinderGeometry(0.36, 0.38, 0.06, 8)),
      primaryMat,
    );
    brim.position.y = 0.38;
    headGroup.add(brim);
    const cone = new THREE.Mesh(
      trackGeo(disposables, new THREE.ConeGeometry(0.22, 0.48, 6)),
      primaryMat,
    );
    cone.position.set(0, 0.62, -0.04);
    cone.rotation.x = -0.18;
    headGroup.add(cone);
    const band = new THREE.Mesh(
      trackGeo(disposables, new THREE.CylinderGeometry(0.22, 0.23, 0.07, 8)),
      trimMat,
    );
    band.position.y = 0.42;
    headGroup.add(band);
  } else if (w.headgear === 'hood') {
    const hood = new THREE.Mesh(
      trackGeo(disposables, new THREE.BoxGeometry(0.44, 0.42, 0.44)),
      primaryMat,
    );
    hood.position.set(0, 0.22, -0.03);
    headGroup.add(hood);
  } else if (w.headgear === 'crown' || w.headgear === 'circlet') {
    const hair = new THREE.Mesh(
      trackGeo(disposables, new THREE.BoxGeometry(0.41, 0.16, 0.41)),
      hairMat,
    );
    hair.position.y = 0.34;
    headGroup.add(hair);
    const crown = new THREE.Mesh(
      trackGeo(disposables, new THREE.BoxGeometry(0.42, 0.1, 0.42)),
      trimMat,
    );
    crown.position.y = 0.41;
    headGroup.add(crown);
  } else {
    const hair = new THREE.Mesh(
      trackGeo(disposables, new THREE.BoxGeometry(0.41, 0.16, 0.41)),
      hairMat,
    );
    hair.position.set(0, 0.34, -0.02);
    headGroup.add(hair);
  }

  // Shoulders + Arms
  const armGeo = trackGeo(disposables, new THREE.BoxGeometry(0.16, 0.44, 0.18));
  const armX = torsoW / 2 + 0.1;

  const leftArm = new THREE.Group();
  leftArm.position.set(-armX, 0.9, 0);
  const lArmMesh = new THREE.Mesh(armGeo, primaryMat);
  lArmMesh.position.y = -0.18;
  lArmMesh.castShadow = enableShadows;
  leftArm.add(lArmMesh);
  bodyGroup.add(leftArm);

  const rightArm = new THREE.Group();
  rightArm.position.set(armX, 0.9, 0);
  const rArmMesh = new THREE.Mesh(armGeo, primaryMat);
  rArmMesh.position.y = -0.18;
  rArmMesh.castShadow = enableShadows;
  rightArm.add(rArmMesh);
  bodyGroup.add(rightArm);

  if (w.shoulders === 'iron_pauldrons' || w.shoulders === 'spiked_pauldrons') {
    const pGeo = trackGeo(disposables, new THREE.BoxGeometry(0.24, 0.18, 0.26));
    for (const arm of [leftArm, rightArm]) {
      const p = new THREE.Mesh(pGeo, trimMat);
      p.position.y = 0.04;
      arm.add(p);
    }
  } else if (w.shoulders === 'crystals' && elDef) {
    const cMat = makeMat(disposables, {
      color: elDef.glowHex,
      emissive: elDef.hex,
      emissiveIntensity: 1.4,
      flatShading: true,
    });
    const cGeo = trackGeo(disposables, new THREE.OctahedronGeometry(0.11, 0));
    for (const arm of [leftArm, rightArm]) {
      const c = new THREE.Mesh(cGeo, cMat);
      c.position.set(0, 0.12, 0);
      arm.add(c);
    }
  }

  // Class Weapons & Shields
  const weaponGroup = new THREE.Group();
  weaponGroup.position.set(0, -0.34, 0.12);
  rightArm.add(weaponGroup);

  let orbGroup: THREE.Group | null = null;

  if (profile.classId === 'fighter') {
    const hilt = new THREE.Mesh(
      trackGeo(disposables, new THREE.BoxGeometry(0.2, 0.06, 0.06)),
      trimMat,
    );
    weaponGroup.add(hilt);
    const blade = new THREE.Mesh(
      trackGeo(disposables, new THREE.BoxGeometry(0.09, 0.66, 0.05)),
      steelMat,
    );
    blade.position.set(0, 0.32, 0.18);
    blade.rotation.x = Math.PI * 0.34;
    blade.castShadow = enableShadows;
    weaponGroup.add(blade);
  } else if (profile.classId === 'tank') {
    // Iron Mace in right hand + Large Shield on left arm!
    const handle = new THREE.Mesh(
      trackGeo(disposables, new THREE.BoxGeometry(0.07, 0.5, 0.07)),
      woodMat,
    );
    handle.position.set(0, 0.18, 0.12);
    handle.rotation.x = Math.PI * 0.35;
    weaponGroup.add(handle);
    const headMace = new THREE.Mesh(
      trackGeo(disposables, new THREE.BoxGeometry(0.22, 0.22, 0.22)),
      steelMat,
    );
    headMace.position.set(0, 0.36, 0.26);
    weaponGroup.add(headMace);

    const shield = new THREE.Mesh(
      trackGeo(disposables, new THREE.BoxGeometry(0.1, 0.62, 0.44)),
      primaryMat,
    );
    shield.position.set(-0.1, -0.18, 0.16);
    shield.rotation.y = 0.35;
    shield.castShadow = enableShadows;
    leftArm.add(shield);
    const shieldTrim = new THREE.Mesh(
      trackGeo(disposables, new THREE.BoxGeometry(0.12, 0.18, 0.18)),
      trimMat,
    );
    shieldTrim.position.set(-0.11, -0.16, 0.18);
    leftArm.add(shieldTrim);
  } else if (profile.classId === 'archer') {
    // Curved blocky bow held forward in left arm
    const bowGroup = new THREE.Group();
    bowGroup.position.set(0, -0.24, 0.22);
    leftArm.add(bowGroup);
    const bowCenter = new THREE.Mesh(
      trackGeo(disposables, new THREE.BoxGeometry(0.07, 0.42, 0.08)),
      woodMat,
    );
    bowGroup.add(bowCenter);
    const bowTop = new THREE.Mesh(
      trackGeo(disposables, new THREE.BoxGeometry(0.06, 0.24, 0.07)),
      woodMat,
    );
    bowTop.position.set(0, 0.26, -0.08);
    bowTop.rotation.x = -0.45;
    bowGroup.add(bowTop);
    const bowBot = new THREE.Mesh(
      trackGeo(disposables, new THREE.BoxGeometry(0.06, 0.24, 0.07)),
      woodMat,
    );
    bowBot.position.set(0, -0.26, -0.08);
    bowBot.rotation.x = 0.45;
    bowGroup.add(bowBot);
  } else if (profile.classId === 'mage') {
    const glowHex = elDef?.glowHex ?? '#E879F9';
    const coreHex = elDef?.hex ?? '#8B5CF6';
    const staffShaft = new THREE.Mesh(
      trackGeo(disposables, new THREE.BoxGeometry(0.07, 1.05, 0.07)),
      woodMat,
    );
    staffShaft.position.set(0, 0.25, 0.14);
    weaponGroup.add(staffShaft);

    const crystalMat = makeMat(disposables, {
      color: glowHex,
      emissive: coreHex,
      emissiveIntensity: 1.65,
      flatShading: true,
    });
    const gem = new THREE.Mesh(
      trackGeo(disposables, new THREE.OctahedronGeometry(0.16, 0)),
      crystalMat,
    );
    gem.position.set(0, 0.85, 0.14);
    weaponGroup.add(gem);

    // Orbiting elemental aura motes for every Mage (extra golden/void ring for Light/Darkness!)
    orbGroup = new THREE.Group();
    orbGroup.position.set(0, 0.95, 0);
    bodyGroup.add(orbGroup);
    const moteGeo = trackGeo(disposables, new THREE.OctahedronGeometry(0.075, 0));
    const moteCount = profile.elementId === 'light' || profile.elementId === 'darkness' ? 4 : 2;
    for (let i = 0; i < moteCount; i++) {
      const a = (i / moteCount) * Math.PI * 2;
      const m = new THREE.Mesh(moteGeo, crystalMat);
      m.position.set(Math.cos(a) * 0.52, Math.sin(a * 2) * 0.12, Math.sin(a) * 0.52);
      orbGroup.add(m);
    }
  }

  // Tank Iron Bastion / Shield Dome Visual
  const bastionMat = new THREE.MeshBasicMaterial({
    color: '#60A5FA',
    transparent: true,
    opacity: 0.28,
    wireframe: true,
    depthWrite: false,
  });
  disposables.push(bastionMat);
  const bastionShieldMesh = new THREE.Mesh(
    trackGeo(disposables, new THREE.OctahedronGeometry(0.85, 1)),
    bastionMat,
  );
  bastionShieldMesh.position.y = 0.78;
  bastionShieldMesh.visible = false;
  root.add(bastionShieldMesh);

  // Frost Rune Frozen Ice Shell Visual (jagged translucent cyan crystal block)
  const iceMat = new THREE.MeshStandardMaterial({
    color: '#67E8F9',
    emissive: '#38BDF8',
    emissiveIntensity: 0.72,
    transparent: true,
    opacity: 0.56,
    roughness: 0.08,
  });
  disposables.push(iceMat);
  const iceBlockMesh = new THREE.Mesh(
    trackGeo(disposables, new THREE.BoxGeometry(0.96, 1.32, 0.96)),
    iceMat,
  );
  iceBlockMesh.position.y = 0.66;
  iceBlockMesh.visible = false;
  root.add(iceBlockMesh);

  // Burning Embers 3D Status Cluster (flickering orange-red shoulder cubes)
  const burnEmbersGroup = new THREE.Group();
  const emberMatA = new THREE.MeshBasicMaterial({ color: '#F97316', transparent: true, opacity: 0.9 });
  const emberMatB = new THREE.MeshBasicMaterial({ color: '#EF4444', transparent: true, opacity: 0.9 });
  const emberGeo = trackGeo(disposables, new THREE.BoxGeometry(0.11, 0.11, 0.11));
  disposables.push(emberMatA, emberMatB);
  for (let ei = 0; ei < 4; ei++) {
    const cube = new THREE.Mesh(emberGeo, ei % 2 === 0 ? emberMatA : emberMatB);
    const a = (ei / 4) * Math.PI * 2;
    cube.position.set(Math.cos(a) * 0.34, 0.85 + ei * 0.14, Math.sin(a) * 0.34);
    burnEmbersGroup.add(cube);
  }
  burnEmbersGroup.visible = false;
  root.add(burnEmbersGroup);

  // Slowed / Sticky Tar & Chill Foot Ring Visual
  const slowRingMat = new THREE.MeshBasicMaterial({
    color: '#38BDF8',
    transparent: true,
    opacity: 0.72,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  disposables.push(slowRingMat);
  const slowRingMesh = new THREE.Mesh(
    trackGeo(disposables, new THREE.RingGeometry(0.32, 0.52, 16)),
    slowRingMat,
  );
  slowRingMesh.rotation.x = -Math.PI / 2;
  slowRingMesh.position.y = 0.05;
  slowRingMesh.visible = false;
  root.add(slowRingMesh);

  // DM Target Reticle Ring on Floor (crimson-magenta target lock)
  const targetRingMat = new THREE.MeshBasicMaterial({
    color: '#EF4444',
    transparent: true,
    opacity: 0.92,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  disposables.push(targetRingMat);
  const targetRingMesh = new THREE.Mesh(
    trackGeo(disposables, new THREE.RingGeometry(0.46, 0.59, 24)),
    targetRingMat,
  );
  targetRingMesh.rotation.x = -Math.PI / 2;
  targetRingMesh.position.y = 0.045;
  targetRingMesh.visible = false;
  root.add(targetRingMesh);

  // Ground contact shadow
  const shadowMat = new THREE.MeshBasicMaterial({
    color: '#06070C',
    transparent: true,
    opacity: 0.5,
    depthWrite: false,
  });
  disposables.push(shadowMat);
  const shadowDisc = new THREE.Mesh(
    trackGeo(disposables, new THREE.CircleGeometry(0.44 * profile.modelScale, 16)),
    shadowMat,
  );
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = 0.015;
  root.add(shadowDisc);

  // Overhead Crisp HP Bar + Rank Badge Sprite
  const hpBarCanvas = document.createElement('canvas');
  hpBarCanvas.width = 192;
  hpBarCanvas.height = 48;
  const hpBarCtx = hpBarCanvas.getContext('2d')!;
  const badgeText = `${profile.rank}·L${profile.level}`;
  drawUnitHpBar(hpBarCtx, 192, 48, 1, badgeText, rankScale.hex, '#EF4444', 0);
  const hpBarTex = new THREE.CanvasTexture(hpBarCanvas);
  hpBarTex.colorSpace = THREE.SRGBColorSpace;
  disposables.push(hpBarTex);
  const hpBarMat = new THREE.SpriteMaterial({
    map: hpBarTex,
    transparent: true,
    depthTest: false,
    depthWrite: false,
  });
  disposables.push(hpBarMat);
  const hpBarSprite = new THREE.Sprite(hpBarMat);
  hpBarSprite.position.set(0, 1.85 * profile.modelScale, 0);
  hpBarSprite.scale.set(1.22, 0.31, 1);
  hpBarSprite.renderOrder = 26;
  root.add(hpBarSprite);

  // Battle Bark Speech Pill Sprite
  const barkCanvas = document.createElement('canvas');
  barkCanvas.width = 256;
  barkCanvas.height = 56;
  const barkCtx = barkCanvas.getContext('2d')!;
  const barkTex = new THREE.CanvasTexture(barkCanvas);
  barkTex.colorSpace = THREE.SRGBColorSpace;
  disposables.push(barkTex);
  const barkMat = new THREE.SpriteMaterial({
    map: barkTex,
    transparent: true,
    depthTest: false,
    depthWrite: false,
  });
  disposables.push(barkMat);
  const barkSprite = new THREE.Sprite(barkMat);
  barkSprite.position.set(0, 2.28 * profile.modelScale, 0);
  barkSprite.scale.set(1.72, 0.38, 1);
  barkSprite.visible = false;
  barkSprite.renderOrder = 28;
  root.add(barkSprite);

  // Generous invisible raycast proxy for easy mobile tapping during raids
  const proxyMat = new THREE.MeshBasicMaterial({ visible: false });
  disposables.push(proxyMat);
  const raycastTarget = new THREE.Mesh(
    trackGeo(disposables, new THREE.BoxGeometry(1.05, 1.85, 1.05)),
    proxyMat,
  );
  raycastTarget.position.set(0, 0.9, 0);
  raycastTarget.userData = {
    kind: 'adventurer',
    entityId: profile.id,
  };
  root.add(raycastTarget);

  return {
    id: profile.id,
    profile,
    root,
    bodyGroup,
    headGroup,
    leftLeg,
    rightLeg,
    leftArm,
    rightArm,
    weaponGroup,
    orbGroup,
    bastionShieldMesh,
    iceBlockMesh,
    burnEmbersGroup,
    slowRingMesh,
    targetRingMesh,
    hpBarCanvas,
    hpBarCtx,
    hpBarTex,
    hpBarSprite,
    lastHpRatio: 1,
    barkSprite,
    barkCanvas,
    barkCtx,
    barkTex,
    lastBarkText: null,
    hitFlashMats,
    deathElapsed: 0,
    raycastTarget,
    disposables,
  };
}

export function animateAdventurerHandle(
  h: AnimatedAdventurerHandle,
  adv: LiveAdventurer,
  isTargeted: boolean,
  dt: number,
  elapsed: number,
): void {
  h.root.position.set(adv.worldX, 0.035, adv.worldZ);
  h.root.rotation.y = adv.facingYaw;

  if (!adv.alive) {
    h.deathElapsed += dt;
    const p = Math.min(1, h.deathElapsed / 0.45);
    h.bodyGroup.rotation.x = -p * (Math.PI / 2);
    h.bodyGroup.position.y = Math.max(-0.15, (1 - p) * 0.15 - p * 0.15);
    h.hpBarSprite.visible = false;
    h.barkSprite.visible = false;
    h.targetRingMesh.visible = false;
    h.bastionShieldMesh.visible = false;
    h.iceBlockMesh.visible = false;
    h.burnEmbersGroup.visible = false;
    h.slowRingMesh.visible = false;
    h.root.visible = h.deathElapsed < 0.72;
    return;
  }

  h.root.visible = true;
  h.hpBarSprite.visible = true;

  // Target reticle pulse
  h.targetRingMesh.visible = isTargeted;
  if (isTargeted) {
    h.targetRingMesh.rotation.z = elapsed * 2.4;
    const s = 1 + Math.sin(elapsed * 7) * 0.09;
    h.targetRingMesh.scale.set(s, s, 1);
  }

  // Shielded / Armored / Iron Bastion Bubble Visual
  const isShielded = adv.bastionTimer > 0 || adv.shieldHits > 0 || adv.armorBuffTimer > 0;
  h.bastionShieldMesh.visible = isShielded;
  if (isShielded) {
    h.bastionShieldMesh.rotation.y += dt * 1.9;
    const mat = h.bastionShieldMesh.material as THREE.MeshBasicMaterial;
    mat.color.set(adv.armorBuffTimer > 0 && adv.bastionTimer <= 0 ? '#92400E' : '#FEF08A');
  }

  // Frozen Ice Shell Visual
  h.iceBlockMesh.visible = adv.freezeTimer > 0;
  if (h.iceBlockMesh.visible) {
    h.iceBlockMesh.rotation.y = Math.sin(elapsed * 2) * 0.06;
  }

  // Burning Embers Status Visual
  h.burnEmbersGroup.visible = adv.burnTimer > 0;
  if (h.burnEmbersGroup.visible) {
    h.burnEmbersGroup.rotation.y += dt * 3.4;
    h.burnEmbersGroup.children.forEach((child, idx) => {
      const cycle = ((elapsed * 2.2 + idx * 0.25) % 1);
      child.position.y = 0.65 + cycle * 0.85;
      child.rotation.x = elapsed * 6;
      child.scale.setScalar(1 - cycle * 0.45);
    });
  }

  // Slowed / Sticky Tar / Chill Ring Visual
  h.slowRingMesh.visible = adv.slowTimer > 0;
  if (h.slowRingMesh.visible) {
    const sMat = h.slowRingMesh.material as THREE.MeshBasicMaterial;
    sMat.color.set(adv.slowAmount >= 0.4 ? '#292524' : '#38BDF8');
    h.slowRingMesh.rotation.z -= dt * 2.2;
  }

  // Crisp 80ms Bright White Hit-Flash!
  const flash = adv.hitFlash > 0 ? 0.95 : 0;
  for (const m of h.hitFlashMats) {
    m.emissive.setHex(flash > 0 ? 0xffffff : 0x000000);
    m.emissiveIntensity = flash;
  }

  // Update overhead HP bar only when HP/Shield changes
  const ratio = Math.max(0, Math.min(1, adv.hp / Math.max(1, adv.maxHp)));
  const quantized = Math.round(ratio * 100) + adv.shieldHits * 1000;
  if (quantized !== h.lastHpRatio) {
    h.lastHpRatio = quantized;
    const rankScale = ADVENTURER_RANK_SCALES[h.profile.rank];
    drawUnitHpBar(
      h.hpBarCtx,
      192,
      48,
      ratio,
      `${h.profile.rank}·L${h.profile.level}`,
      rankScale.hex,
      '#EF4444',
      adv.shieldHits,
    );
    h.hpBarTex.needsUpdate = true;
  }

  // Battle bark speech bubble
  if (adv.barkText && adv.barkTimer > 0) {
    if (h.lastBarkText !== adv.barkText) {
      h.lastBarkText = adv.barkText;
      const ctx = h.barkCtx;
      ctx.clearRect(0, 0, 256, 56);
      ctx.fillStyle = 'rgba(15, 17, 26, 0.92)';
      ctx.beginPath();
      ctx.roundRect(10, 6, 236, 42, 12);
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = '#FBBF24';
      ctx.stroke();
      ctx.font = 'bold 17px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#F4F1EA';
      ctx.fillText(adv.barkText, 128, 28);
      h.barkTex.needsUpdate = true;
    }
    h.barkSprite.visible = true;
  } else {
    h.barkSprite.visible = false;
  }

  // Articulated locomotion & combat animations
  if (adv.freezeTimer > 0) return;

  const stride = Math.sin(adv.walkCycle);
  const atkSwing = adv.atkAnim > 0 ? Math.sin(adv.atkAnim * Math.PI) : 0;
  const castLift = adv.castAnim > 0 ? Math.sin(adv.castAnim * Math.PI) : 0;

  h.leftLeg.rotation.x = stride * 0.58;
  h.rightLeg.rotation.x = -stride * 0.58;
  h.leftArm.rotation.x = -stride * 0.42 - castLift * 0.95;
  h.rightArm.rotation.x =
    atkSwing > 0
      ? -1.45 * atkSwing
      : castLift > 0
        ? -1.25 * castLift
        : stride * 0.42;
  h.bodyGroup.position.y = Math.abs(stride) * 0.055;

  if (h.orbGroup) {
    h.orbGroup.rotation.y += dt * 2.4;
  }
}

// ===========================================================================
// 2. MONSTER LIVE COMBAT OVERLAY (HP BAR + CRIMSON '!' ALERT + RALLY RING)
// ===========================================================================
function createAlertTexture(label: string, strokeHex: string, textHex: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 96;
  c.height = 96;
  const ctx = c.getContext('2d')!;
  ctx.beginPath();
  ctx.arc(48, 48, 36, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(20, 12, 18, 0.92)';
  ctx.fill();
  ctx.lineWidth = 5;
  ctx.strokeStyle = strokeHex;
  ctx.stroke();
  ctx.font = '900 48px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = textHex;
  ctx.fillText(label, 48, 50);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

let sharedAlertTex: THREE.CanvasTexture | null = null;
function getRaidAlertTexture(): THREE.CanvasTexture {
  if (!sharedAlertTex) {
    sharedAlertTex = createAlertTexture('!', '#EF4444', '#FCA5A5');
  }
  return sharedAlertTex;
}

export function createMonsterCombatOverlay(
  parentRoot: THREE.Group,
  emoteHeightY: number,
): CombatOverlayHandle {
  const hpCanvas = document.createElement('canvas');
  hpCanvas.width = 192;
  hpCanvas.height = 48;
  const hpCtx = hpCanvas.getContext('2d')!;
  const hpTex = new THREE.CanvasTexture(hpCanvas);
  hpTex.colorSpace = THREE.SRGBColorSpace;
  const hpMat = new THREE.SpriteMaterial({
    map: hpTex,
    transparent: true,
    depthTest: false,
    depthWrite: false,
  });
  const hpSprite = new THREE.Sprite(hpMat);
  hpSprite.position.set(0, emoteHeightY + 0.34, 0);
  hpSprite.scale.set(1.18, 0.3, 1);
  hpSprite.visible = false;
  hpSprite.renderOrder = 26;
  parentRoot.add(hpSprite);

  const alertMat = new THREE.SpriteMaterial({
    map: getRaidAlertTexture(),
    transparent: true,
    depthTest: false,
    depthWrite: false,
  });
  const alertSprite = new THREE.Sprite(alertMat);
  alertSprite.position.set(0, emoteHeightY + 0.78, 0);
  alertSprite.scale.set(0.62, 0.62, 1);
  alertSprite.visible = false;
  alertSprite.renderOrder = 28;
  parentRoot.add(alertSprite);

  const rallyGeo = new THREE.RingGeometry(0.48, 0.62, 24);
  const rallyMat = new THREE.MeshBasicMaterial({
    color: '#F59E0B',
    transparent: true,
    opacity: 0.85,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const rallyRing = new THREE.Mesh(rallyGeo, rallyMat);
  rallyRing.rotation.x = -Math.PI / 2;
  rallyRing.position.y = 0.045;
  rallyRing.visible = false;
  parentRoot.add(rallyRing);

  // Step 8: Monster 3D Status Effect Attachments (Burning Embers, Slow Chill Ring, Darkness Curse Halo)
  const burnGroup = new THREE.Group();
  const mEmberGeo = new THREE.BoxGeometry(0.11, 0.11, 0.11);
  const mEmberMat = new THREE.MeshBasicMaterial({ color: '#F97316', transparent: true, opacity: 0.92 });
  for (let i = 0; i < 4; i++) {
    const e = new THREE.Mesh(mEmberGeo, mEmberMat);
    const a = (i / 4) * Math.PI * 2;
    e.position.set(Math.cos(a) * 0.36, 0.7 + i * 0.14, Math.sin(a) * 0.36);
    burnGroup.add(e);
  }
  burnGroup.visible = false;
  parentRoot.add(burnGroup);

  const slowGeo = new THREE.RingGeometry(0.36, 0.56, 16);
  const slowMat = new THREE.MeshBasicMaterial({
    color: '#38BDF8',
    transparent: true,
    opacity: 0.72,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const slowRing = new THREE.Mesh(slowGeo, slowMat);
  slowRing.rotation.x = -Math.PI / 2;
  slowRing.position.y = 0.052;
  slowRing.visible = false;
  parentRoot.add(slowRing);

  const curseHalo = new THREE.Group();
  const curseConeGeo = new THREE.ConeGeometry(0.08, 0.22, 4);
  const curseMat = new THREE.MeshBasicMaterial({
    color: '#C026D3',
    transparent: true,
    opacity: 0.88,
  });
  for (let i = 0; i < 3; i++) {
    const arrow = new THREE.Mesh(curseConeGeo, curseMat);
    const a = (i / 3) * Math.PI * 2;
    arrow.rotation.x = Math.PI; // Downward weakened chevron!
    arrow.position.set(Math.cos(a) * 0.32, emoteHeightY + 0.05, Math.sin(a) * 0.32);
    curseHalo.add(arrow);
  }
  curseHalo.visible = false;
  parentRoot.add(curseHalo);

  return {
    hpSprite,
    hpCanvas,
    hpCtx,
    hpTex,
    lastHpKey: '',
    alertSprite,
    rallyRing,
    burnGroup,
    slowRing,
    curseHalo,
    dispose: () => {
      parentRoot.remove(hpSprite);
      parentRoot.remove(alertSprite);
      parentRoot.remove(rallyRing);
      parentRoot.remove(burnGroup);
      parentRoot.remove(slowRing);
      parentRoot.remove(curseHalo);
      hpTex.dispose();
      hpMat.dispose();
      alertMat.dispose();
      rallyGeo.dispose();
      rallyMat.dispose();
      mEmberGeo.dispose();
      mEmberMat.dispose();
      slowGeo.dispose();
      slowMat.dispose();
      curseConeGeo.dispose();
      curseMat.dispose();
    },
  };
}

export function updateMonsterCombatOverlay(
  overlay: CombatOverlayHandle,
  params: {
    visible: boolean;
    level: number;
    hp: number;
    maxHp: number;
    alertTimer: number;
    rallyTimer: number;
    burnTimer?: number;
    slowTimer?: number;
    cursedTimer?: number;
    lowHpAlert: boolean;
    selected: boolean;
    elapsed: number;
  },
): void {
  if (!params.visible) {
    overlay.hpSprite.visible = false;
    overlay.alertSprite.visible = false;
    overlay.rallyRing.visible = false;
    overlay.burnGroup.visible = false;
    overlay.slowRing.visible = false;
    overlay.curseHalo.visible = false;
    return;
  }

  overlay.hpSprite.visible = true;
  const ratio = Math.max(0, Math.min(1, params.hp / Math.max(1, params.maxHp)));
  const fillHex = params.lowHpAlert
    ? '#EF4444'
    : ratio < 0.6
      ? '#F59E0B'
      : '#10B981';
  const borderHex = params.selected
    ? '#E879F9'
    : params.lowHpAlert
      ? '#EF4444'
      : '#C89B3C';
  const key = `${params.level}:${Math.round(ratio * 100)}:${fillHex}:${borderHex}`;
  if (key !== overlay.lastHpKey) {
    overlay.lastHpKey = key;
    drawUnitHpBar(
      overlay.hpCtx,
      192,
      48,
      ratio,
      `LV ${params.level}`,
      borderHex,
      fillHex,
      0,
    );
    overlay.hpTex.needsUpdate = true;
  }

  overlay.alertSprite.visible = params.alertTimer > 0;
  if (overlay.alertSprite.visible) {
    const pop = 0.62 + Math.sin(params.elapsed * 16) * 0.08;
    overlay.alertSprite.scale.set(pop, pop, 1);
  }

  const showRing = params.rallyTimer > 0 || params.lowHpAlert || params.selected;
  overlay.rallyRing.visible = showRing;
  if (showRing) {
    const mat = overlay.rallyRing.material as THREE.MeshBasicMaterial;
    mat.color.set(
      params.selected
        ? '#E879F9'
        : params.lowHpAlert
          ? '#EF4444'
          : '#F59E0B',
    );
    const pulse = 1 + Math.sin(params.elapsed * (params.lowHpAlert ? 12 : 5)) * 0.1;
    overlay.rallyRing.scale.set(pulse, pulse, 1);
  }

  // Step 8: Animate Monster Burning, Slowed & Cursed 3D Status Visuals
  overlay.burnGroup.visible = (params.burnTimer ?? 0) > 0;
  if (overlay.burnGroup.visible) {
    overlay.burnGroup.rotation.y = params.elapsed * 3.5;
    overlay.burnGroup.children.forEach((c, idx) => {
      const cyc = (params.elapsed * 2.2 + idx * 0.25) % 1;
      c.position.y = 0.55 + cyc * 0.8;
      c.scale.setScalar(1 - cyc * 0.45);
    });
  }

  overlay.slowRing.visible = (params.slowTimer ?? 0) > 0;
  if (overlay.slowRing.visible) {
    overlay.slowRing.rotation.z = -params.elapsed * 2.5;
  }

  overlay.curseHalo.visible = (params.cursedTimer ?? 0) > 0;
  if (overlay.curseHalo.visible) {
    overlay.curseHalo.rotation.y = -params.elapsed * 3.2;
    overlay.curseHalo.position.y = Math.sin(params.elapsed * 6) * 0.08;
  }
}

// ===========================================================================
// 3. LIVE COMBAT VFX & FLOATING DAMAGE NUMBERS MANAGER
// ===========================================================================
export function createCombatVfxManager(): CombatVfxManager {
  const group = new THREE.Group();
  group.name = 'combatVfxGroup';

  const projGroups = new Map<string, THREE.Group>();
  const fxMeshes = new Map<string, THREE.Mesh>();
  const floatingTexts: FloatingCombatTextItem[] = [];
  let textLaneSeq = 0;

  const orbGeo = new THREE.OctahedronGeometry(1, 0);
  const rockGeo = new THREE.DodecahedronGeometry(1.05, 0);
  const arrowGeo = new THREE.BoxGeometry(0.16, 0.16, 1.55);
  const arrowTailGeo = new THREE.BoxGeometry(0.32, 0.06, 0.72);
  const crescentGeo = new THREE.RingGeometry(0.55, 1.05, 10, 1, -Math.PI * 0.4, Math.PI * 0.8);
  const coinGeo = new THREE.CylinderGeometry(0.65, 0.65, 0.24, 8);
  const ringGeo = new THREE.RingGeometry(0.65, 1.0, 28);
  const pillarGeo = new THREE.CylinderGeometry(0.45, 0.72, 4.4, 12, 1, true);

  const syncProjectilesAndEffects = (
    projectiles: readonly LiveProjectile[],
    effects: readonly LiveCombatEffect[],
    dt: number,
    elapsed: number,
  ) => {
    const activeProjIds = new Set<string>();
    for (const p of projectiles) {
      activeProjIds.add(p.id);
      let pg = projGroups.get(p.id);
      if (!pg) {
        pg = new THREE.Group();
        const mat = new THREE.MeshBasicMaterial({ color: p.colorHex });
        if (p.kind === 'arrow' || p.kind === 'dart') {
          const shaft = new THREE.Mesh(arrowGeo, mat);
          const tailMat = new THREE.MeshBasicMaterial({
            color: p.kind === 'dart' ? '#E2E8F0' : '#FFFFFF',
            transparent: true,
            opacity: 0.68,
          });
          const tail = new THREE.Mesh(arrowTailGeo, tailMat);
          tail.position.set(0, 0, -0.78);
          pg.add(shaft, tail);
        } else if (p.kind === 'gold_coin') {
          pg.add(new THREE.Mesh(coinGeo, mat));
        } else if (p.elementId === 'earth') {
          pg.add(new THREE.Mesh(rockGeo, mat));
        } else if (p.elementId === 'air') {
          const cMat = new THREE.MeshBasicMaterial({
            color: p.colorHex,
            side: THREE.DoubleSide,
            transparent: true,
            opacity: 0.9,
          });
          mat.dispose();
          const blade = new THREE.Mesh(crescentGeo, cMat);
          blade.rotation.x = -Math.PI / 2;
          pg.add(blade);
        } else {
          // Glowing elemental orb / shadow bolt with trailing core
          const core = new THREE.Mesh(orbGeo, mat);
          const trailMat = new THREE.MeshBasicMaterial({
            color: p.elementId === 'shadow' ? '#7E22CE' : p.colorHex,
            transparent: true,
            opacity: 0.45,
          });
          const trail = new THREE.Mesh(orbGeo, trailMat);
          trail.scale.setScalar(0.62);
          trail.position.set(0, 0, -0.95);
          pg.add(core, trail);
        }
        group.add(pg);
        projGroups.set(p.id, pg);
      }
      pg.position.set(p.x, p.y, p.z);
      pg.scale.setScalar(p.scale);
      if (p.kind === 'arrow' || p.kind === 'dart') {
        pg.rotation.y = Math.atan2(p.toX - p.fromX, p.toZ - p.fromZ);
      } else if (p.kind === 'gold_coin') {
        pg.rotation.x = Math.PI / 2;
        pg.rotation.z = elapsed * 10;
      } else if (p.elementId === 'air') {
        pg.rotation.y = elapsed * 16;
      } else {
        pg.rotation.y = Math.atan2(p.toX - p.fromX, p.toZ - p.fromZ);
        if (pg.children[0]) {
          pg.children[0].rotation.x = elapsed * 7;
          pg.children[0].rotation.y = elapsed * 9;
        }
      }
    }
    for (const [id, pg] of projGroups.entries()) {
      if (!activeProjIds.has(id)) {
        group.remove(pg);
        pg.traverse((obj) => {
          if (obj instanceof THREE.Mesh && obj.material) {
            (obj.material as THREE.Material).dispose();
          }
        });
        projGroups.delete(id);
      }
    }

    const activeFxIds = new Set<string>();
    for (const fx of effects) {
      activeFxIds.add(fx.id);
      let mesh = fxMeshes.get(fx.id);
      if (!mesh) {
        const isPillar =
          fx.kind === 'level_up' ||
          fx.kind === 'ultra_rare_beam' ||
          fx.kind === 'recall_portal' ||
          fx.kind === 'capture_snare';
        const mat = new THREE.MeshBasicMaterial({
          color: fx.colorHex,
          transparent: true,
          opacity: 0.78,
          side: THREE.DoubleSide,
          wireframe: fx.kind === 'capture_snare',
          depthWrite: false,
        });
        mesh = new THREE.Mesh(isPillar ? pillarGeo : ringGeo, mat);
        if (!isPillar) {
          mesh.rotation.x = -Math.PI / 2;
        }
        group.add(mesh);
        fxMeshes.set(fx.id, mesh);
      }

      const progress = Math.min(1, fx.elapsed / Math.max(0.05, fx.duration));
      const mat = mesh.material as THREE.MeshBasicMaterial;
      if (fx.kind === 'capture_snare') {
        mesh.position.set(fx.x, 0.4 + progress * 1.1, fx.z);
        mesh.rotation.y = elapsed * 8.5;
        const sc = 1.15 - progress * 0.42;
        mesh.scale.set(sc, 0.65 + progress * 0.45, sc);
        mat.opacity = (1 - progress * 0.75) * 0.92;
      } else if (fx.kind === 'level_up' || fx.kind === 'ultra_rare_beam' || fx.kind === 'recall_portal') {
        mesh.position.set(fx.x, 1.8, fx.z);
        mesh.rotation.y = elapsed * 4.5;
        const sc = fx.kind === 'recall_portal' ? 1 - progress * 0.55 : 0.75 + progress * 0.45;
        mesh.scale.set(sc, 1, sc);
        mat.opacity = (1 - progress) * 0.72;
      } else if (fx.kind === 'void_rift') {
        mesh.position.set(fx.x, 0.08, fx.z);
        mesh.rotation.z = elapsed * 4.8;
        const pulse = fx.radius * (0.9 + Math.sin(elapsed * 9) * 0.1);
        mesh.scale.set(pulse, pulse, 1);
        mat.opacity = (1 - progress * 0.32) * 0.84;
      } else {
        mesh.position.set(fx.x, 0.09, fx.z);
        const s = Math.max(0.25, fx.radius * (0.35 + progress * 0.85));
        mesh.scale.set(s, s, 1);
        mat.opacity = (1 - progress) * 0.85;
      }
    }
    for (const [id, mesh] of fxMeshes.entries()) {
      if (!activeFxIds.has(id)) {
        group.remove(mesh);
        (mesh.material as THREE.Material).dispose();
        fxMeshes.delete(id);
      }
    }

    // Step rising floating combat numbers (650ms smooth arc rise + 1.25x -> 1.0x Crit pop!)
    for (let i = floatingTexts.length - 1; i >= 0; i--) {
      const item = floatingTexts[i];
      item.elapsed += dt;
      if (item.elapsed >= item.duration) {
        group.remove(item.sprite);
        item.material.dispose();
        item.texture.dispose();
        floatingTexts.splice(i, 1);
        continue;
      }
      const p = item.elapsed / item.duration;
      item.x += item.vx * dt;
      item.y += item.vy * dt * (1 - p * 0.45);
      item.sprite.position.set(item.x, item.y, item.z);
      item.material.opacity = p < 0.68 ? 1 : 1 - (p - 0.68) / 0.32;
      const pop = item.isCrit
        ? p < 0.16
          ? 0.9 + (p / 0.16) * 0.35
          : Math.max(1.0, 1.25 - ((p - 0.16) / 0.24) * 0.25)
        : p < 0.14
          ? 0.78 + (p / 0.14) * 0.26
          : 1.0;
      item.sprite.scale.set(
        item.baseScale * 2.1 * pop,
        item.baseScale * 0.56 * pop,
        1,
      );
    }
  };

  const spawnFloatingText: CombatVfxManager['spawnFloatingText'] = (params) => {
    // Cap concurrent text sprites cleanly on mobile/software WebGL
    if (floatingTexts.length > 28) {
      const oldest = floatingTexts.shift();
      if (oldest) {
        group.remove(oldest.sprite);
        oldest.material.dispose();
        oldest.texture.dispose();
      }
    }
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 68;
    const ctx = c.getContext('2d')!;
    const isCrit = Boolean(params.isCrit);
    ctx.font = isCrit ? '900 36px monospace' : '900 30px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = isCrit ? 8 : 7;
    ctx.strokeStyle = 'rgba(7, 8, 13, 0.95)';
    ctx.strokeText(params.text, 128, 36);
    ctx.fillStyle = params.colorHex;
    ctx.fillText(params.text, 128, 36);

    const texture = new THREE.CanvasTexture(c);
    texture.colorSpace = THREE.SRGBColorSpace;
    const material = new THREE.SpriteMaterial({
      map: texture,
      transparent: true,
      depthTest: false,
      depthWrite: false,
    });
    const sprite = new THREE.Sprite(material);
    // Horizontal lane stagger so rapid hits never pile unreadably on top of one another!
    const laneOffsets = [-0.42, 0.42, -0.18, 0.18, 0];
    const laneX = laneOffsets[textLaneSeq++ % laneOffsets.length];
    const startX = params.x + laneX * 0.55;
    const startY = params.y + (textLaneSeq % 2) * 0.14;
    sprite.position.set(startX, startY, params.z);
    sprite.renderOrder = isCrit ? 34 : 32;
    group.add(sprite);

    floatingTexts.push({
      sprite,
      material,
      texture,
      x: startX,
      y: startY,
      z: params.z,
      vx: laneX * 0.45,
      vy: isCrit ? 1.48 : 1.22,
      elapsed: 0,
      duration: isCrit ? 0.78 : 0.65,
      baseScale: params.scale ?? (isCrit ? 1.15 : 0.88),
      isCrit,
    });
  };

  const clearAll = () => {
    for (const pg of projGroups.values()) {
      group.remove(pg);
      pg.traverse((obj) => {
        if (obj instanceof THREE.Mesh && obj.material) {
          (obj.material as THREE.Material).dispose();
        }
      });
    }
    projGroups.clear();
    for (const mesh of fxMeshes.values()) {
      group.remove(mesh);
      (mesh.material as THREE.Material).dispose();
    }
    fxMeshes.clear();
    for (const item of floatingTexts) {
      group.remove(item.sprite);
      item.material.dispose();
      item.texture.dispose();
    }
    floatingTexts.length = 0;
  };

  const dispose = () => {
    clearAll();
    orbGeo.dispose();
    rockGeo.dispose();
    arrowGeo.dispose();
    arrowTailGeo.dispose();
    crescentGeo.dispose();
    coinGeo.dispose();
    ringGeo.dispose();
    pillarGeo.dispose();
  };

  return {
    group,
    syncProjectilesAndEffects,
    spawnFloatingText,
    clearAll,
    dispose,
  };
}
