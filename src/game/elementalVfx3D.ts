import * as THREE from 'three';
import type { VisualQuality } from './settings';
import type { MagicElementId } from './shopCatalog';

/**
 * Scales particle and sub-effect counts cleanly for High vs Battery Saver quality.
 * Battery Saver dials counts down by ~55% (0.45x) while preserving clear silhouettes.
 */
export function getParticleBudgetScale(quality: VisualQuality): number {
  return quality === 'battery' ? 0.45 : 1.0;
}

export function scaleParticleCount(baseCount: number, quality: VisualQuality, minCount = 1): number {
  return Math.max(minCount, Math.round(baseCount * getParticleBudgetScale(quality)));
}

export type ElementalSpectacleKind =
  | 'earth_impact'
  | 'earth_spire'
  | 'earth_quake'
  | 'fire_impact'
  | 'fire_meteor'
  | 'air_slice'
  | 'air_cyclone'
  | 'air_chain'
  | 'water_splash'
  | 'water_prison'
  | 'water_maelstrom'
  | 'healing_pulse'
  | 'healing_dome'
  | 'light_beam'
  | 'light_pillar'
  | 'darkness_wisp'
  | 'darkness_singularity'
  | 'slash_arc'
  | 'shield_block'
  | 'crit_burst'
  | 'trap_overcharge_bolt'
  | 'frost_shatter'
  | 'shadow_bolt_impact'
  | 'dark_rally_wave';

export interface SpectacleSpawnParams {
  kind: ElementalSpectacleKind;
  x: number;
  y?: number;
  z: number;
  targetX?: number;
  targetZ?: number;
  yaw?: number;
  radius?: number;
  colorHex?: string;
  tier?: number;
  duration?: number;
}

interface BurstCube {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  vx: number;
  vy: number;
  vz: number;
  gravity: number;
  spinX: number;
  spinY: number;
  elapsed: number;
  duration: number;
  baseScale: number;
  pullTarget?: { x: number; y: number; z: number; strength: number };
}

interface ActiveSpectacle {
  kind: ElementalSpectacleKind;
  root: THREE.Group;
  elapsed: number;
  duration: number;
  x: number;
  z: number;
  radius: number;
  colorHex: string;
  phaseFlag: boolean;
  disposables: Array<{ dispose: () => void }>;
  update: (dt: number, p: number) => void;
}

export interface ElementalSpectacleManager {
  group: THREE.Group;
  spawn: (params: SpectacleSpawnParams, quality: VisualQuality) => number;
  tick: (dt: number, elapsed: number) => void;
  clearAll: () => void;
  dispose: () => void;
  getActiveCount: () => number;
}

/**
 * Returns recommended camera shake trauma (0..0.55) for grand elemental impacts.
 */
export function getSpectacleCameraShake(kind: ElementalSpectacleKind, tier = 1): number {
  switch (kind) {
    case 'light_pillar':
    case 'darkness_singularity':
      return 0.44; // ~140ms visceral shake
    case 'fire_meteor':
      return 0.36; // ~120ms meteor slam
    case 'earth_spire':
    case 'earth_quake':
      return tier >= 4 ? 0.28 : 0.16; // ~90ms rock tremor
    case 'water_maelstrom':
    case 'air_cyclone':
      return tier >= 4 ? 0.2 : 0.1;
    default:
      return 0;
  }
}

export function pickElementSpectacleKind(
  elementId: MagicElementId,
  tier: number,
  spellName: string,
): ElementalSpectacleKind {
  const lower = spellName.toLowerCase();
  switch (elementId) {
    case 'earth':
      if (lower.includes('quake') || lower.includes('tectonic')) return 'earth_quake';
      if (tier >= 4 || lower.includes('spire') || lower.includes('titan')) return 'earth_spire';
      return 'earth_impact';
    case 'fire':
      if (tier >= 4 || lower.includes('meteor') || lower.includes('eruption') || lower.includes('nova')) {
        return 'fire_meteor';
      }
      return 'fire_impact';
    case 'air':
      if (lower.includes('tempest') || lower.includes('lightning') || lower.includes('storm')) {
        return 'air_chain';
      }
      if (tier >= 4 || lower.includes('cyclone') || lower.includes('severance')) {
        return 'air_cyclone';
      }
      return 'air_slice';
    case 'water':
      if (lower.includes('maelstrom') || lower.includes('tsunami')) return 'water_maelstrom';
      if (tier >= 4 || lower.includes('prison') || lower.includes('glacial')) return 'water_prison';
      return 'water_splash';
    case 'healing':
      if (tier >= 4 || lower.includes('sanctuary') || lower.includes('mass') || lower.includes('divine') || lower.includes('immortal')) {
        return 'healing_dome';
      }
      return 'healing_pulse';
    case 'light':
      if (tier >= 4 || lower.includes('judgment') || lower.includes('supernova') || lower.includes('seraph') || lower.includes('aegis')) {
        return 'light_pillar';
      }
      return 'light_beam';
    case 'darkness':
      if (tier >= 4 || lower.includes('eclipse') || lower.includes('singularity') || lower.includes('chains') || lower.includes('siphon')) {
        return 'darkness_singularity';
      }
      return 'darkness_wisp';
  }
}

export function createElementalSpectacleManager(): ElementalSpectacleManager {
  const group = new THREE.Group();
  group.name = 'elementalSpectaclesGroup';

  // Shared reusable geometries (disposed cleanly on teardown)
  const sharedCubeGeo = new THREE.BoxGeometry(1, 1, 1);
  const sharedRockGeo = new THREE.DodecahedronGeometry(0.55, 0);
  const sharedRingGeo = new THREE.RingGeometry(0.68, 1.0, 24);
  const sharedSpikeGeo = new THREE.ConeGeometry(0.32, 1.85, 5);
  const sharedSphereGeo = new THREE.IcosahedronGeometry(1, 1);
  const sharedDomeGeo = new THREE.SphereGeometry(1, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.56);
  const sharedBeamGeo = new THREE.CylinderGeometry(0.45, 0.72, 9.5, 12, 1, true);
  const sharedArcGeo = new THREE.RingGeometry(0.62, 1.02, 14, 1, -Math.PI * 0.44, Math.PI * 0.88);
  const sharedCrossHGeo = new THREE.BoxGeometry(0.28, 0.08, 0.08);
  const sharedCrossVGeo = new THREE.BoxGeometry(0.08, 0.28, 0.08);

  const cubes: BurstCube[] = [];
  const spectacles: ActiveSpectacle[] = [];

  const MAX_CUBES = 180;
  const MAX_SPECTACLES = 42;

  const spawnCube = (opts: {
    x: number;
    y: number;
    z: number;
    vx: number;
    vy: number;
    vz: number;
    gravity?: number;
    colorHex: string;
    scale: number;
    duration: number;
    pullTarget?: { x: number; y: number; z: number; strength: number };
  }) => {
    if (cubes.length >= MAX_CUBES) {
      const oldest = cubes.shift();
      if (oldest) {
        group.remove(oldest.mesh);
        oldest.mat.dispose();
      }
    }
    const mat = new THREE.MeshBasicMaterial({
      color: opts.colorHex,
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(sharedCubeGeo, mat);
    mesh.position.set(opts.x, opts.y, opts.z);
    mesh.scale.setScalar(opts.scale);
    group.add(mesh);
    cubes.push({
      mesh,
      mat,
      vx: opts.vx,
      vy: opts.vy,
      vz: opts.vz,
      gravity: opts.gravity ?? -6.5,
      spinX: (Math.random() - 0.5) * 10,
      spinY: (Math.random() - 0.5) * 10,
      elapsed: 0,
      duration: opts.duration,
      baseScale: opts.scale,
      pullTarget: opts.pullTarget,
    });
  };

  const addSpectacle = (spec: ActiveSpectacle) => {
    if (spectacles.length >= MAX_SPECTACLES) {
      const oldest = spectacles.shift();
      if (oldest) {
        group.remove(oldest.root);
        oldest.disposables.forEach((d) => d.dispose());
      }
    }
    group.add(spec.root);
    spectacles.push(spec);
  };

  const spawn = (params: SpectacleSpawnParams, quality: VisualQuality): number => {
    const x = params.x;
    const y = params.y ?? 0.85;
    const z = params.z;
    const radius = params.radius ?? 1.4;
    const tier = params.tier ?? 1;
    const shake = getSpectacleCameraShake(params.kind, tier);

    switch (params.kind) {
      // -----------------------------------------------------------------------
      // MELEE SLASH ARC (160ms stylized curved glowing blade crescent)
      // -----------------------------------------------------------------------
      case 'slash_arc': {
        const root = new THREE.Group();
        const disposables: Array<{ dispose: () => void }> = [];
        const color = params.colorHex ?? '#E2E8F0';
        const mat = new THREE.MeshBasicMaterial({
          color,
          transparent: true,
          opacity: 0.92,
          side: THREE.DoubleSide,
          depthWrite: false,
        });
        disposables.push(mat);
        const arc = new THREE.Mesh(sharedArcGeo, mat);
        arc.rotation.x = -Math.PI / 2;
        root.add(arc);
        root.position.set(x, y, z);
        root.rotation.y = (params.yaw ?? 0) - Math.PI * 0.5;
        const baseScale = radius;
        const duration = params.duration ?? 0.16;
        addSpectacle({
          kind: params.kind,
          root,
          elapsed: 0,
          duration,
          x,
          z,
          radius: baseScale,
          colorHex: color,
          phaseFlag: false,
          disposables,
          update: (_dt, p) => {
            const s = baseScale * (0.72 + p * 0.55);
            root.scale.set(s, s, s);
            arc.rotation.z = -0.65 + p * 1.45;
            mat.opacity = (1 - p) * 0.92;
          },
        });
        break;
      }

      // -----------------------------------------------------------------------
      // SHIELD BLOCK METALLIC SPARK SHOWER + FLASH RING
      // -----------------------------------------------------------------------
      case 'shield_block': {
        const sparkCount = scaleParticleCount(10, quality, 4);
        for (let i = 0; i < sparkCount; i++) {
          const a = (i / sparkCount) * Math.PI * 2 + Math.random() * 0.3;
          const spd = 1.8 + Math.random() * 1.8;
          spawnCube({
            x,
            y: y + 0.1,
            z,
            vx: Math.cos(a) * spd,
            vy: 1.4 + Math.random() * 1.8,
            vz: Math.sin(a) * spd,
            gravity: -7.5,
            colorHex: i % 2 === 0 ? '#FEF08A' : '#F8FAFC',
            scale: 0.11,
            duration: 0.34,
          });
        }
        const root = new THREE.Group();
        const disposables: Array<{ dispose: () => void }> = [];
        const mat = new THREE.MeshBasicMaterial({
          color: '#FEF08A',
          transparent: true,
          opacity: 0.9,
          side: THREE.DoubleSide,
          depthWrite: false,
        });
        disposables.push(mat);
        const ring = new THREE.Mesh(sharedRingGeo, mat);
        ring.position.set(x, y + 0.1, z);
        ring.rotation.y = params.yaw ?? 0;
        root.add(ring);
        addSpectacle({
          kind: params.kind,
          root,
          elapsed: 0,
          duration: 0.24,
          x,
          z,
          radius: 0.85,
          colorHex: '#FEF08A',
          phaseFlag: false,
          disposables,
          update: (_dt, p) => {
            const s = 0.35 + p * 0.72;
            ring.scale.setScalar(s);
            mat.opacity = (1 - p) * 0.9;
          },
        });
        break;
      }

      // -----------------------------------------------------------------------
      // CRITICAL STRIKE STAR SPARK BURST (1.4x larger golden burst!)
      // -----------------------------------------------------------------------
      case 'crit_burst': {
        const count = scaleParticleCount(12, quality, 5);
        for (let i = 0; i < count; i++) {
          const a = (i / count) * Math.PI * 2;
          const spd = 2.2 + Math.random() * 1.6;
          spawnCube({
            x,
            y: y + 0.15,
            z,
            vx: Math.cos(a) * spd,
            vy: 1.8 + Math.random() * 1.5,
            vz: Math.sin(a) * spd,
            gravity: -5.5,
            colorHex: i % 3 === 0 ? '#FFFFFF' : '#FACC15',
            scale: 0.14,
            duration: 0.42,
          });
        }
        break;
      }

      // -----------------------------------------------------------------------
      // FROST SHATTER CYAN ICE SHARDS
      // -----------------------------------------------------------------------
      case 'frost_shatter': {
        const count = scaleParticleCount(12, quality, 5);
        for (let i = 0; i < count; i++) {
          const a = (i / count) * Math.PI * 2 + Math.random() * 0.3;
          const spd = 1.6 + Math.random() * 1.9;
          spawnCube({
            x,
            y: 0.55 + Math.random() * 0.45,
            z,
            vx: Math.cos(a) * spd,
            vy: 1.5 + Math.random() * 1.8,
            vz: Math.sin(a) * spd,
            gravity: -8.5,
            colorHex: i % 2 === 0 ? '#38BDF8' : '#E0F2FE',
            scale: 0.14,
            duration: 0.48,
          });
        }
        break;
      }

      // -----------------------------------------------------------------------
      // TRAP OVERCHARGE VERTICAL AMBER-CYAN LIGHTNING STRIKE
      // -----------------------------------------------------------------------
      case 'trap_overcharge_bolt': {
        const root = new THREE.Group();
        const disposables: Array<{ dispose: () => void }> = [];
        const boltMat = new THREE.MeshBasicMaterial({
          color: '#38BDF8',
          transparent: true,
          opacity: 0.95,
          depthWrite: false,
        });
        const coreMat = new THREE.MeshBasicMaterial({
          color: '#FBBF24',
          transparent: true,
          opacity: 0.95,
          depthWrite: false,
        });
        disposables.push(boltMat, coreMat);
        for (let s = 0; s < 4; s++) {
          const seg = new THREE.Mesh(sharedCubeGeo, s % 2 === 0 ? boltMat : coreMat);
          seg.scale.set(0.14, 1.35, 0.14);
          seg.position.set(
            x + (s % 2 === 0 ? 0.12 : -0.12),
            0.7 + s * 1.15,
            z + (s % 2 === 0 ? -0.08 : 0.08),
          );
          seg.rotation.z = s % 2 === 0 ? 0.18 : -0.18;
          root.add(seg);
        }
        const sparks = scaleParticleCount(6, quality, 3);
        for (let i = 0; i < sparks; i++) {
          const a = (i / sparks) * Math.PI * 2;
          spawnCube({
            x,
            y: 0.25,
            z,
            vx: Math.cos(a) * 1.6,
            vy: 2.1 + Math.random(),
            vz: Math.sin(a) * 1.6,
            colorHex: i % 2 === 0 ? '#38BDF8' : '#FBBF24',
            scale: 0.11,
            duration: 0.38,
          });
        }
        addSpectacle({
          kind: params.kind,
          root,
          elapsed: 0,
          duration: 0.42,
          x,
          z,
          radius: 0.8,
          colorHex: '#38BDF8',
          phaseFlag: false,
          disposables,
          update: (_dt, p) => {
            const flicker = p < 0.5 ? 1 : (1 - p) * 2;
            boltMat.opacity = flicker * 0.95;
            coreMat.opacity = flicker * 0.95;
          },
        });
        break;
      }

      // -----------------------------------------------------------------------
      // SHADOW BOLT RUNIC CUBE IMPACT
      // -----------------------------------------------------------------------
      case 'shadow_bolt_impact': {
        const count = scaleParticleCount(10, quality, 4);
        for (let i = 0; i < count; i++) {
          const a = (i / count) * Math.PI * 2;
          spawnCube({
            x,
            y: y + 0.1,
            z,
            vx: Math.cos(a) * (1.5 + Math.random() * 1.3),
            vy: 1.4 + Math.random() * 1.4,
            vz: Math.sin(a) * (1.5 + Math.random() * 1.3),
            gravity: -4.8,
            colorHex: i % 2 === 0 ? '#E879F9' : '#7E22CE',
            scale: 0.14,
            duration: 0.44,
          });
        }
        break;
      }

      // -----------------------------------------------------------------------
      // DARK RALLY CAVERN-WIDE CRIMSON-GOLD RING WAVE
      // -----------------------------------------------------------------------
      case 'dark_rally_wave': {
        const root = new THREE.Group();
        const disposables: Array<{ dispose: () => void }> = [];
        const goldMat = new THREE.MeshBasicMaterial({
          color: '#F59E0B',
          transparent: true,
          opacity: 0.85,
          side: THREE.DoubleSide,
          depthWrite: false,
        });
        const crimsonMat = new THREE.MeshBasicMaterial({
          color: '#EF4444',
          transparent: true,
          opacity: 0.72,
          side: THREE.DoubleSide,
          depthWrite: false,
        });
        disposables.push(goldMat, crimsonMat);
        const outerRing = new THREE.Mesh(sharedRingGeo, goldMat);
        outerRing.rotation.x = -Math.PI / 2;
        outerRing.position.set(x, 0.12, z);
        const innerRing = new THREE.Mesh(sharedRingGeo, crimsonMat);
        innerRing.rotation.x = -Math.PI / 2;
        innerRing.position.set(x, 0.16, z);
        root.add(outerRing, innerRing);
        addSpectacle({
          kind: params.kind,
          root,
          elapsed: 0,
          duration: 0.9,
          x,
          z,
          radius: 10,
          colorHex: '#F59E0B',
          phaseFlag: false,
          disposables,
          update: (_dt, p) => {
            outerRing.scale.setScalar(0.8 + p * 10.5);
            innerRing.scale.setScalar(0.5 + p * 8.4);
            goldMat.opacity = (1 - p) * 0.85;
            crimsonMat.opacity = (1 - p) * 0.72;
          },
        });
        break;
      }

      // -----------------------------------------------------------------------
      // ELEMENT 1: EARTH (Terracotta #92400E & Moss #65A30D)
      // -----------------------------------------------------------------------
      case 'earth_impact': {
        const chunks = scaleParticleCount(8, quality, 4);
        for (let i = 0; i < chunks; i++) {
          const a = (i / chunks) * Math.PI * 2;
          spawnCube({
            x,
            y: 0.35,
            z,
            vx: Math.cos(a) * (1.2 + Math.random() * 1.2),
            vy: 1.6 + Math.random() * 1.4,
            vz: Math.sin(a) * (1.2 + Math.random() * 1.2),
            gravity: -9.0,
            colorHex: i % 3 === 0 ? '#65A30D' : '#92400E',
            scale: 0.16,
            duration: 0.5,
          });
        }
        break;
      }

      case 'earth_quake': {
        const root = new THREE.Group();
        const disposables: Array<{ dispose: () => void }> = [];
        const mat = new THREE.MeshBasicMaterial({
          color: '#92400E',
          transparent: true,
          opacity: 0.88,
          side: THREE.DoubleSide,
          depthWrite: false,
        });
        const mossMat = new THREE.MeshBasicMaterial({
          color: '#65A30D',
          transparent: true,
          opacity: 0.78,
          side: THREE.DoubleSide,
          depthWrite: false,
        });
        disposables.push(mat, mossMat);
        const r1 = new THREE.Mesh(sharedRingGeo, mat);
        r1.rotation.x = -Math.PI / 2;
        r1.position.set(x, 0.11, z);
        const r2 = new THREE.Mesh(sharedRingGeo, mossMat);
        r2.rotation.x = -Math.PI / 2;
        r2.position.set(x, 0.13, z);
        root.add(r1, r2);
        const chunks = scaleParticleCount(12, quality, 5);
        for (let i = 0; i < chunks; i++) {
          const a = (i / chunks) * Math.PI * 2;
          spawnCube({
            x: x + Math.cos(a) * 0.4,
            y: 0.2,
            z: z + Math.sin(a) * 0.4,
            vx: Math.cos(a) * 1.8,
            vy: 2.3 + Math.random() * 1.4,
            vz: Math.sin(a) * 1.8,
            gravity: -10.0,
            colorHex: i % 3 === 0 ? '#65A30D' : '#78350F',
            scale: 0.18,
            duration: 0.6,
          });
        }
        addSpectacle({
          kind: params.kind,
          root,
          elapsed: 0,
          duration: 0.7,
          x,
          z,
          radius: radius * 1.6,
          colorHex: '#92400E',
          phaseFlag: false,
          disposables,
          update: (_dt, p) => {
            r1.scale.setScalar(0.5 + p * radius * 1.8);
            r2.scale.setScalar(0.3 + p * radius * 1.35);
            mat.opacity = (1 - p) * 0.88;
            mossMat.opacity = (1 - p) * 0.75;
          },
        });
        break;
      }

      case 'earth_spire': {
        const root = new THREE.Group();
        const disposables: Array<{ dispose: () => void }> = [];
        const rockMat = new THREE.MeshStandardMaterial({
          color: '#78350F',
          emissive: '#451A03',
          emissiveIntensity: 0.35,
          roughness: 0.85,
          transparent: true,
          opacity: 0.96,
        });
        const mossMat = new THREE.MeshStandardMaterial({
          color: '#65A30D',
          emissive: '#365314',
          emissiveIntensity: 0.4,
          roughness: 0.75,
          transparent: true,
          opacity: 0.92,
        });
        disposables.push(rockMat, mossMat);
        const spikeCount = scaleParticleCount(5, quality, 3);
        const spikes: THREE.Mesh[] = [];
        for (let i = 0; i < spikeCount; i++) {
          const angle = (i / spikeCount) * Math.PI * 2;
          const dist = i === 0 ? 0 : 0.45 + Math.random() * 0.4;
          const sp = new THREE.Mesh(sharedSpikeGeo, i % 3 === 0 ? mossMat : rockMat);
          sp.position.set(x + Math.cos(angle) * dist, -0.7, z + Math.sin(angle) * dist);
          sp.rotation.z = (Math.random() - 0.5) * 0.3;
          sp.rotation.x = (Math.random() - 0.5) * 0.3;
          const sc = i === 0 ? 1.25 : 0.75 + Math.random() * 0.35;
          sp.scale.set(sc, sc, sc);
          root.add(sp);
          spikes.push(sp);
        }
        const chunks = scaleParticleCount(12, quality, 5);
        for (let i = 0; i < chunks; i++) {
          const a = (i / chunks) * Math.PI * 2;
          spawnCube({
            x,
            y: 0.3,
            z,
            vx: Math.cos(a) * (1.5 + Math.random() * 1.4),
            vy: 2.8 + Math.random() * 1.7,
            vz: Math.sin(a) * (1.5 + Math.random() * 1.4),
            gravity: -10.5,
            colorHex: i % 3 === 0 ? '#65A30D' : '#92400E',
            scale: 0.18,
            duration: 0.65,
          });
        }
        addSpectacle({
          kind: params.kind,
          root,
          elapsed: 0,
          duration: 1.15,
          x,
          z,
          radius: 1.5,
          colorHex: '#92400E',
          phaseFlag: false,
          disposables,
          update: (_dt, p) => {
            const rise = p < 0.2 ? p / 0.2 : p > 0.7 ? 1 - (p - 0.7) / 0.3 : 1;
            for (const sp of spikes) {
              sp.position.y = -0.8 + rise * 1.65;
            }
            const alpha = p > 0.75 ? (1 - p) / 0.25 : 1;
            rockMat.opacity = alpha * 0.96;
            mossMat.opacity = alpha * 0.92;
          },
        });
        break;
      }

      // -----------------------------------------------------------------------
      // ELEMENT 2: FIRE (Ember #F97316 & Crimson #EF4444)
      // -----------------------------------------------------------------------
      case 'fire_impact': {
        const root = new THREE.Group();
        const disposables: Array<{ dispose: () => void }> = [];
        const ringMat = new THREE.MeshBasicMaterial({
          color: '#F97316',
          transparent: true,
          opacity: 0.85,
          side: THREE.DoubleSide,
          depthWrite: false,
        });
        disposables.push(ringMat);
        const halo = new THREE.Mesh(sharedRingGeo, ringMat);
        halo.rotation.x = -Math.PI / 2;
        halo.position.set(x, 0.12, z);
        root.add(halo);
        const embers = scaleParticleCount(10, quality, 4);
        for (let i = 0; i < embers; i++) {
          const a = (i / embers) * Math.PI * 2;
          spawnCube({
            x,
            y: 0.5,
            z,
            vx: Math.cos(a) * (1.2 + Math.random() * 1.1),
            vy: 1.8 + Math.random() * 1.6,
            vz: Math.sin(a) * (1.2 + Math.random() * 1.1),
            gravity: -2.2,
            colorHex: i % 2 === 0 ? '#F97316' : '#EF4444',
            scale: 0.14,
            duration: 0.52,
          });
        }
        addSpectacle({
          kind: params.kind,
          root,
          elapsed: 0,
          duration: 0.52,
          x,
          z,
          radius: 1.25,
          colorHex: '#F97316',
          phaseFlag: false,
          disposables,
          update: (_dt, p) => {
            halo.scale.setScalar(0.35 + p * 1.45);
            ringMat.opacity = (1 - p) * 0.85;
          },
        });
        break;
      }

      case 'fire_meteor': {
        // 500ms glowing crimson floor telegraph -> massive flaming meteor slam -> 3s charred floor embers!
        const root = new THREE.Group();
        const disposables: Array<{ dispose: () => void }> = [];
        const warnMat = new THREE.MeshBasicMaterial({
          color: '#EF4444',
          transparent: true,
          opacity: 0.78,
          side: THREE.DoubleSide,
          depthWrite: false,
        });
        const charMat = new THREE.MeshBasicMaterial({
          color: '#451A03',
          transparent: true,
          opacity: 0,
          side: THREE.DoubleSide,
          depthWrite: false,
        });
        const meteorMat = new THREE.MeshStandardMaterial({
          color: '#7C2D12',
          emissive: '#F97316',
          emissiveIntensity: 1.4,
          roughness: 0.5,
        });
        disposables.push(warnMat, charMat, meteorMat);

        const warnRing = new THREE.Mesh(sharedRingGeo, warnMat);
        warnRing.rotation.x = -Math.PI / 2;
        warnRing.position.set(x, 0.09, z);
        warnRing.scale.setScalar(radius * 1.15);
        root.add(warnRing);

        const charDisc = new THREE.Mesh(new THREE.CircleGeometry(radius * 0.95, 16), charMat);
        disposables.push(charDisc.geometry);
        charDisc.rotation.x = -Math.PI / 2;
        charDisc.position.set(x, 0.06, z);
        root.add(charDisc);

        const meteor = new THREE.Mesh(sharedRockGeo, meteorMat);
        meteor.scale.setScalar(1.35);
        meteor.position.set(x + 1.4, 8.5, z - 1.4);
        root.add(meteor);

        let exploded = false;
        let emberTick = 0;
        const duration = 3.5; // 0.5s telegraph/fall + 3.0s smoldering floor embers
        addSpectacle({
          kind: params.kind,
          root,
          elapsed: 0,
          duration,
          x,
          z,
          radius,
          colorHex: '#F97316',
          phaseFlag: false,
          disposables,
          update: (dt, p) => {
            const t = p * duration;
            if (t < 0.5) {
              const fallP = t / 0.5;
              warnMat.opacity = 0.45 + Math.sin(t * 28) * 0.35;
              meteor.visible = true;
              meteor.position.set(
                x + (1 - fallP) * 1.4,
                0.55 + (1 - fallP) * 7.8,
                z - (1 - fallP) * 1.4,
              );
              meteor.rotation.x += dt * 7;
              meteor.rotation.y += dt * 9;
            } else {
              meteor.visible = false;
              warnRing.visible = false;
              if (!exploded) {
                exploded = true;
                const blastCubes = scaleParticleCount(16, quality, 7);
                for (let i = 0; i < blastCubes; i++) {
                  const a = (i / blastCubes) * Math.PI * 2;
                  const spd = 1.6 + Math.random() * 2.2;
                  spawnCube({
                    x,
                    y: 0.45,
                    z,
                    vx: Math.cos(a) * spd,
                    vy: 2.2 + Math.random() * 2.4,
                    vz: Math.sin(a) * spd,
                    gravity: -5.0,
                    colorHex: i % 3 === 0 ? '#FEF08A' : i % 2 === 0 ? '#F97316' : '#EF4444',
                    scale: 0.19,
                    duration: 0.7,
                  });
                }
              }
              const burnRemain = Math.max(0, 1 - (t - 0.5) / 3.0);
              charMat.opacity = burnRemain * 0.72;
              emberTick += dt;
              const emberRate = quality === 'battery' ? 0.28 : 0.13;
              if (emberTick >= emberRate && burnRemain > 0.1) {
                emberTick = 0;
                const a = Math.random() * Math.PI * 2;
                const r = Math.random() * radius * 0.85;
                spawnCube({
                  x: x + Math.cos(a) * r,
                  y: 0.12,
                  z: z + Math.sin(a) * r,
                  vx: (Math.random() - 0.5) * 0.35,
                  vy: 1.1 + Math.random() * 0.7,
                  vz: (Math.random() - 0.5) * 0.35,
                  gravity: -0.4,
                  colorHex: Math.random() > 0.4 ? '#F97316' : '#EF4444',
                  scale: 0.1,
                  duration: 0.65,
                });
              }
            }
          },
        });
        break;
      }

      // -----------------------------------------------------------------------
      // ELEMENT 3: AIR (Wind Mint #A7F3D0 & Silver #E2E8F0)
      // -----------------------------------------------------------------------
      case 'air_slice': {
        const root = new THREE.Group();
        const disposables: Array<{ dispose: () => void }> = [];
        const mat = new THREE.MeshBasicMaterial({
          color: '#A7F3D0',
          transparent: true,
          opacity: 0.88,
          side: THREE.DoubleSide,
          depthWrite: false,
        });
        disposables.push(mat);
        const blade = new THREE.Mesh(sharedArcGeo, mat);
        blade.rotation.x = -Math.PI / 2;
        root.position.set(x, y, z);
        root.add(blade);
        const streaks = scaleParticleCount(6, quality, 3);
        for (let i = 0; i < streaks; i++) {
          const a = (i / streaks) * Math.PI * 2;
          spawnCube({
            x,
            y,
            z,
            vx: Math.cos(a) * 2.2,
            vy: 0.6 + Math.random() * 0.9,
            vz: Math.sin(a) * 2.2,
            gravity: -0.8,
            colorHex: i % 2 === 0 ? '#A7F3D0' : '#E2E8F0',
            scale: 0.1,
            duration: 0.34,
          });
        }
        addSpectacle({
          kind: params.kind,
          root,
          elapsed: 0,
          duration: 0.32,
          x,
          z,
          radius: 1.15,
          colorHex: '#A7F3D0',
          phaseFlag: false,
          disposables,
          update: (dt, p) => {
            blade.rotation.z += dt * 16;
            const s = 0.6 + p * 0.85;
            root.scale.setScalar(s);
            mat.opacity = (1 - p) * 0.88;
          },
        });
        break;
      }

      case 'air_cyclone': {
        // Tall spinning stack of translucent wind-rings lifting tiny dust cubes!
        const root = new THREE.Group();
        const disposables: Array<{ dispose: () => void }> = [];
        const ringCount = scaleParticleCount(5, quality, 3);
        const rings: Array<{ mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; baseY: number; baseR: number }> = [];
        for (let i = 0; i < ringCount; i++) {
          const mat = new THREE.MeshBasicMaterial({
            color: i % 2 === 0 ? '#A7F3D0' : '#E2E8F0',
            transparent: true,
            opacity: 0.72,
            side: THREE.DoubleSide,
            depthWrite: false,
          });
          disposables.push(mat);
          const m = new THREE.Mesh(sharedRingGeo, mat);
          m.rotation.x = -Math.PI / 2;
          const baseY = 0.25 + i * 0.52;
          const baseR = 0.55 + i * 0.22;
          m.position.set(x, baseY, z);
          m.scale.setScalar(baseR);
          root.add(m);
          rings.push({ mesh: m, mat, baseY, baseR });
        }
        let dustTick = 0;
        addSpectacle({
          kind: params.kind,
          root,
          elapsed: 0,
          duration: 1.45,
          x,
          z,
          radius: 1.4,
          colorHex: '#A7F3D0',
          phaseFlag: false,
          disposables,
          update: (dt, p) => {
            const fade = p > 0.75 ? (1 - p) / 0.25 : 1;
            rings.forEach((r, idx) => {
              r.mesh.rotation.z += dt * (8 + idx * 2.2);
              r.mesh.position.x = x + Math.cos(p * 14 + idx) * 0.14;
              r.mesh.position.z = z + Math.sin(p * 14 + idx) * 0.14;
              r.mat.opacity = fade * 0.72;
            });
            dustTick += dt;
            const rate = quality === 'battery' ? 0.18 : 0.08;
            if (dustTick >= rate && fade > 0.2) {
              dustTick = 0;
              const a = Math.random() * Math.PI * 2;
              spawnCube({
                x: x + Math.cos(a) * 0.65,
                y: 0.18,
                z: z + Math.sin(a) * 0.65,
                vx: -Math.sin(a) * 1.4,
                vy: 2.3 + Math.random() * 0.9,
                vz: Math.cos(a) * 1.4,
                gravity: -0.4,
                colorHex: '#E2E8F0',
                scale: 0.09,
                duration: 0.6,
              });
            }
          },
        });
        break;
      }

      case 'air_chain': {
        // Jagged silver-mint lightning arc from caster to target!
        const root = new THREE.Group();
        const disposables: Array<{ dispose: () => void }> = [];
        const tx = params.targetX ?? x + 1.4;
        const tz = params.targetZ ?? z;
        const boltMat = new THREE.MeshBasicMaterial({
          color: '#E2E8F0',
          transparent: true,
          opacity: 0.96,
          depthWrite: false,
        });
        const glowMat = new THREE.MeshBasicMaterial({
          color: '#A7F3D0',
          transparent: true,
          opacity: 0.88,
          depthWrite: false,
        });
        disposables.push(boltMat, glowMat);
        const segs = 6;
        for (let i = 0; i < segs; i++) {
          const t0 = i / segs;
          const t1 = (i + 1) / segs;
          const midT = (t0 + t1) * 0.5;
          const jitter = (i % 2 === 0 ? 1 : -1) * 0.22;
          const mx = x + (tx - x) * midT + jitter * 0.45;
          const mz = z + (tz - z) * midT - jitter * 0.45;
          const segLen = Math.hypot((tx - x) / segs, (tz - z) / segs) + 0.18;
          const seg = new THREE.Mesh(sharedCubeGeo, i % 2 === 0 ? boltMat : glowMat);
          seg.position.set(mx, 1.05 + jitter * 0.35, mz);
          seg.scale.set(0.11, 0.11, segLen);
          seg.rotation.y = Math.atan2(tx - x, tz - z) + (i % 2 === 0 ? 0.22 : -0.22);
          root.add(seg);
        }
        addSpectacle({
          kind: params.kind,
          root,
          elapsed: 0,
          duration: 0.34,
          x,
          z,
          radius: 1.2,
          colorHex: '#A7F3D0',
          phaseFlag: false,
          disposables,
          update: (_dt, p) => {
            const flicker = p < 0.45 ? 1 : (1 - p) / 0.55;
            boltMat.opacity = flicker * 0.96;
            glowMat.opacity = flicker * 0.88;
          },
        });
        break;
      }

      // -----------------------------------------------------------------------
      // ELEMENT 4: WATER (Tide Blue #0284C7 & Cyan #38BDF8)
      // -----------------------------------------------------------------------
      case 'water_splash': {
        const drops = scaleParticleCount(10, quality, 4);
        for (let i = 0; i < drops; i++) {
          const a = (i / drops) * Math.PI * 2;
          spawnCube({
            x,
            y: 0.55,
            z,
            vx: Math.cos(a) * (1.4 + Math.random() * 1.1),
            vy: 1.7 + Math.random() * 1.4,
            vz: Math.sin(a) * (1.4 + Math.random() * 1.1),
            gravity: -8.0,
            colorHex: i % 2 === 0 ? '#38BDF8' : '#0284C7',
            scale: 0.13,
            duration: 0.46,
          });
        }
        break;
      }

      case 'water_prison': {
        // Floating translucent sapphire water-sphere (1.6s) encasing target!
        const root = new THREE.Group();
        const disposables: Array<{ dispose: () => void }> = [];
        const mat = new THREE.MeshStandardMaterial({
          color: '#0284C7',
          emissive: '#38BDF8',
          emissiveIntensity: 0.45,
          transparent: true,
          opacity: 0.46,
          roughness: 0.15,
          metalness: 0.1,
          depthWrite: false,
        });
        const rimMat = new THREE.MeshBasicMaterial({
          color: '#7DD3FC',
          transparent: true,
          opacity: 0.55,
          wireframe: true,
          depthWrite: false,
        });
        disposables.push(mat, rimMat);
        const sphere = new THREE.Mesh(sharedSphereGeo, mat);
        sphere.position.set(x, 0.95, z);
        sphere.scale.setScalar(0.88);
        const cage = new THREE.Mesh(sharedSphereGeo, rimMat);
        cage.position.set(x, 0.95, z);
        cage.scale.setScalar(0.92);
        root.add(sphere, cage);
        addSpectacle({
          kind: params.kind,
          root,
          elapsed: 0,
          duration: 1.6,
          x,
          z,
          radius: 0.95,
          colorHex: '#38BDF8',
          phaseFlag: false,
          disposables,
          update: (dt, p) => {
            sphere.rotation.y += dt * 1.8;
            cage.rotation.y -= dt * 2.4;
            const bob = Math.sin(p * Math.PI * 3) * 0.08;
            sphere.position.y = 0.95 + bob;
            cage.position.y = 0.95 + bob;
            const fade = p > 0.8 ? (1 - p) / 0.2 : 1;
            mat.opacity = fade * 0.46;
            rimMat.opacity = fade * 0.55;
          },
        });
        break;
      }

      case 'water_maelstrom': {
        // Dark-cyan swirling floor vortex!
        const root = new THREE.Group();
        const disposables: Array<{ dispose: () => void }> = [];
        const outerMat = new THREE.MeshBasicMaterial({
          color: '#0284C7',
          transparent: true,
          opacity: 0.78,
          side: THREE.DoubleSide,
          depthWrite: false,
        });
        const innerMat = new THREE.MeshBasicMaterial({
          color: '#38BDF8',
          transparent: true,
          opacity: 0.82,
          side: THREE.DoubleSide,
          depthWrite: false,
        });
        disposables.push(outerMat, innerMat);
        const r1 = new THREE.Mesh(sharedRingGeo, outerMat);
        r1.rotation.x = -Math.PI / 2;
        r1.position.set(x, 0.09, z);
        const r2 = new THREE.Mesh(sharedRingGeo, innerMat);
        r2.rotation.x = -Math.PI / 2;
        r2.position.set(x, 0.13, z);
        root.add(r1, r2);
        const drops = scaleParticleCount(12, quality, 5);
        for (let i = 0; i < drops; i++) {
          const a = (i / drops) * Math.PI * 2;
          spawnCube({
            x: x + Math.cos(a) * radius,
            y: 0.28,
            z: z + Math.sin(a) * radius,
            vx: -Math.sin(a) * 1.4,
            vy: 0.8,
            vz: Math.cos(a) * 1.4,
            gravity: -1.5,
            colorHex: i % 2 === 0 ? '#38BDF8' : '#0284C7',
            scale: 0.13,
            duration: 0.85,
            pullTarget: { x, y: 0.25, z, strength: 4.0 },
          });
        }
        addSpectacle({
          kind: params.kind,
          root,
          elapsed: 0,
          duration: 1.5,
          x,
          z,
          radius,
          colorHex: '#38BDF8',
          phaseFlag: false,
          disposables,
          update: (dt, p) => {
            r1.rotation.z += dt * 4.5;
            r2.rotation.z -= dt * 6.5;
            r1.scale.setScalar(radius * (0.95 + Math.sin(p * 12) * 0.08));
            r2.scale.setScalar(radius * 0.62);
            const fade = p > 0.78 ? (1 - p) / 0.22 : 1;
            outerMat.opacity = fade * 0.78;
            innerMat.opacity = fade * 0.82;
          },
        });
        break;
      }

      // -----------------------------------------------------------------------
      // ELEMENT 5: HEALING (Emerald #10B981 & Warm Gold #FEF08A)
      // -----------------------------------------------------------------------
      case 'healing_pulse': {
        const root = new THREE.Group();
        const disposables: Array<{ dispose: () => void }> = [];
        const crossMat = new THREE.MeshBasicMaterial({
          color: '#10B981',
          transparent: true,
          opacity: 0.95,
          depthWrite: false,
        });
        const ringMat = new THREE.MeshBasicMaterial({
          color: '#FEF08A',
          transparent: true,
          opacity: 0.78,
          side: THREE.DoubleSide,
          depthWrite: false,
        });
        disposables.push(crossMat, ringMat);
        const crosses: THREE.Group[] = [];
        const crossCount = scaleParticleCount(4, quality, 2);
        for (let i = 0; i < crossCount; i++) {
          const cg = new THREE.Group();
          const a = (i / crossCount) * Math.PI * 2;
          cg.add(new THREE.Mesh(sharedCrossHGeo, crossMat), new THREE.Mesh(sharedCrossVGeo, crossMat));
          cg.position.set(x + Math.cos(a) * 0.45, 0.4 + i * 0.2, z + Math.sin(a) * 0.45);
          root.add(cg);
          crosses.push(cg);
        }
        const ring = new THREE.Mesh(sharedRingGeo, ringMat);
        ring.rotation.x = -Math.PI / 2;
        ring.position.set(x, 0.2, z);
        root.add(ring);
        addSpectacle({
          kind: params.kind,
          root,
          elapsed: 0,
          duration: 0.85,
          x,
          z,
          radius: 1.0,
          colorHex: '#10B981',
          phaseFlag: false,
          disposables,
          update: (dt, p) => {
            crosses.forEach((c) => {
              c.position.y += dt * 1.45;
              c.rotation.y += dt * 3.0;
            });
            ring.position.y = 0.2 + p * 1.4;
            ring.scale.setScalar(0.65 + p * 0.45);
            crossMat.opacity = 1 - p;
            ringMat.opacity = (1 - p) * 0.78;
          },
        });
        break;
      }

      case 'healing_dome': {
        // Radiant emerald-gold Sanctuary Dome shimmering over the party!
        const root = new THREE.Group();
        const disposables: Array<{ dispose: () => void }> = [];
        const domeMat = new THREE.MeshBasicMaterial({
          color: '#10B981',
          transparent: true,
          opacity: 0.32,
          side: THREE.DoubleSide,
          depthWrite: false,
        });
        const wireMat = new THREE.MeshBasicMaterial({
          color: '#FEF08A',
          transparent: true,
          opacity: 0.48,
          wireframe: true,
          depthWrite: false,
        });
        disposables.push(domeMat, wireMat);
        const dome = new THREE.Mesh(sharedDomeGeo, domeMat);
        dome.position.set(x, 0.05, z);
        dome.scale.setScalar(radius * 1.1);
        const wire = new THREE.Mesh(sharedDomeGeo, wireMat);
        wire.position.set(x, 0.05, z);
        wire.scale.setScalar(radius * 1.12);
        root.add(dome, wire);
        const petals = scaleParticleCount(12, quality, 5);
        for (let i = 0; i < petals; i++) {
          const a = (i / petals) * Math.PI * 2;
          const r = 0.3 + Math.random() * radius * 0.9;
          spawnCube({
            x: x + Math.cos(a) * r,
            y: 0.25,
            z: z + Math.sin(a) * r,
            vx: (Math.random() - 0.5) * 0.3,
            vy: 1.6 + Math.random() * 1.1,
            vz: (Math.random() - 0.5) * 0.3,
            gravity: -0.2,
            colorHex: i % 2 === 0 ? '#FEF08A' : '#10B981',
            scale: 0.11,
            duration: 1.0,
          });
        }
        addSpectacle({
          kind: params.kind,
          root,
          elapsed: 0,
          duration: 1.3,
          x,
          z,
          radius,
          colorHex: '#10B981',
          phaseFlag: false,
          disposables,
          update: (dt, p) => {
            wire.rotation.y += dt * 1.2;
            const env = p < 0.18 ? p / 0.18 : p > 0.72 ? (1 - p) / 0.28 : 1;
            domeMat.opacity = env * 0.32;
            wireMat.opacity = env * 0.48;
          },
        });
        break;
      }

      // -----------------------------------------------------------------------
      // ELEMENT 6: ULTRA-RARE LIGHT (Celestial Gold #FACC15 & Pure White #FEF9C3)
      // -----------------------------------------------------------------------
      case 'light_beam': {
        const root = new THREE.Group();
        const disposables: Array<{ dispose: () => void }> = [];
        const beamMat = new THREE.MeshBasicMaterial({
          color: '#FEF9C3',
          transparent: true,
          opacity: 0.86,
          side: THREE.DoubleSide,
          depthWrite: false,
        });
        const haloMat = new THREE.MeshBasicMaterial({
          color: '#FACC15',
          transparent: true,
          opacity: 0.9,
          side: THREE.DoubleSide,
          depthWrite: false,
        });
        disposables.push(beamMat, haloMat);
        const beam = new THREE.Mesh(sharedBeamGeo, beamMat);
        beam.position.set(x, 4.7, z);
        beam.scale.set(0.55, 1, 0.55);
        const halo = new THREE.Mesh(sharedRingGeo, haloMat);
        halo.rotation.x = -Math.PI / 2;
        halo.position.set(x, 0.14, z);
        root.add(beam, halo);
        addSpectacle({
          kind: params.kind,
          root,
          elapsed: 0,
          duration: 0.55,
          x,
          z,
          radius: 1.1,
          colorHex: '#FACC15',
          phaseFlag: false,
          disposables,
          update: (_dt, p) => {
            beam.scale.set(0.55 * (1 - p * 0.4), 1, 0.55 * (1 - p * 0.4));
            halo.scale.setScalar(0.5 + p * 1.2);
            beamMat.opacity = (1 - p) * 0.86;
            haloMat.opacity = (1 - p) * 0.9;
          },
        });
        break;
      }

      case 'light_pillar': {
        // SOLAR JUDGMENT: Towering white-gold celestial sky-pillar + concentric golden halo rings!
        const root = new THREE.Group();
        const disposables: Array<{ dispose: () => void }> = [];
        const coreBeamMat = new THREE.MeshBasicMaterial({
          color: '#FEF9C3',
          transparent: true,
          opacity: 0.92,
          side: THREE.DoubleSide,
          depthWrite: false,
        });
        const outerBeamMat = new THREE.MeshBasicMaterial({
          color: '#FACC15',
          transparent: true,
          opacity: 0.55,
          side: THREE.DoubleSide,
          depthWrite: false,
        });
        const haloMat1 = new THREE.MeshBasicMaterial({
          color: '#FACC15',
          transparent: true,
          opacity: 0.92,
          side: THREE.DoubleSide,
          depthWrite: false,
        });
        const haloMat2 = new THREE.MeshBasicMaterial({
          color: '#FEF9C3',
          transparent: true,
          opacity: 0.82,
          side: THREE.DoubleSide,
          depthWrite: false,
        });
        disposables.push(coreBeamMat, outerBeamMat, haloMat1, haloMat2);

        const coreBeam = new THREE.Mesh(sharedBeamGeo, coreBeamMat);
        coreBeam.position.set(x, 4.75, z);
        coreBeam.scale.set(0.95, 1.1, 0.95);
        const outerBeam = new THREE.Mesh(sharedBeamGeo, outerBeamMat);
        outerBeam.position.set(x, 4.75, z);
        outerBeam.scale.set(1.55, 1.1, 1.55);
        const halo1 = new THREE.Mesh(sharedRingGeo, haloMat1);
        halo1.rotation.x = -Math.PI / 2;
        halo1.position.set(x, 0.14, z);
        const halo2 = new THREE.Mesh(sharedRingGeo, haloMat2);
        halo2.rotation.x = -Math.PI / 2;
        halo2.position.set(x, 0.2, z);
        root.add(coreBeam, outerBeam, halo1, halo2);

        const sparks = scaleParticleCount(16, quality, 7);
        for (let i = 0; i < sparks; i++) {
          const a = (i / sparks) * Math.PI * 2;
          spawnCube({
            x,
            y: 0.35 + Math.random() * 1.5,
            z,
            vx: Math.cos(a) * (1.8 + Math.random() * 1.6),
            vy: 2.2 + Math.random() * 2.2,
            vz: Math.sin(a) * (1.8 + Math.random() * 1.6),
            gravity: -2.0,
            colorHex: i % 2 === 0 ? '#FEF9C3' : '#FACC15',
            scale: 0.16,
            duration: 0.85,
          });
        }

        addSpectacle({
          kind: params.kind,
          root,
          elapsed: 0,
          duration: 1.25,
          x,
          z,
          radius: Math.max(2.0, radius),
          colorHex: '#FACC15',
          phaseFlag: false,
          disposables,
          update: (dt, p) => {
            outerBeam.rotation.y += dt * 3.5;
            const env = p < 0.15 ? p / 0.15 : 1 - (p - 0.15) / 0.85;
            coreBeamMat.opacity = Math.max(0, env * 0.94);
            outerBeamMat.opacity = Math.max(0, env * 0.56);
            halo1.scale.setScalar(0.6 + p * 3.1);
            halo2.scale.setScalar(0.4 + p * 2.2);
            haloMat1.opacity = (1 - p) * 0.92;
            haloMat2.opacity = (1 - p) * 0.82;
          },
        });
        break;
      }

      // -----------------------------------------------------------------------
      // ELEMENT 7: ULTRA-RARE DARKNESS (Void Indigo #1E1B4B & Abyssal Magenta #C026D3)
      // -----------------------------------------------------------------------
      case 'darkness_wisp': {
        const wisps = scaleParticleCount(10, quality, 4);
        for (let i = 0; i < wisps; i++) {
          const a = (i / wisps) * Math.PI * 2;
          spawnCube({
            x: x + Math.cos(a) * 0.65,
            y: 0.85,
            z: z + Math.sin(a) * 0.65,
            vx: -Math.cos(a) * 1.3,
            vy: 0.9 + Math.random() * 0.8,
            vz: -Math.sin(a) * 1.3,
            gravity: -0.5,
            colorHex: i % 2 === 0 ? '#C026D3' : '#1E1B4B',
            scale: 0.14,
            duration: 0.55,
          });
        }
        break;
      }

      case 'darkness_singularity': {
        // ECLIPSE OBLIVION: Hovering black-cored void sphere rimmed in #C026D3, pulls particles inward for 450ms -> implodes!
        const root = new THREE.Group();
        const disposables: Array<{ dispose: () => void }> = [];
        const coreMat = new THREE.MeshBasicMaterial({
          color: '#090714',
          transparent: true,
          opacity: 0.96,
        });
        const rimMat = new THREE.MeshBasicMaterial({
          color: '#C026D3',
          transparent: true,
          opacity: 0.85,
          wireframe: true,
          depthWrite: false,
        });
        const shockMat = new THREE.MeshBasicMaterial({
          color: '#C026D3',
          transparent: true,
          opacity: 0,
          side: THREE.DoubleSide,
          depthWrite: false,
        });
        const indigoMat = new THREE.MeshBasicMaterial({
          color: '#1E1B4B',
          transparent: true,
          opacity: 0,
          side: THREE.DoubleSide,
          depthWrite: false,
        });
        disposables.push(coreMat, rimMat, shockMat, indigoMat);

        const core = new THREE.Mesh(sharedSphereGeo, coreMat);
        core.position.set(x, 1.35, z);
        const rim = new THREE.Mesh(sharedSphereGeo, rimMat);
        rim.position.set(x, 1.35, z);
        const shock = new THREE.Mesh(sharedRingGeo, shockMat);
        shock.rotation.x = -Math.PI / 2;
        shock.position.set(x, 0.15, z);
        const indigoRing = new THREE.Mesh(sharedRingGeo, indigoMat);
        indigoRing.rotation.x = -Math.PI / 2;
        indigoRing.position.set(x, 0.11, z);
        root.add(core, rim, shock, indigoRing);

        // Spawn inward-pulling abyssal motes immediately during 450ms charge phase
        const pullCount = scaleParticleCount(16, quality, 7);
        for (let i = 0; i < pullCount; i++) {
          const a = (i / pullCount) * Math.PI * 2;
          const dist = 1.6 + Math.random() * 1.1;
          spawnCube({
            x: x + Math.cos(a) * dist,
            y: 0.5 + Math.random() * 1.6,
            z: z + Math.sin(a) * dist,
            vx: 0,
            vy: 0,
            vz: 0,
            gravity: 0,
            colorHex: i % 2 === 0 ? '#C026D3' : '#312E81',
            scale: 0.14,
            duration: 0.46,
            pullTarget: { x, y: 1.35, z, strength: 14.0 },
          });
        }

        let imploded = false;
        const duration = 1.15; // 0.45s pull + 0.7s dark shockwave implosion
        addSpectacle({
          kind: params.kind,
          root,
          elapsed: 0,
          duration,
          x,
          z,
          radius: Math.max(2.0, radius),
          colorHex: '#C026D3',
          phaseFlag: false,
          disposables,
          update: (dt, p) => {
            const t = p * duration;
            rim.rotation.y += dt * 5.5;
            rim.rotation.x += dt * 3.2;
            if (t < 0.45) {
              const cp = t / 0.45;
              const s = 0.4 + cp * 0.58;
              core.scale.setScalar(s);
              rim.scale.setScalar(s * 1.16);
            } else {
              const bp = (t - 0.45) / (duration - 0.45);
              if (!imploded) {
                imploded = true;
                const burst = scaleParticleCount(16, quality, 7);
                for (let i = 0; i < burst; i++) {
                  const a = (i / burst) * Math.PI * 2;
                  const spd = 2.4 + Math.random() * 2.0;
                  spawnCube({
                    x,
                    y: 1.25,
                    z,
                    vx: Math.cos(a) * spd,
                    vy: (Math.random() - 0.25) * 2.4,
                    vz: Math.sin(a) * spd,
                    gravity: -2.2,
                    colorHex: i % 2 === 0 ? '#C026D3' : '#1E1B4B',
                    scale: 0.17,
                    duration: 0.62,
                  });
                }
              }
              const collapse = Math.max(0.01, 1 - bp * 2.4);
              core.scale.setScalar(collapse);
              rim.scale.setScalar(collapse * 1.2);
              coreMat.opacity = collapse;
              rimMat.opacity = collapse * 0.85;
              shock.scale.setScalar(0.5 + bp * 3.4);
              indigoRing.scale.setScalar(0.4 + bp * 2.7);
              shockMat.opacity = (1 - bp) * 0.92;
              indigoMat.opacity = (1 - bp) * 0.8;
            }
          },
        });
        break;
      }
    }

    return shake;
  };

  const tick = (dt: number, _elapsed: number) => {
    for (let i = spectacles.length - 1; i >= 0; i--) {
      const s = spectacles[i];
      s.elapsed += dt;
      if (s.elapsed >= s.duration) {
        group.remove(s.root);
        s.disposables.forEach((d) => d.dispose());
        spectacles.splice(i, 1);
        continue;
      }
      const p = Math.min(1, s.elapsed / Math.max(0.01, s.duration));
      s.update(dt, p);
    }

    for (let i = cubes.length - 1; i >= 0; i--) {
      const c = cubes[i];
      c.elapsed += dt;
      if (c.elapsed >= c.duration) {
        group.remove(c.mesh);
        c.mat.dispose();
        cubes.splice(i, 1);
        continue;
      }
      if (c.pullTarget) {
        c.mesh.position.x += (c.pullTarget.x - c.mesh.position.x) * Math.min(1, dt * c.pullTarget.strength);
        c.mesh.position.y += (c.pullTarget.y - c.mesh.position.y) * Math.min(1, dt * c.pullTarget.strength);
        c.mesh.position.z += (c.pullTarget.z - c.mesh.position.z) * Math.min(1, dt * c.pullTarget.strength);
      } else {
        c.vy += c.gravity * dt;
        c.mesh.position.x += c.vx * dt;
        c.mesh.position.y = Math.max(0.06, c.mesh.position.y + c.vy * dt);
        c.mesh.position.z += c.vz * dt;
      }
      c.mesh.rotation.x += c.spinX * dt;
      c.mesh.rotation.y += c.spinY * dt;
      const p = c.elapsed / c.duration;
      c.mat.opacity = 1 - p;
      c.mesh.scale.setScalar(c.baseScale * (1 - p * 0.45));
    }
  };

  const clearAll = () => {
    for (const s of spectacles) {
      group.remove(s.root);
      s.disposables.forEach((d) => d.dispose());
    }
    spectacles.length = 0;
    for (const c of cubes) {
      group.remove(c.mesh);
      c.mat.dispose();
    }
    cubes.length = 0;
  };

  const dispose = () => {
    clearAll();
    sharedCubeGeo.dispose();
    sharedRockGeo.dispose();
    sharedRingGeo.dispose();
    sharedSpikeGeo.dispose();
    sharedSphereGeo.dispose();
    sharedDomeGeo.dispose();
    sharedBeamGeo.dispose();
    sharedArcGeo.dispose();
    sharedCrossHGeo.dispose();
    sharedCrossVGeo.dispose();
  };

  return {
    group,
    spawn,
    tick,
    clearAll,
    dispose,
    getActiveCount: () => spectacles.length + cubes.length,
  };
}
