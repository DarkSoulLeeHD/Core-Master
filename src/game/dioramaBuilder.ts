import * as THREE from 'three';
import { DUNGEON_THEMES, type DungeonThemeId } from './shopCatalog';

export interface BrazierAnimHandle {
  outerFlame: THREE.Mesh;
  innerFlame: THREE.Mesh;
  tipFlame: THREE.Mesh;
  light: THREE.PointLight;
  basePos: THREE.Vector3;
  phase: number;
}

export interface EmberParticle {
  originX: number;
  originY: number;
  originZ: number;
  x: number;
  y: number;
  z: number;
  vy: number;
  driftPhase: number;
  driftRadius: number;
  life: number;
  maxLife: number;
  baseScale: number;
  isCoreSpark: boolean;
}

export interface DungeonMasterHandle {
  root: THREE.Group;
  upperBody: THREE.Group;
  rightArmGroup: THREE.Group;
  staffCrystal: THREE.Mesh;
  leftEye: THREE.Mesh;
  rightEye: THREE.Mesh;
  overlordCrownGroup: THREE.Group;
}

export interface DioramaProgressionState {
  coreLevel: number;
  themeId: DungeonThemeId;
  hasOverlordCrown: boolean;
}

export interface DioramaHandles {
  root: THREE.Group;
  coreGroup: THREE.Group;
  coreOuterMesh: THREE.Mesh;
  coreInnerMesh: THREE.Mesh;
  coreRingGroup: THREE.Group;
  coreSecondRingGroup: THREE.Group;
  coreObelisksGroup: THREE.Group;
  coreCrownHaloGroup: THREE.Group;
  coreShardsGroup: THREE.Group;
  coreLight: THREE.PointLight;
  braziers: BrazierAnimHandle[];
  dungeonMaster: DungeonMasterHandle;
  emberMesh: THREE.InstancedMesh;
  embers: EmberParticle[];
  backdropMaterial: THREE.ShaderMaterial;
  syncProgression: (state: DioramaProgressionState) => void;
  disposables: Array<{ dispose: () => void }>;
}

/**
 * Generates a crisp procedural carved stone bump & subtle albedo texture
 * for the Roblox-inspired beveled obsidian tiles (100% zero external URLs).
 */
function createStoneTextures(maxAnisotropy: number): {
  bumpMap: THREE.CanvasTexture;
  tileAlbedoLight: THREE.CanvasTexture;
  tileAlbedoDark: THREE.CanvasTexture;
} {
  const size = 256;

  // Bump map with chiseled bevel frame + subtle basalt grain
  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d')!;
  bCtx.fillStyle = '#888888';
  bCtx.fillRect(0, 0, size, size);

  // Subtle stone grain speckles
  for (let i = 0; i < 900; i++) {
    const x = (i * 73) % size;
    const y = (i * 137) % size;
    const w = 2 + (i % 5);
    const h = 2 + ((i * 3) % 4);
    const shade = 115 + ((i * 29) % 45);
    bCtx.fillStyle = `rgb(${shade},${shade},${shade})`;
    bCtx.fillRect(x, y, w, h);
  }

  // Carved inner bevel groove
  bCtx.strokeStyle = '#383838';
  bCtx.lineWidth = 10;
  bCtx.strokeRect(10, 10, size - 20, size - 20);
  bCtx.strokeStyle = '#c4c4c4';
  bCtx.lineWidth = 3;
  bCtx.strokeRect(18, 18, size - 36, size - 36);

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.anisotropy = maxAnisotropy;

  const makeTileAlbedo = (baseHex: string, rimHex: string, crackHex: string) => {
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, size, size);

    // Subtle matte block speckles
    for (let i = 0; i < 240; i++) {
      const x = (i * 97 + 13) % size;
      const y = (i * 53 + 29) % size;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.08)';
      ctx.fillRect(x, y, 4 + (i % 8), 4 + (i % 6));
    }

    // Outer recessed mortar edge
    ctx.strokeStyle = '#0f1119';
    ctx.lineWidth = 14;
    ctx.strokeRect(0, 0, size, size);

    // Subtle highlighted beveled stone rim
    ctx.strokeStyle = rimHex;
    ctx.lineWidth = 3;
    ctx.strokeRect(14, 14, size - 28, size - 28);

    // Subtle chiseled stone fracture line
    ctx.strokeStyle = crackHex;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(42, 48);
    ctx.lineTo(74, 72);
    ctx.lineTo(66, 98);
    ctx.stroke();

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = maxAnisotropy;
    return tex;
  };

  return {
    bumpMap,
    tileAlbedoLight: makeTileAlbedo('#292D3F', 'rgba(130, 142, 180, 0.22)', 'rgba(11, 12, 18, 0.35)'),
    tileAlbedoDark: makeTileAlbedo('#1F2230', 'rgba(92, 102, 136, 0.2)', 'rgba(11, 12, 18, 0.4)'),
  };
}

/**
 * Generates a soft radial contact shadow texture for grounding props & actors.
 */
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
  grad.addColorStop(0, 'rgba(6, 7, 12, 0.75)');
  grad.addColorStop(0.55, 'rgba(6, 7, 12, 0.38)');
  grad.addColorStop(1, 'rgba(6, 7, 12, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function buildObsidianDiorama(
  scene: THREE.Scene,
  maxAnisotropy: number,
  enableShadows: boolean,
): DioramaHandles {
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  const root = new THREE.Group();
  scene.add(root);

  // 1. Atmospheric Crypt Sky Dome Backdrop (#0B0C12 top/edges -> #161224 behind Core)
  const backdropGeo = track(new THREE.SphereGeometry(28, 24, 16));
  const backdropMaterial = track(
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        uTopColor: { value: new THREE.Color('#0B0C12') },
        uMidColor: { value: new THREE.Color('#161224') },
        uBottomColor: { value: new THREE.Color('#090A0F') },
        uGlowStrength: { value: 1.0 },
      },
      vertexShader: `
        varying vec3 vWorldDir;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldDir = normalize(position);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 uTopColor;
        uniform vec3 uMidColor;
        uniform vec3 uBottomColor;
        uniform float uGlowStrength;
        varying vec3 vWorldDir;
        void main() {
          float y = vWorldDir.y;
          float horizonBand = exp(-pow((y - 0.04) * 3.4, 2.0));
          vec3 col = mix(uBottomColor, uTopColor, smoothstep(-0.35, 0.55, y));
          col = mix(col, uMidColor, horizonBand * 0.85 * uGlowStrength);
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    }),
  );
  const backdropMesh = new THREE.Mesh(backdropGeo, backdropMaterial);
  scene.add(backdropMesh);

  // Procedural stone textures & shared PBR materials
  const textures = createStoneTextures(maxAnisotropy);
  track(textures.bumpMap);
  track(textures.tileAlbedoLight);
  track(textures.tileAlbedoDark);

  const shadowTex = track(createContactShadowTexture());
  const contactShadowMat = track(
    new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.65,
    }),
  );
  const shadowDiscGeo = track(new THREE.CircleGeometry(1, 20));

  const addContactShadow = (x: number, y: number, z: number, radius: number) => {
    const disc = new THREE.Mesh(shadowDiscGeo, contactShadowMat);
    disc.rotation.x = -Math.PI / 2;
    disc.position.set(x, y, z);
    disc.scale.setScalar(radius);
    root.add(disc);
  };

  // Shared materials with deliberate roughness/metalness contrast (>= 0.25 diff)
  const matObsidianDeep = track(
    new THREE.MeshStandardMaterial({
      color: 0x141620,
      roughness: 0.82,
      metalness: 0.14,
      bumpMap: textures.bumpMap,
      bumpScale: 0.015,
    }),
  );
  const matObsidianPlinth = track(
    new THREE.MeshStandardMaterial({
      color: 0x0e1019,
      roughness: 0.88,
      metalness: 0.1,
    }),
  );
  const matTileDark = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.tileAlbedoDark,
      bumpMap: textures.bumpMap,
      bumpScale: 0.025,
      roughness: 0.78,
      metalness: 0.12,
    }),
  );
  const matTileLight = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.tileAlbedoLight,
      bumpMap: textures.bumpMap,
      bumpScale: 0.025,
      roughness: 0.72,
      metalness: 0.16,
    }),
  );
  const matForgedIron = track(
    new THREE.MeshStandardMaterial({
      color: 0x3c4257,
      roughness: 0.36,
      metalness: 0.78,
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
      emissiveIntensity: 0.35,
      roughness: 0.22,
      metalness: 0.9,
    }),
  );

  // =========================================================================
  // 2. RAISED 5x5 BLOCKY OBSIDIAN CHAMBER FLOOR & STEPPED PERIMETER
  // =========================================================================
  const floorGroup = new THREE.Group();
  root.add(floorGroup);

  const tileSize = 1.06;
  const tileGeo = track(new THREE.BoxGeometry(1.0, 0.22, 1.0));
  const tileBevelCapGeo = track(new THREE.BoxGeometry(0.92, 0.04, 0.92));

  for (let gx = -2; gx <= 2; gx++) {
    for (let gz = -2; gz <= 2; gz++) {
      const isAlt = (gx + gz) % 2 === 0;
      const tileMat = isAlt ? matTileLight : matTileDark;
      const tile = new THREE.Mesh(tileGeo, tileMat);
      const yJitter = isAlt ? 0.006 : 0;
      tile.position.set(gx * tileSize, -0.11 + yJitter, gz * tileSize);
      tile.receiveShadow = enableShadows;
      tile.castShadow = enableShadows;
      floorGroup.add(tile);

      // Subtle beveled top cap for crisp Roblox-style chunky stone read
      const cap = new THREE.Mesh(tileBevelCapGeo, tileMat);
      cap.position.set(gx * tileSize, 0.015 + yJitter, gz * tileSize);
      cap.receiveShadow = enableShadows;
      floorGroup.add(cap);
    }
  }

  // Chunky dark obsidian perimeter steps beneath the 5x5 grid
  const step1Geo = track(new THREE.BoxGeometry(5.85, 0.34, 5.85));
  const step1 = new THREE.Mesh(step1Geo, matObsidianDeep);
  step1.position.set(0, -0.34, 0);
  step1.receiveShadow = enableShadows;
  floorGroup.add(step1);

  const step2Geo = track(new THREE.BoxGeometry(6.55, 0.44, 6.55));
  const step2 = new THREE.Mesh(step2Geo, matObsidianPlinth);
  step2.position.set(0, -0.72, 0);
  floorGroup.add(step2);

  // Lower tapered monolith rock base so platform feels grounded in the dark crypt
  const underPlinthGeo = track(new THREE.CylinderGeometry(4.1, 2.7, 1.5, 4));
  const underPlinth = new THREE.Mesh(underPlinthGeo, matObsidianPlinth);
  underPlinth.rotation.y = Math.PI / 4;
  underPlinth.position.set(0, -1.65, 0);
  floorGroup.add(underPlinth);

  // Forged dark-iron perimeter rails + ornate gold corner trim brackets
  const railLongGeo = track(new THREE.BoxGeometry(5.6, 0.14, 0.18));
  const railSideGeo = track(new THREE.BoxGeometry(0.18, 0.14, 5.6));
  const railCoords: Array<[number, number, THREE.BoxGeometry]> = [
    [0, 2.86, railLongGeo],
    [0, -2.86, railLongGeo],
    [2.86, 0, railSideGeo],
    [-2.86, 0, railSideGeo],
  ];
  for (const [rx, rz, geo] of railCoords) {
    const rail = new THREE.Mesh(geo, matForgedIron);
    rail.position.set(rx, -0.14, rz);
    rail.receiveShadow = enableShadows;
    floorGroup.add(rail);
  }

  // Corner iron & gold studs on perimeter steps
  const cornerClampGeo = track(new THREE.BoxGeometry(0.46, 0.24, 0.46));
  const cornerGoldCapGeo = track(new THREE.BoxGeometry(0.24, 0.08, 0.24));
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const clamp = new THREE.Mesh(cornerClampGeo, matForgedIron);
      clamp.position.set(sx * 2.86, -0.12, sz * 2.86);
      floorGroup.add(clamp);

      const goldStud = new THREE.Mesh(cornerGoldCapGeo, matOrnateGold);
      goldStud.position.set(sx * 2.86, 0.03, sz * 2.86);
      floorGroup.add(goldStud);
    }
  }

  // =========================================================================
  // 3. CENTRAL CARVED OCTAGONAL PEDESTAL & FLOATING AMETHYST DUNGEON CORE
  // =========================================================================
  const altarGroup = new THREE.Group();
  root.add(altarGroup);
  addContactShadow(0, 0.042, 0, 1.48);

  // Tier 1: Wide octagonal-blocky base
  const altarBaseGeo = track(new THREE.CylinderGeometry(1.18, 1.32, 0.28, 8));
  const altarBase = new THREE.Mesh(altarBaseGeo, matObsidianDeep);
  altarBase.position.y = 0.16;
  altarBase.rotation.y = Math.PI / 8;
  altarBase.castShadow = enableShadows;
  altarBase.receiveShadow = enableShadows;
  altarGroup.add(altarBase);

  // Gold rune inlay ring between Tier 1 and Tier 2
  const altarGoldBandGeo = track(new THREE.CylinderGeometry(0.96, 1.0, 0.08, 8));
  const altarGoldBand = new THREE.Mesh(altarGoldBandGeo, matOrnateGold);
  altarGoldBand.position.y = 0.34;
  altarGoldBand.rotation.y = Math.PI / 8;
  altarGroup.add(altarGoldBand);

  // Tier 2: Mid carved obsidian shaft
  const altarMidGeo = track(new THREE.CylinderGeometry(0.76, 0.92, 0.46, 8));
  const altarMid = new THREE.Mesh(altarMidGeo, matTileDark);
  altarMid.position.y = 0.6;
  altarMid.rotation.y = Math.PI / 8;
  altarMid.castShadow = enableShadows;
  altarMid.receiveShadow = enableShadows;
  altarGroup.add(altarMid);

  // Tier 3: Upper altar crown slab
  const altarTopGeo = track(new THREE.CylinderGeometry(0.88, 0.72, 0.16, 8));
  const altarTop = new THREE.Mesh(altarTopGeo, matForgedIron);
  altarTop.position.y = 0.9;
  altarTop.rotation.y = Math.PI / 8;
  altarTop.castShadow = enableShadows;
  altarTop.receiveShadow = enableShadows;
  altarGroup.add(altarTop);

  // Glowing amethyst energy well inset on top of pedestal
  const wellMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x8b5cf6,
      emissive: 0x8b5cf6,
      emissiveIntensity: 1.45,
      roughness: 0.2,
    }),
  );
  const wellGeo = track(new THREE.CylinderGeometry(0.52, 0.52, 0.05, 8));
  const wellMesh = new THREE.Mesh(wellGeo, wellMat);
  wellMesh.position.y = 0.99;
  wellMesh.rotation.y = Math.PI / 8;
  altarGroup.add(wellMesh);

  // 4 upward-angled iron & gold cradle prongs around pedestal top
  const prongGeo = track(new THREE.BoxGeometry(0.14, 0.42, 0.16));
  const prongTipGeo = track(new THREE.BoxGeometry(0.12, 0.12, 0.12));
  for (let i = 0; i < 4; i++) {
    const angle = (i * Math.PI) / 2 + Math.PI / 4;
    const pGroup = new THREE.Group();
    pGroup.position.set(Math.cos(angle) * 0.72, 1.06, Math.sin(angle) * 0.72);
    pGroup.rotation.y = -angle;
    const prong = new THREE.Mesh(prongGeo, matForgedIron);
    prong.rotation.z = -0.26;
    prong.castShadow = enableShadows;
    pGroup.add(prong);

    const tip = new THREE.Mesh(prongTipGeo, matOrnateGold);
    tip.position.set(-0.07, 0.21, 0);
    tip.rotation.z = -0.26;
    pGroup.add(tip);
    altarGroup.add(pGroup);
  }

  // Floating Faceted Dungeon Core Group
  const coreGroup = new THREE.Group();
  coreGroup.position.set(0, 2.05, 0);
  root.add(coreGroup);

  // Outer faceted amethyst crystal (#8B5CF6)
  const coreOuterGeo = track(new THREE.OctahedronGeometry(0.56, 0));
  coreOuterGeo.scale(0.86, 1.42, 0.86);
  const coreOuterMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0x7c3aed,
      emissive: 0x6d28d9,
      emissiveIntensity: 0.72,
      roughness: 0.14,
      metalness: 0.12,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
      flatShading: true,
      transparent: true,
      opacity: 0.82,
    }),
  );
  const coreOuterMesh = new THREE.Mesh(coreOuterGeo, coreOuterMat);
  coreOuterMesh.castShadow = enableShadows;
  coreGroup.add(coreOuterMesh);

  // Inner radiant magenta heart crystal (#E879F9)
  const coreInnerGeo = track(new THREE.OctahedronGeometry(0.28, 0));
  coreInnerGeo.scale(0.82, 1.38, 0.82);
  const coreInnerMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xe879f9,
      emissive: 0xd946ef,
      emissiveIntensity: 1.45,
      roughness: 0.12,
      flatShading: true,
    }),
  );
  const coreInnerMesh = new THREE.Mesh(coreInnerGeo, coreInnerMat);
  coreGroup.add(coreInnerMesh);

  // Slowly tilting forged-iron & gold runic ring (#C89B3C)
  const coreRingGroup = new THREE.Group();
  coreGroup.add(coreRingGroup);

  const ringOuterGeo = track(new THREE.TorusGeometry(0.92, 0.042, 6, 8));
  const ringOuter = new THREE.Mesh(ringOuterGeo, matOrnateGold);
  ringOuter.rotation.x = Math.PI / 2;
  coreRingGroup.add(ringOuter);

  const ringInnerGeo = track(new THREE.TorusGeometry(0.83, 0.025, 6, 8));
  const ringInner = new THREE.Mesh(ringInnerGeo, matForgedIron);
  ringInner.rotation.x = Math.PI / 2;
  coreRingGroup.add(ringInner);

  // 4 Gold rune diamond accents mounted on the ring
  const runeGemGeo = track(new THREE.OctahedronGeometry(0.085, 0));
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    const gem = new THREE.Mesh(runeGemGeo, matBrightGold);
    gem.position.set(Math.cos(a) * 0.92, 0, Math.sin(a) * 0.92);
    coreRingGroup.add(gem);
  }

  // 4 Tiny orbiting amethyst crystal shards
  const coreShardsGroup = new THREE.Group();
  coreGroup.add(coreShardsGroup);
  const shardGeo = track(new THREE.OctahedronGeometry(0.08, 0));
  shardGeo.scale(0.7, 1.5, 0.7);
  const shardMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xc084fc,
      emissive: 0xa855f7,
      emissiveIntensity: 1.5,
      roughness: 0.2,
      flatShading: true,
    }),
  );
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + 0.4;
    const shard = new THREE.Mesh(shardGeo, shardMat);
    shard.position.set(
      Math.cos(a) * 1.18,
      (i % 2 === 0 ? 0.22 : -0.22),
      Math.sin(a) * 1.18,
    );
    shard.rotation.z = 0.25 * (i % 2 === 0 ? 1 : -1);
    coreShardsGroup.add(shard);
  }

  // Core Lv 4+: Second counter-rotating runic gold ring
  const coreSecondRingGroup = new THREE.Group();
  coreSecondRingGroup.visible = false;
  coreGroup.add(coreSecondRingGroup);
  const ring2Geo = track(new THREE.TorusGeometry(1.12, 0.036, 6, 8));
  const ring2Mesh = new THREE.Mesh(ring2Geo, matBrightGold);
  ring2Mesh.rotation.y = Math.PI / 3;
  coreSecondRingGroup.add(ring2Mesh);

  // Core Lv 5+: 4 Hovering Obsidian-Gold Obelisk Spires
  const coreObelisksGroup = new THREE.Group();
  coreObelisksGroup.visible = false;
  coreGroup.add(coreObelisksGroup);
  const obeliskGeo = track(new THREE.BoxGeometry(0.14, 0.56, 0.14));
  const obeliskTipGeo = track(new THREE.OctahedronGeometry(0.11, 0));
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + Math.PI / 4;
    const ob = new THREE.Group();
    ob.position.set(Math.cos(a) * 1.38, -0.05, Math.sin(a) * 1.38);
    const body = new THREE.Mesh(obeliskGeo, matForgedIron);
    const tip = new THREE.Mesh(obeliskTipGeo, shardMat);
    tip.position.y = 0.36;
    ob.add(body, tip);
    coreObelisksGroup.add(ob);
  }

  // Core Lv 6: Sovereign Golden Halo Crown Ring
  const coreCrownHaloGroup = new THREE.Group();
  coreCrownHaloGroup.visible = false;
  coreGroup.add(coreCrownHaloGroup);
  const haloGeo = track(new THREE.TorusGeometry(0.74, 0.042, 6, 12));
  const haloMesh = new THREE.Mesh(haloGeo, matBrightGold);
  haloMesh.rotation.x = Math.PI / 2;
  haloMesh.position.y = 0.96;
  coreCrownHaloGroup.add(haloMesh);
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI * 2) / 6;
    const spike = new THREE.Mesh(runeGemGeo, matBrightGold);
    spike.position.set(Math.cos(a) * 0.74, 1.07, Math.sin(a) * 0.74);
    coreCrownHaloGroup.add(spike);
  }

  // Amethyst Core PointLight
  const coreLight = new THREE.PointLight(0xa855f7, 7.5, 9.5, 1.7);
  coreLight.position.set(0, 2.05, 0);
  root.add(coreLight);

  // =========================================================================
  // 4. FOUR CORNER IRON BRAZIERS WITH LAYERED BLOCKY FLAMES
  // =========================================================================
  const braziers: BrazierAnimHandle[] = [];
  const brazierCorners: Array<[number, number]> = [
    [-2.08, -2.08],
    [2.08, -2.08],
    [-2.08, 2.08],
    [2.08, 2.08],
  ];

  const bPlinthGeo = track(new THREE.BoxGeometry(0.68, 0.18, 0.68));
  const bShaftGeo = track(new THREE.BoxGeometry(0.46, 0.72, 0.46));
  const bTrimGeo = track(new THREE.BoxGeometry(0.56, 0.1, 0.56));
  const bBasinGeo = track(new THREE.BoxGeometry(0.64, 0.22, 0.64));
  const bBarGeo = track(new THREE.BoxGeometry(0.08, 0.34, 0.08));
  const bCoalGeo = track(new THREE.BoxGeometry(0.46, 0.1, 0.46));

  const flameOuterGeo = track(new THREE.BoxGeometry(0.32, 0.42, 0.32));
  const flameInnerGeo = track(new THREE.BoxGeometry(0.22, 0.34, 0.22));
  const flameTipGeo = track(new THREE.BoxGeometry(0.13, 0.24, 0.13));

  const matCoal = track(
    new THREE.MeshStandardMaterial({
      color: 0x7c2d12,
      emissive: 0xea580c,
      emissiveIntensity: 1.4,
      roughness: 0.7,
    }),
  );
  const matFlameRed = track(
    new THREE.MeshStandardMaterial({
      color: 0xdc2626,
      emissive: 0xef4444,
      emissiveIntensity: 1.15,
      roughness: 0.25,
      transparent: true,
      opacity: 0.9,
    }),
  );
  const matFlameOrange = track(
    new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xea580c,
      emissiveIntensity: 1.35,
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

  brazierCorners.forEach(([bx, bz], idx) => {
    const bGroup = new THREE.Group();
    bGroup.position.set(bx, 0, bz);
    root.add(bGroup);
    addContactShadow(bx, 0.042, bz, 0.56);

    const plinth = new THREE.Mesh(bPlinthGeo, matObsidianDeep);
    plinth.position.y = 0.09;
    plinth.castShadow = enableShadows;
    plinth.receiveShadow = enableShadows;
    bGroup.add(plinth);

    const shaft = new THREE.Mesh(bShaftGeo, matTileDark);
    shaft.position.y = 0.54;
    shaft.castShadow = enableShadows;
    shaft.receiveShadow = enableShadows;
    bGroup.add(shaft);

    const goldRing = new THREE.Mesh(bTrimGeo, matOrnateGold);
    goldRing.position.y = 0.92;
    bGroup.add(goldRing);

    const basin = new THREE.Mesh(bBasinGeo, matForgedIron);
    basin.position.y = 1.08;
    basin.castShadow = enableShadows;
    bGroup.add(basin);

    // 4 Iron cage prongs on basin corners
    for (const cx of [-0.26, 0.26]) {
      for (const cz of [-0.26, 0.26]) {
        const bar = new THREE.Mesh(bBarGeo, matForgedIron);
        bar.position.set(cx, 1.32, cz);
        bGroup.add(bar);
      }
    }

    const coal = new THREE.Mesh(bCoalGeo, matCoal);
    coal.position.y = 1.22;
    bGroup.add(coal);

    // Layered animated blocky flames (#F59E0B & #EF4444)
    const outerFlame = new THREE.Mesh(flameOuterGeo, matFlameRed);
    outerFlame.position.set(0, 1.44, 0);
    outerFlame.rotation.y = Math.PI / 4;
    bGroup.add(outerFlame);

    const innerFlame = new THREE.Mesh(flameInnerGeo, matFlameOrange);
    innerFlame.position.set(0, 1.54, 0);
    bGroup.add(innerFlame);

    const tipFlame = new THREE.Mesh(flameTipGeo, matFlameTip);
    tipFlame.position.set(0, 1.72, 0);
    tipFlame.rotation.y = Math.PI / 4;
    bGroup.add(tipFlame);

    const light = new THREE.PointLight(0xf59e0b, 5.2, 6.2, 1.85);
    light.position.set(bx, 1.85, bz);
    root.add(light);

    braziers.push({
      outerFlame,
      innerFlame,
      tipFlame,
      light,
      basePos: new THREE.Vector3(bx, 1.44, bz),
      phase: idx * 1.57 + 0.3,
    });
  });

  // =========================================================================
  // 5. THE BLOCKY DUNGEON MASTER (ROBLOX-INSPIRED DARK-FANTASY HERO)
  // =========================================================================
  const dmRoot = new THREE.Group();
  dmRoot.position.set(-1.18, 0.02, 1.15);
  dmRoot.rotation.y = 0.54; // Standing front-left, angled slightly toward viewer
  root.add(dmRoot);
  addContactShadow(-1.18, 0.044, 1.15, 0.62);

  const matCloak = track(
    new THREE.MeshStandardMaterial({
      color: 0x141620,
      roughness: 0.85,
      metalness: 0.08,
    }),
  );
  const matCloakTrim = track(
    new THREE.MeshStandardMaterial({
      color: 0x222536,
      roughness: 0.72,
      metalness: 0.15,
    }),
  );
  const matShadowFace = track(
    new THREE.MeshBasicMaterial({
      color: 0x05060a,
    }),
  );
  const matAmethystEye = track(
    new THREE.MeshStandardMaterial({
      color: 0xe879f9,
      emissive: 0xd946ef,
      emissiveIntensity: 1.65,
      roughness: 0.12,
    }),
  );

  // Grounded boots & lower robe skirt (bottom-center pivot)
  const bootGeo = track(new THREE.BoxGeometry(0.24, 0.22, 0.3));
  const leftBoot = new THREE.Mesh(bootGeo, matForgedIron);
  leftBoot.position.set(-0.16, 0.11, 0.02);
  leftBoot.castShadow = enableShadows;
  dmRoot.add(leftBoot);

  const rightBoot = new THREE.Mesh(bootGeo, matForgedIron);
  rightBoot.position.set(0.16, 0.11, 0.02);
  rightBoot.castShadow = enableShadows;
  dmRoot.add(rightBoot);

  const skirtGeo = track(new THREE.BoxGeometry(0.66, 0.56, 0.44));
  const skirt = new THREE.Mesh(skirtGeo, matCloak);
  skirt.position.set(0, 0.44, 0);
  skirt.castShadow = enableShadows;
  skirt.receiveShadow = enableShadows;
  dmRoot.add(skirt);

  // Gold lower robe vertical tabard strip
  const tabardGeo = track(new THREE.BoxGeometry(0.2, 0.52, 0.46));
  const tabard = new THREE.Mesh(tabardGeo, matCloakTrim);
  tabard.position.set(0, 0.46, 0.01);
  dmRoot.add(tabard);

  const tabardGoldHemGeo = track(new THREE.BoxGeometry(0.24, 0.05, 0.47));
  const tabardGoldHem = new THREE.Mesh(tabardGoldHemGeo, matOrnateGold);
  tabardGoldHem.position.set(0, 0.21, 0.01);
  dmRoot.add(tabardGoldHem);

  // Upper body group (for breathing animation)
  const upperBody = new THREE.Group();
  upperBody.position.set(0, 0.72, 0);
  dmRoot.add(upperBody);

  // Torso cloak block
  const torsoGeo = track(new THREE.BoxGeometry(0.68, 0.62, 0.4));
  const torso = new THREE.Mesh(torsoGeo, matCloak);
  torso.position.set(0, 0.31, 0);
  torso.castShadow = enableShadows;
  upperBody.add(torso);

  // Ornate belt + gold buckle
  const beltGeo = track(new THREE.BoxGeometry(0.71, 0.1, 0.43));
  const belt = new THREE.Mesh(beltGeo, matForgedIron);
  belt.position.set(0, 0.06, 0);
  upperBody.add(belt);

  const buckleGeo = track(new THREE.BoxGeometry(0.16, 0.13, 0.46));
  const buckle = new THREE.Mesh(buckleGeo, matBrightGold);
  buckle.position.set(0, 0.06, 0);
  upperBody.add(buckle);

  // Flowing back cape slab
  const capeGeo = track(new THREE.BoxGeometry(0.7, 1.06, 0.08));
  const cape = new THREE.Mesh(capeGeo, matCloak);
  cape.position.set(0, -0.02, -0.25);
  cape.rotation.x = 0.12;
  cape.castShadow = enableShadows;
  upperBody.add(cape);

  // Broad shoulder mantle with gold trim (#C89B3C)
  const pauldronGeo = track(new THREE.BoxGeometry(0.28, 0.18, 0.46));
  const pauldronTrimGeo = track(new THREE.BoxGeometry(0.3, 0.05, 0.48));
  for (const sx of [-1, 1]) {
    const p = new THREE.Mesh(pauldronGeo, matCloakTrim);
    p.position.set(sx * 0.42, 0.56, 0);
    p.castShadow = enableShadows;
    upperBody.add(p);

    const pt = new THREE.Mesh(pauldronTrimGeo, matOrnateGold);
    pt.position.set(sx * 0.42, 0.65, 0);
    upperBody.add(pt);
  }

  // Hooded Head Assembly
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.88, 0.02);
  upperBody.add(headGroup);

  // Outer angular obsidian hood
  const hoodBackGeo = track(new THREE.BoxGeometry(0.56, 0.54, 0.54));
  const hoodBack = new THREE.Mesh(hoodBackGeo, matCloak);
  hoodBack.castShadow = enableShadows;
  headGroup.add(hoodBack);

  // Hood gold brow trim
  const hoodRimGeo = track(new THREE.BoxGeometry(0.58, 0.06, 0.57));
  const hoodRim = new THREE.Mesh(hoodRimGeo, matOrnateGold);
  hoodRim.position.set(0, 0.25, 0.01);
  headGroup.add(hoodRim);

  // Deep shadowed face recess
  const faceGeo = track(new THREE.BoxGeometry(0.42, 0.36, 0.08));
  const face = new THREE.Mesh(faceGeo, matShadowFace);
  face.position.set(0, -0.02, 0.25);
  headGroup.add(face);

  // Two crisp glowing amethyst eyes (#E879F9)
  const eyeGeo = track(new THREE.BoxGeometry(0.095, 0.052, 0.04));
  const leftEye = new THREE.Mesh(eyeGeo, matAmethystEye);
  leftEye.position.set(-0.095, 0.02, 0.29);
  headGroup.add(leftEye);

  const rightEye = new THREE.Mesh(eyeGeo, matAmethystEye);
  rightEye.position.set(0.095, 0.02, 0.29);
  headGroup.add(rightEye);

  // Horned Forged-Iron Overlord Crown (#3C4257)
  const crownBandGeo = track(new THREE.BoxGeometry(0.6, 0.1, 0.58));
  const crownBand = new THREE.Mesh(crownBandGeo, matForgedIron);
  crownBand.position.set(0, 0.31, 0);
  headGroup.add(crownBand);

  const crownCrestGeo = track(new THREE.BoxGeometry(0.12, 0.22, 0.1));
  const crownCrest = new THREE.Mesh(crownCrestGeo, matBrightGold);
  crownCrest.position.set(0, 0.42, 0.25);
  headGroup.add(crownCrest);

  // Left & right forged-iron horns
  const hornBaseGeo = track(new THREE.BoxGeometry(0.11, 0.26, 0.11));
  const hornTipGeo = track(new THREE.BoxGeometry(0.08, 0.22, 0.08));
  for (const sx of [-1, 1]) {
    const hGroup = new THREE.Group();
    hGroup.position.set(sx * 0.28, 0.36, 0.06);
    hGroup.rotation.z = -sx * 0.32;
    const hBase = new THREE.Mesh(hornBaseGeo, matForgedIron);
    hBase.position.y = 0.12;
    hGroup.add(hBase);

    const hTip = new THREE.Mesh(hornTipGeo, matForgedIron);
    hTip.position.set(sx * 0.04, 0.32, 0);
    hTip.rotation.z = sx * 0.24;
    hGroup.add(hTip);
    headGroup.add(hGroup);
  }

  // Step 9: Permanent Rank S Mythic Overlord Golden Crown (visible when Rank S unlocked!)
  const overlordCrownGroup = new THREE.Group();
  overlordCrownGroup.position.set(0, 0.34, 0);
  overlordCrownGroup.visible = false;
  const sovereignBandGeo = track(new THREE.BoxGeometry(0.64, 0.13, 0.62));
  const sovereignBand = new THREE.Mesh(sovereignBandGeo, matBrightGold);
  overlordCrownGroup.add(sovereignBand);
  const spireGeo = track(new THREE.BoxGeometry(0.1, 0.24, 0.09));
  for (const [sx, sy, sz] of [
    [0, 0.18, 0.28],
    [-0.22, 0.15, 0.24],
    [0.22, 0.15, 0.24],
    [-0.27, 0.13, 0],
    [0.27, 0.13, 0],
  ] as const) {
    const sp = new THREE.Mesh(spireGeo, matBrightGold);
    sp.position.set(sx, sy, sz);
    overlordCrownGroup.add(sp);
  }
  const crownGemGeo = track(new THREE.OctahedronGeometry(0.095, 0));
  const crownGem = new THREE.Mesh(crownGemGeo, matAmethystEye);
  crownGem.position.set(0, 0.19, 0.33);
  overlordCrownGroup.add(crownGem);
  headGroup.add(overlordCrownGroup);

  // Left Arm (resting calmly)
  const armGeo = track(new THREE.BoxGeometry(0.22, 0.54, 0.24));
  const gloveGeo = track(new THREE.BoxGeometry(0.2, 0.14, 0.22));
  const leftArmGroup = new THREE.Group();
  leftArmGroup.position.set(-0.46, 0.48, 0);
  leftArmGroup.rotation.z = 0.08;
  const leftArm = new THREE.Mesh(armGeo, matCloak);
  leftArm.position.y = -0.24;
  leftArm.castShadow = enableShadows;
  leftArmGroup.add(leftArm);
  const leftGlove = new THREE.Mesh(gloveGeo, matForgedIron);
  leftGlove.position.y = -0.52;
  leftArmGroup.add(leftGlove);
  upperBody.add(leftArmGroup);

  // Right Arm + Tall Dark-Iron Overlord Staff with Miniature Glowing Crystal
  const rightArmGroup = new THREE.Group();
  rightArmGroup.position.set(0.46, 0.48, 0.04);
  rightArmGroup.rotation.x = -0.38;
  upperBody.add(rightArmGroup);

  const rightArm = new THREE.Mesh(armGeo, matCloak);
  rightArm.position.y = -0.24;
  rightArm.castShadow = enableShadows;
  rightArmGroup.add(rightArm);

  const rightGlove = new THREE.Mesh(gloveGeo, matForgedIron);
  rightGlove.position.y = -0.52;
  rightArmGroup.add(rightGlove);

  // Staff Assembly attached to right hand
  const staffGroup = new THREE.Group();
  staffGroup.position.set(0.02, -0.52, 0.08);
  staffGroup.rotation.x = 0.36; // Keep staff nearly upright
  rightArmGroup.add(staffGroup);

  const staffShaftGeo = track(new THREE.BoxGeometry(0.075, 2.05, 0.075));
  const staffShaft = new THREE.Mesh(staffShaftGeo, matForgedIron);
  staffShaft.position.y = 0.36;
  staffShaft.castShadow = enableShadows;
  staffGroup.add(staffShaft);

  const staffCollarGeo = track(new THREE.BoxGeometry(0.14, 0.1, 0.14));
  const staffCollar = new THREE.Mesh(staffCollarGeo, matOrnateGold);
  staffCollar.position.y = 1.36;
  staffGroup.add(staffCollar);

  // Staff cradle prongs
  const sProngGeo = track(new THREE.BoxGeometry(0.045, 0.24, 0.045));
  for (const sx of [-1, 1]) {
    const sp = new THREE.Mesh(sProngGeo, matOrnateGold);
    sp.position.set(sx * 0.1, 1.5, 0);
    sp.rotation.z = -sx * 0.2;
    staffGroup.add(sp);
  }

  // Miniature glowing purple crystal atop the staff
  const staffCrystalGeo = track(new THREE.OctahedronGeometry(0.14, 0));
  staffCrystalGeo.scale(0.85, 1.35, 0.85);
  const staffCrystalMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xc084fc,
      emissive: 0xe879f9,
      emissiveIntensity: 2.2,
      roughness: 0.15,
      flatShading: true,
    }),
  );
  const staffCrystal = new THREE.Mesh(staffCrystalGeo, staffCrystalMat);
  staffCrystal.position.y = 1.62;
  staffGroup.add(staffCrystal);

  // =========================================================================
  // 6. DRIFTING EMBER & ARCANE MOTES (POOLED InstancedMesh — ZERO GC)
  // =========================================================================
  const EMBER_COUNT = 64;
  const emberGeo = track(new THREE.BoxGeometry(0.075, 0.075, 0.075));
  const emberMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.92,
    }),
  );
  const emberMesh = new THREE.InstancedMesh(emberGeo, emberMat, EMBER_COUNT);
  emberMesh.frustumCulled = false;
  root.add(emberMesh);

  const embers: EmberParticle[] = [];
  const cEmberOrange = new THREE.Color('#F59E0B');
  const cEmberGold = new THREE.Color('#FBBF24');
  const cSparkMagenta = new THREE.Color('#E879F9');
  const cSparkAmethyst = new THREE.Color('#8B5CF6');

  for (let i = 0; i < EMBER_COUNT; i++) {
    const isCoreSpark = i % 3 === 0;
    let ox = 0;
    let oy = 1.5;
    let oz = 0;

    if (isCoreSpark) {
      const a = (i * 2.399) % (Math.PI * 2);
      const r = 0.55 + ((i * 17) % 100) * 0.009;
      ox = Math.cos(a) * r;
      oy = 1.15 + ((i * 7) % 10) * 0.06;
      oz = Math.sin(a) * r;
    } else {
      const b = brazierCorners[i % brazierCorners.length];
      ox = b[0] + ((((i * 13) % 10) - 5) * 0.045);
      oy = 1.55;
      oz = b[1] + ((((i * 23) % 10) - 5) * 0.045);
    }

    const maxLife = 2.1 + ((i * 37) % 100) * 0.025;
    embers.push({
      originX: ox,
      originY: oy,
      originZ: oz,
      x: ox,
      y: oy,
      z: oz,
      vy: isCoreSpark ? 0.34 + ((i % 5) * 0.06) : 0.62 + ((i % 6) * 0.1),
      driftPhase: i * 0.9,
      driftRadius: isCoreSpark ? 0.18 : 0.12,
      life: ((i * 0.41) % maxLife),
      maxLife,
      baseScale: isCoreSpark ? 0.7 + (i % 3) * 0.22 : 0.6 + (i % 4) * 0.2,
      isCoreSpark,
    });

    if (isCoreSpark) {
      emberMesh.setColorAt(i, i % 2 === 0 ? cSparkMagenta : cSparkAmethyst);
    } else {
      emberMesh.setColorAt(i, i % 2 === 0 ? cEmberOrange : cEmberGold);
    }
  }
  if (emberMesh.instanceColor) {
    emberMesh.instanceColor.needsUpdate = true;
  }

  // =========================================================================
  // 7. STUDIO DARK-FANTASY 3-POINT LIGHTING RIG
  // =========================================================================
  // Cool arcane sky / obsidian ground fill
  const hemiLight = new THREE.HemisphereLight(0x635599, 0x0b0c12, 0.92);
  scene.add(hemiLight);

  // Warm key directional light (single shadow caster with tight frustum)
  const keyLight = new THREE.DirectionalLight(0xffdfb8, 1.35);
  keyLight.position.set(5.5, 9.5, 6.5);
  if (enableShadows) {
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 2;
    keyLight.shadow.camera.far = 22;
    const d = 5.4;
    keyLight.shadow.camera.left = -d;
    keyLight.shadow.camera.right = d;
    keyLight.shadow.camera.top = d;
    keyLight.shadow.camera.bottom = -d;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
  }
  scene.add(keyLight);

  // Crisp violet rim backlight to separate dark obsidian silhouettes from the void
  const rimLight = new THREE.DirectionalLight(0x8b5cf6, 1.05);
  rimLight.position.set(-5.0, 4.5, -6.0);
  scene.add(rimLight);

  // Step 9: Live progression mirror (Core Lv 1-6, Active 3D Theme, Rank S Overlord Crown)
  const themeTintLight = new THREE.Color();
  const themeTintDark = new THREE.Color();
  const flameColor = new THREE.Color();
  const accentColor = new THREE.Color();

  const syncProgression = ({
    coreLevel,
    themeId,
    hasOverlordCrown,
  }: DioramaProgressionState) => {
    const lv = Math.max(1, Math.min(6, Math.round(coreLevel || 1)));
    const theme = DUNGEON_THEMES.find((t) => t.id === themeId) ?? DUNGEON_THEMES[0];

    // 1. Core Level 1-6 physical scale, rings, obelisks & sovereign golden halo
    const coreScale = 0.96 + (lv - 1) * 0.07;
    coreOuterMesh.scale.setScalar(coreScale);
    coreInnerMesh.scale.setScalar(coreScale);
    coreOuterMat.emissiveIntensity = 0.65 + (lv - 1) * 0.14;
    coreInnerMat.emissiveIntensity = 1.35 + (lv - 1) * 0.16;
    coreRingGroup.visible = lv >= 1;
    coreRingGroup.scale.setScalar(lv >= 3 ? 1.08 : 0.95);
    coreSecondRingGroup.visible = lv >= 4;
    coreObelisksGroup.visible = lv >= 5;
    coreCrownHaloGroup.visible = lv >= 6;
    altarGoldBand.visible = lv >= 2;

    // 2. Active 3D Dungeon Theme tinting on stone floor, plinth, flames & backdrop glow
    if (theme.id === 'obsidian_crypt') {
      matTileLight.color.setHex(0xffffff);
      matTileDark.color.setHex(0xffffff);
      matObsidianDeep.color.setHex(0x141620);
      matObsidianPlinth.color.setHex(0x0e1019);
      matFlameRed.color.setHex(0xdc2626);
      matFlameRed.emissive.setHex(0xef4444);
      matFlameOrange.color.setHex(0xf59e0b);
      matFlameOrange.emissive.setHex(0xea580c);
      matFlameTip.color.setHex(0xfbbf24);
      matFlameTip.emissive.setHex(0xf59e0b);
      backdropMaterial.uniforms.uMidColor.value.set('#161224');
      rimLight.color.setHex(0x8b5cf6);
      coreLight.color.setHex(0xa855f7);
    } else {
      themeTintLight.set(theme.tileLightHex).lerp(new THREE.Color('#ffffff'), 0.42);
      themeTintDark.set(theme.tileDarkHex).lerp(new THREE.Color('#ffffff'), 0.34);
      matTileLight.color.copy(themeTintLight);
      matTileDark.color.copy(themeTintDark);
      matObsidianDeep.color.set(theme.wallHex);
      matObsidianPlinth.color.set(theme.wallHex).multiplyScalar(0.75);

      flameColor.set(theme.flameHex);
      accentColor.set(theme.accentHex);
      matFlameRed.color.copy(flameColor).multiplyScalar(0.78);
      matFlameRed.emissive.copy(flameColor).multiplyScalar(0.85);
      matFlameOrange.color.copy(flameColor);
      matFlameOrange.emissive.copy(flameColor);
      matFlameTip.color.copy(flameColor).lerp(new THREE.Color('#ffffff'), 0.38);
      matFlameTip.emissive.copy(flameColor);
      backdropMaterial.uniforms.uMidColor.value
        .set('#0E0F18')
        .lerp(accentColor, 0.24);
      rimLight.color.copy(accentColor);
      coreLight.color.copy(lv >= 6 ? new THREE.Color('#FACC15').lerp(accentColor, 0.5) : accentColor);
    }

    const lightCol = new THREE.Color(theme.flameHex);
    for (const b of braziers) {
      b.light.color.copy(lightCol);
    }

    // 3. Rank S Golden Overlord Crown on standing Dungeon Master
    overlordCrownGroup.visible = Boolean(hasOverlordCrown);
  };

  return {
    root,
    coreGroup,
    coreOuterMesh,
    coreInnerMesh,
    coreRingGroup,
    coreSecondRingGroup,
    coreObelisksGroup,
    coreCrownHaloGroup,
    coreShardsGroup,
    coreLight,
    braziers,
    dungeonMaster: {
      root: dmRoot,
      upperBody,
      rightArmGroup,
      staffCrystal,
      leftEye,
      rightEye,
      overlordCrownGroup,
    },
    emberMesh,
    embers,
    backdropMaterial,
    syncProgression,
    disposables,
  };
}
