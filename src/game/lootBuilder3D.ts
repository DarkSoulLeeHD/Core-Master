import * as THREE from 'three';
import { getRankIndex, getElementById } from './shopCatalog';
import {
  getLootRankSpec,
  getLootTemplate,
  type LootItem,
  type WorldLootDrop,
} from './lootCatalog';
import { TILE_SIZE } from './cryptPhysics';

export interface AnimatedLootDropHandle {
  id: string;
  item: LootItem;
  root: THREE.Group;
  itemMeshGroup: THREE.Group;
  beamMesh: THREE.Mesh | null;
  beamMat: THREE.MeshBasicMaterial | null;
  ringMesh: THREE.Mesh;
  ringMat: THREE.MeshBasicMaterial;
  sparks: THREE.Mesh[];
  raycastTarget: THREE.Mesh;
  spawnElapsed: number;
  phaseOffset: number;
  collecting: boolean;
  collectProgress: number;
  collectStartX: number;
  collectStartY: number;
  collectStartZ: number;
  disposables: Array<{ dispose: () => void }>;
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

/**
 * Builds a blocky, stylized 3D weapon or relic silhouette for any of the 25 E-S Loot Items.
 * Scales emissive glow & metallic sheen cleanly across Ranks E -> S, plus Light/Darkness crystal accents.
 */
export function buildEquippedWeaponMesh3D(
  item: LootItem,
  enableShadows: boolean,
): { group: THREE.Group; disposables: Array<{ dispose: () => void }> } {
  const disposables: Array<{ dispose: () => void }> = [];
  const group = new THREE.Group();
  const tpl = getLootTemplate(item.templateId);
  const spec = getLootRankSpec(item.rank);
  const rankIdx = getRankIndex(item.rank);

  const isGlowing = rankIdx >= 2; // C, B, A, S
  const bladeEmissiveIntensity =
    rankIdx === 0
      ? 0.0
      : rankIdx === 1
        ? 0.14
        : rankIdx === 2
          ? 0.65
          : rankIdx === 3
            ? 1.05
            : rankIdx === 4
              ? 1.45
              : 1.95;

  const primaryColor =
    rankIdx === 0 ? '#8B95A5' : rankIdx === 1 ? '#CBD5E1' : spec.hex;

  const primaryMat = makeMat(disposables, {
    color: primaryColor,
    emissive: isGlowing ? spec.hex : '#1E293B',
    emissiveIntensity: bladeEmissiveIntensity,
    roughness: rankIdx === 0 ? 0.8 : rankIdx === 1 ? 0.34 : 0.2,
    metalness: rankIdx === 0 ? 0.35 : 0.82,
  });

  const hiltMat = makeMat(disposables, {
    color: rankIdx >= 4 ? '#3B2314' : '#4B3626',
    roughness: 0.78,
    metalness: 0.25,
  });

  const accentHex =
    item.infusedRare === 'light'
      ? '#FEF08A'
      : item.infusedRare === 'darkness'
        ? '#A855F7'
        : item.elementId
          ? (getElementById(item.elementId)?.hex ?? spec.hex)
          : spec.hex;

  const accentMat = makeMat(disposables, {
    color: accentHex,
    emissive: accentHex,
    emissiveIntensity: item.infusedRare ? 2.0 : Math.max(0.45, bladeEmissiveIntensity * 0.9),
    roughness: 0.18,
    metalness: 0.5,
  });

  const addBox = (
    w: number,
    h: number,
    d: number,
    mat: THREE.Material,
    x: number,
    y: number,
    z: number,
    rx = 0,
    ry = 0,
    rz = 0,
  ) => {
    const mesh = new THREE.Mesh(trackGeo(disposables, new THREE.BoxGeometry(w, h, d)), mat);
    mesh.position.set(x, y, z);
    mesh.rotation.set(rx, ry, rz);
    if (enableShadows) mesh.castShadow = true;
    group.add(mesh);
    return mesh;
  };

  switch (tpl.visualShape) {
    case 'sword': {
      addBox(0.06, 0.2, 0.06, hiltMat, 0, -0.08, 0.14);
      addBox(0.22, 0.06, 0.08, accentMat, 0, 0.04, 0.14);
      addBox(0.08, 0.56, 0.04, primaryMat, 0, 0.34, 0.14);
      if (isGlowing || item.elementId) {
        addBox(0.04, 0.44, 0.055, accentMat, 0, 0.34, 0.14);
      }
      break;
    }
    case 'greatsword': {
      addBox(0.07, 0.26, 0.07, hiltMat, 0, -0.1, 0.16);
      addBox(0.32, 0.07, 0.09, accentMat, 0, 0.06, 0.16);
      addBox(0.14, 0.78, 0.05, primaryMat, 0, 0.48, 0.16);
      addBox(0.05, 0.62, 0.07, accentMat, 0, 0.48, 0.16);
      break;
    }
    case 'axe': {
      addBox(0.06, 0.72, 0.06, hiltMat, 0, 0.2, 0.16);
      addBox(0.28, 0.28, 0.05, primaryMat, 0.12, 0.46, 0.16);
      addBox(0.18, 0.2, 0.05, primaryMat, -0.09, 0.46, 0.16);
      addBox(0.06, 0.28, 0.07, accentMat, 0.24, 0.46, 0.16);
      break;
    }
    case 'hammer': {
      addBox(0.065, 0.74, 0.065, hiltMat, 0, 0.2, 0.16);
      addBox(0.36, 0.22, 0.22, primaryMat, 0, 0.54, 0.16);
      addBox(0.39, 0.06, 0.24, accentMat, 0, 0.54, 0.16);
      break;
    }
    case 'halberd': {
      addBox(0.055, 0.96, 0.055, hiltMat, 0, 0.3, 0.15);
      addBox(0.07, 0.28, 0.04, primaryMat, 0, 0.88, 0.15);
      addBox(0.22, 0.22, 0.04, primaryMat, 0.11, 0.68, 0.15);
      addBox(0.1, 0.06, 0.05, accentMat, -0.08, 0.7, 0.15);
      break;
    }
    case 'flail': {
      addBox(0.06, 0.46, 0.06, hiltMat, 0, 0.12, 0.15);
      addBox(0.04, 0.2, 0.04, accentMat, 0, 0.44, 0.15);
      const ball = new THREE.Mesh(
        trackGeo(disposables, new THREE.OctahedronGeometry(0.14, 0)),
        primaryMat,
      );
      ball.position.set(0, 0.62, 0.15);
      if (enableShadows) ball.castShadow = true;
      group.add(ball);
      break;
    }
    case 'shield': {
      addBox(0.38, 0.48, 0.08, primaryMat, 0, 0.14, 0.18);
      addBox(0.42, 0.08, 0.09, accentMat, 0, 0.34, 0.18);
      addBox(0.14, 0.14, 0.11, accentMat, 0, 0.14, 0.2);
      break;
    }
    case 'bow': {
      addBox(0.05, 0.62, 0.05, hiltMat, 0, 0.22, 0.18);
      addBox(0.05, 0.22, 0.05, primaryMat, 0, 0.54, 0.1, 0.45);
      addBox(0.05, 0.22, 0.05, primaryMat, 0, -0.1, 0.1, -0.45);
      addBox(0.02, 0.72, 0.02, accentMat, 0, 0.22, 0.04);
      break;
    }
    case 'crossbow': {
      addBox(0.08, 0.08, 0.48, hiltMat, 0, 0.12, 0.22);
      addBox(0.48, 0.06, 0.08, primaryMat, 0, 0.14, 0.38);
      addBox(0.06, 0.06, 0.34, accentMat, 0, 0.18, 0.28);
      break;
    }
    case 'daggers': {
      addBox(0.05, 0.14, 0.05, hiltMat, -0.08, 0.02, 0.14, 0, 0, 0.22);
      addBox(0.06, 0.32, 0.035, primaryMat, -0.12, 0.22, 0.14, 0, 0, 0.22);
      addBox(0.05, 0.14, 0.05, hiltMat, 0.08, 0.02, 0.14, 0, 0, -0.22);
      addBox(0.06, 0.32, 0.035, primaryMat, 0.12, 0.22, 0.14, 0, 0, -0.22);
      break;
    }
    case 'wand': {
      addBox(0.045, 0.46, 0.045, hiltMat, 0, 0.14, 0.16);
      const tip = new THREE.Mesh(
        trackGeo(disposables, new THREE.OctahedronGeometry(0.09, 0)),
        accentMat,
      );
      tip.position.set(0, 0.42, 0.16);
      group.add(tip);
      break;
    }
    case 'staff': {
      addBox(0.055, 0.92, 0.055, hiltMat, 0, 0.26, 0.15);
      addBox(0.18, 0.06, 0.08, primaryMat, 0, 0.72, 0.15);
      const crystal = new THREE.Mesh(
        trackGeo(disposables, new THREE.OctahedronGeometry(0.13, 0)),
        accentMat,
      );
      crystal.scale.set(0.85, 1.35, 0.85);
      crystal.position.set(0, 0.86, 0.15);
      group.add(crystal);
      break;
    }
    case 'grimoire': {
      addBox(0.28, 0.34, 0.09, primaryMat, 0, 0.18, 0.18, 0.18, -0.25, 0);
      addBox(0.14, 0.18, 0.11, accentMat, 0, 0.18, 0.19, 0.18, -0.25, 0);
      break;
    }
    case 'scepter': {
      addBox(0.06, 0.68, 0.06, primaryMat, 0, 0.2, 0.15);
      const halo = new THREE.Mesh(
        trackGeo(disposables, new THREE.TorusGeometry(0.13, 0.032, 6, 12)),
        primaryMat,
      );
      halo.position.set(0, 0.62, 0.15);
      group.add(halo);
      const core = new THREE.Mesh(
        trackGeo(disposables, new THREE.OctahedronGeometry(0.08, 0)),
        accentMat,
      );
      core.position.set(0, 0.62, 0.15);
      group.add(core);
      break;
    }
    case 'ring': {
      const ring = new THREE.Mesh(
        trackGeo(disposables, new THREE.TorusGeometry(0.16, 0.045, 6, 14)),
        primaryMat,
      );
      ring.position.set(0, 0.22, 0.14);
      group.add(ring);
      const gem = new THREE.Mesh(
        trackGeo(disposables, new THREE.OctahedronGeometry(0.085, 0)),
        accentMat,
      );
      gem.position.set(0, 0.38, 0.14);
      group.add(gem);
      break;
    }
    case 'clasp': {
      addBox(0.24, 0.24, 0.07, primaryMat, 0, 0.22, 0.14, 0, 0, Math.PI / 4);
      addBox(0.12, 0.12, 0.09, accentMat, 0, 0.22, 0.14, 0, 0, Math.PI / 4);
      break;
    }
    case 'amulet': {
      const chain = new THREE.Mesh(
        trackGeo(disposables, new THREE.TorusGeometry(0.14, 0.024, 6, 12)),
        primaryMat,
      );
      chain.position.set(0, 0.32, 0.14);
      group.add(chain);
      const fang = new THREE.Mesh(
        trackGeo(disposables, new THREE.ConeGeometry(0.08, 0.24, 5)),
        accentMat,
      );
      fang.rotation.x = Math.PI;
      fang.position.set(0, 0.14, 0.14);
      group.add(fang);
      break;
    }
    case 'gem':
    default: {
      const crystal = new THREE.Mesh(
        trackGeo(disposables, new THREE.OctahedronGeometry(0.18, 0)),
        primaryMat,
      );
      crystal.scale.set(0.95, 1.35, 0.95);
      crystal.position.set(0, 0.24, 0.14);
      group.add(crystal);
      const ring = new THREE.Mesh(
        trackGeo(disposables, new THREE.TorusGeometry(0.24, 0.026, 6, 14)),
        accentMat,
      );
      ring.rotation.x = Math.PI / 3;
      ring.position.set(0, 0.24, 0.14);
      group.add(ring);
      break;
    }
  }

  // Ultra-Rare Light / Darkness Infused crystal halo orbiting the weapon!
  if (item.infusedRare) {
    const infuseHalo = new THREE.Mesh(
      trackGeo(disposables, new THREE.OctahedronGeometry(0.075, 0)),
      accentMat,
    );
    infuseHalo.position.set(0.16, 0.42, 0.16);
    group.add(infuseHalo);
  }

  return { group, disposables };
}

/**
 * Builds a physical, spinning 3D loot drop on the cavern floor with a vertical Rank light beam,
 * glowing base ring, swirling A/S sparks, and a generous tap-to-collect raycast box.
 */
export function buildLootDropMesh3D(
  drop: WorldLootDrop,
  enableShadows: boolean,
): AnimatedLootDropHandle {
  const disposables: Array<{ dispose: () => void }> = [];
  const spec = getLootRankSpec(drop.item.rank);
  const rankIdx = getRankIndex(drop.item.rank);

  const root = new THREE.Group();
  root.position.set(drop.worldX, 0.04, drop.worldZ);

  const itemMeshGroup = new THREE.Group();
  const built = buildEquippedWeaponMesh3D(drop.item, enableShadows);
  for (const d of built.disposables) disposables.push(d);
  // Center weapon slightly vertically and boost scale for crisp mobile readability
  built.group.position.set(0, -0.18, -0.12);
  itemMeshGroup.add(built.group);
  itemMeshGroup.scale.setScalar(1.38);
  itemMeshGroup.position.y = 0.62;
  root.add(itemMeshGroup);

  // Glowing floor rank ring
  const ringMat = new THREE.MeshBasicMaterial({
    color: spec.hex,
    transparent: true,
    opacity: rankIdx >= 3 ? 0.78 : 0.56,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  disposables.push(ringMat);
  const ringMesh = new THREE.Mesh(
    trackGeo(disposables, new THREE.RingGeometry(0.32, 0.48, 20)),
    ringMat,
  );
  ringMesh.rotation.x = -Math.PI / 2;
  ringMesh.position.y = 0.03;
  root.add(ringMesh);

  // Vertical Rank Light Beam (C: 1.2, B: 1.8, A: 2.6, S: 4.0 tiles tall!)
  let beamMesh: THREE.Mesh | null = null;
  let beamMat: THREE.MeshBasicMaterial | null = null;
  if (spec.beamHeightTiles > 0) {
    const beamH = spec.beamHeightTiles * TILE_SIZE * 0.85;
    const beamRadius = rankIdx >= 5 ? 0.24 : rankIdx >= 4 ? 0.19 : 0.14;
    beamMat = new THREE.MeshBasicMaterial({
      color: spec.hex,
      transparent: true,
      opacity: rankIdx >= 4 ? 0.42 : 0.28,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    disposables.push(beamMat);
    beamMesh = new THREE.Mesh(
      trackGeo(disposables, new THREE.CylinderGeometry(beamRadius * 0.42, beamRadius, beamH, 10, 1, true)),
      beamMat,
    );
    beamMesh.position.y = beamH * 0.5 + 0.04;
    root.add(beamMesh);
  }

  // Swirling diamond sparkles for A-Rank & S-Rank drops!
  const sparks: THREE.Mesh[] = [];
  if (rankIdx >= 4) {
    const sparkCount = rankIdx >= 5 ? 6 : 4;
    const sparkGeo = trackGeo(disposables, new THREE.OctahedronGeometry(0.08, 0));
    const sparkMat = new THREE.MeshBasicMaterial({
      color: rankIdx >= 5 ? '#FEF08A' : '#FDBA74',
      transparent: true,
      opacity: 0.92,
    });
    disposables.push(sparkMat);
    for (let i = 0; i < sparkCount; i++) {
      const sp = new THREE.Mesh(sparkGeo, sparkMat);
      sp.position.set(0.38, 0.5 + i * 0.32, 0);
      root.add(sp);
      sparks.push(sp);
    }
  }

  // Generous invisible tap target so players can effortlessly tap drops in Walk or Architect view!
  const proxyMat = new THREE.MeshBasicMaterial({ visible: false });
  disposables.push(proxyMat);
  const raycastTarget = new THREE.Mesh(
    trackGeo(disposables, new THREE.BoxGeometry(1.15, 1.55, 1.15)),
    proxyMat,
  );
  raycastTarget.position.set(0, 0.72, 0);
  raycastTarget.userData = {
    kind: 'loot_drop',
    lootDropId: drop.id,
  };
  root.add(raycastTarget);

  return {
    id: drop.id,
    item: drop.item,
    root,
    itemMeshGroup,
    beamMesh,
    beamMat,
    ringMesh,
    ringMat,
    sparks,
    raycastTarget,
    spawnElapsed: 0,
    phaseOffset: (drop.worldX * 1.9 + drop.worldZ * 2.7) % 6.28,
    collecting: false,
    collectProgress: 0,
    collectStartX: drop.worldX,
    collectStartY: 0.04,
    collectStartZ: drop.worldZ,
    disposables,
  };
}

/**
 * Animates a physical 3D loot drop on the cavern floor.
 * Returns `true` when a magnetic collection arc has finished and the handle should be disposed.
 */
export function animateLootDropHandle(
  h: AnimatedLootDropHandle,
  dt: number,
  elapsed: number,
  targetX: number,
  targetZ: number,
): boolean {
  if (h.collecting) {
    h.collectProgress = Math.min(1, h.collectProgress + dt / 0.35);
    const p = h.collectProgress;
    const ease = 1 - Math.pow(1 - p, 3);
    const arcY = Math.sin(p * Math.PI) * 1.85;
    h.root.position.set(
      h.collectStartX + (targetX - h.collectStartX) * ease,
      h.collectStartY + arcY + ease * 1.4,
      h.collectStartZ + (targetZ - h.collectStartZ) * ease,
    );
    const shrink = Math.max(0.05, 1 - p * 0.85);
    h.itemMeshGroup.scale.setScalar(1.38 * shrink);
    h.itemMeshGroup.rotation.y += dt * 11.0;
    if (h.beamMat) h.beamMat.opacity = (1 - p) * 0.35;
    h.ringMat.opacity = (1 - p) * 0.5;
    return h.collectProgress >= 1;
  }

  h.spawnElapsed += dt;
  // Snappy spawn pop-bounce over first 0.32s
  let popY = 0;
  if (h.spawnElapsed < 0.32) {
    const t = h.spawnElapsed / 0.32;
    popY = Math.sin(t * Math.PI) * 0.68;
  }

  const hover = Math.sin(elapsed * 3.4 + h.phaseOffset) * 0.11;
  h.itemMeshGroup.position.y = 0.62 + popY + hover;
  h.itemMeshGroup.rotation.y += dt * 2.15;
  h.itemMeshGroup.rotation.z = Math.sin(elapsed * 2.2 + h.phaseOffset) * 0.14;

  const pulse = 0.5 + 0.5 * Math.sin(elapsed * 4.2 + h.phaseOffset);
  h.ringMesh.scale.setScalar(0.92 + pulse * 0.2);

  if (h.beamMesh && h.beamMat) {
    h.beamMesh.rotation.y -= dt * 0.9;
    h.beamMat.opacity = (h.item.rank === 'S' ? 0.36 : 0.24) + pulse * 0.16;
  }

  for (let i = 0; i < h.sparks.length; i++) {
    const sp = h.sparks[i];
    const angle = elapsed * 2.6 + (i / h.sparks.length) * Math.PI * 2;
    const hLoop = ((elapsed * 0.85 + i * 0.31) % 1) * (h.item.rank === 'S' ? 2.8 : 1.9);
    const radius = 0.34 + Math.sin(elapsed * 3 + i) * 0.1;
    sp.position.set(Math.cos(angle) * radius, 0.35 + hLoop, Math.sin(angle) * radius);
    sp.rotation.y += dt * 4.5;
    sp.scale.setScalar(0.75 + Math.sin(elapsed * 5 + i) * 0.35);
  }

  return false;
}
