import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  buildObsidianDiorama,
  type DioramaHandles,
} from '../game/dioramaBuilder';
import {
  clampOrbitOffsets,
  computeIdleOrbitAngle,
  dampScalar,
} from '../game/splashTimeline';
import type { VisualQuality } from '../game/settings';
import type { DungeonThemeId } from '../game/shopCatalog';

export type DioramaCameraMode = 'splash' | 'menu' | 'zooming' | 'staging';

interface ObsidianDioramaProps {
  visualQuality: VisualQuality;
  cameraMode: DioramaCameraMode;
  dragEnabled: boolean;
  coreLevel?: number;
  themeId?: DungeonThemeId;
  hasOverlordCrown?: boolean;
  onUserDragStart: () => void;
}

// Pre-allocated scratch objects for zero-GC render loop
const _mat4 = new THREE.Matrix4();
const _pos = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _scale = new THREE.Vector3();
const _euler = new THREE.Euler();
const _camPos = new THREE.Vector3();
const _lookTarget = new THREE.Vector3();

function detectSoftwareWebGL(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export function ObsidianDiorama({
  visualQuality,
  cameraMode,
  dragEnabled,
  coreLevel = 1,
  themeId = 'obsidian_crypt',
  hasOverlordCrown = false,
  onUserDragStart,
}: ObsidianDioramaProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const dioramaRef = useRef<DioramaHandles | null>(null);

  // Store mutable props in refs so React updates never tear down WebGLRenderer
  const qualityRef = useRef<VisualQuality>(visualQuality);
  const modeRef = useRef<DioramaCameraMode>(cameraMode);
  const dragEnabledRef = useRef<boolean>(dragEnabled);
  const onDragStartRef = useRef<() => void>(onUserDragStart);
  const progressionRef = useRef({
    coreLevel,
    themeId,
    hasOverlordCrown,
  });

  useEffect(() => {
    qualityRef.current = visualQuality;
  }, [visualQuality]);

  useEffect(() => {
    modeRef.current = cameraMode;
  }, [cameraMode]);

  useEffect(() => {
    dragEnabledRef.current = dragEnabled;
  }, [dragEnabled]);

  useEffect(() => {
    onDragStartRef.current = onUserDragStart;
  }, [onUserDragStart]);

  useEffect(() => {
    progressionRef.current = { coreLevel, themeId, hasOverlordCrown };
    dioramaRef.current?.syncProgression(progressionRef.current);
  }, [coreLevel, themeId, hasOverlordCrown]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#0B0C12');
    scene.fog = new THREE.FogExp2(0x0b0c12, 0.044);

    const camera = new THREE.PerspectiveCamera(40, width / Math.max(1, height), 0.1, 80);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
      alpha: false,
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.14;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const canvas = renderer.domElement;
    canvas.style.display = 'block';
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.dataset.testid = 'obsidian-diorama-canvas';
    container.appendChild(canvas);

    // Mandatory studio environment reflections (RoomEnvironment) on all devices
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTarget = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    pmremGenerator.dispose();

    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const diorama = buildObsidianDiorama(scene, maxAniso, !isSoftwareGl);
    dioramaRef.current = diorama;
    diorama.syncProgression(progressionRef.current);

    // Pre-warm shaders once on GPU (skip on software WebGL)
    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Orbit & interaction state
    let isDragging = false;
    let activePointerId: number | null = null;
    let lastPointerX = 0;
    let lastPointerY = 0;
    let targetDragYaw = 0;
    let targetDragPitch = 0;
    let currentDragYaw = 0;
    let currentDragPitch = 0;
    let zoomBlend = 0; // 0 = menu framing, 1 = close Core staging framing
    let idleTime = 0;

    // WebGL context resilience
    const handleContextLost = (e: Event) => {
      e.preventDefault();
    };
    canvas.addEventListener('webglcontextlost', handleContextLost);

    // Touch / Mouse drag-to-orbit on open right-side 3D scene (X: 42%..100%)
    const onPointerDown = (e: PointerEvent) => {
      if (!dragEnabledRef.current || modeRef.current !== 'menu') return;
      const rect = canvas.getBoundingClientRect();
      const relX = (e.clientX - rect.left) / Math.max(1, rect.width);
      // Allow dragging across open right diorama zone (X >= 40%)
      if (relX < 0.4) return;
      isDragging = true;
      activePointerId = e.pointerId;
      lastPointerX = e.clientX;
      lastPointerY = e.clientY;
      canvas.setPointerCapture?.(e.pointerId);
      onDragStartRef.current();
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!isDragging || e.pointerId !== activePointerId) return;
      const dx = e.clientX - lastPointerX;
      const dy = e.clientY - lastPointerY;
      lastPointerX = e.clientX;
      lastPointerY = e.clientY;

      const clamped = clampOrbitOffsets(
        targetDragYaw - dx * 0.0046,
        targetDragPitch + dy * 0.0026,
      );
      targetDragYaw = clamped.yaw;
      targetDragPitch = clamped.pitch;
    };

    const endDrag = (e: PointerEvent) => {
      if (!isDragging || (activePointerId !== null && e.pointerId !== activePointerId)) {
        return;
      }
      isDragging = false;
      activePointerId = null;
      // Release smoothly glides back to 0 offset over ~1200ms via exponential damping
      targetDragYaw = 0;
      targetDragPitch = 0;
    };

    canvas.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', endDrag);
    window.addEventListener('pointercancel', endDrag);

    // ResizeObserver for crisp viewport sizing
    const handleResize = () => {
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / Math.max(1, h);
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    const resizeObserver = new ResizeObserver(handleResize);
    resizeObserver.observe(container);
    window.addEventListener('resize', handleResize);

    // Frame pacing loop (rAF on GPU, fenceSync afterDraw on software WebGL)
    let disposed = false;
    let frameId = 0;
    let lastTimestamp = performance.now();

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    };

    const updateScene = (dt: number) => {
      const isBattery = qualityRef.current === 'battery';
      const mode = modeRef.current;
      idleTime += dt;

      // 1. Floating Dungeon Core hover (2800ms sine bob) + spin
      const bobWave = Math.sin((idleTime * Math.PI * 2) / 2.8);
      diorama.coreGroup.position.y = 2.04 + bobWave * 0.14;
      diorama.coreOuterMesh.rotation.y += dt * 0.65;
      diorama.coreInnerMesh.rotation.y -= dt * 1.1;
      diorama.coreInnerMesh.rotation.x = Math.sin(idleTime * 1.4) * 0.22;

      // Tilting runic gold & iron ring
      diorama.coreRingGroup.rotation.y += dt * 0.42;
      diorama.coreRingGroup.rotation.x = 0.28 + Math.sin(idleTime * 0.8) * 0.14;
      diorama.coreRingGroup.rotation.z = Math.cos(idleTime * 0.65) * 0.16;

      // Orbiting crystal shards & Lv 4-6 Core upgrades
      diorama.coreShardsGroup.rotation.y -= dt * 0.55;
      if (diorama.coreSecondRingGroup.visible) {
        diorama.coreSecondRingGroup.rotation.y -= dt * 0.62;
        diorama.coreSecondRingGroup.rotation.z = -0.35 + Math.sin(idleTime * 0.9) * 0.16;
      }
      if (diorama.coreObelisksGroup.visible) {
        diorama.coreObelisksGroup.rotation.y += dt * 0.34;
        diorama.coreObelisksGroup.position.y = Math.sin(idleTime * 1.8) * 0.08;
      }
      if (diorama.coreCrownHaloGroup.visible) {
        diorama.coreCrownHaloGroup.rotation.y -= dt * 0.72;
      }
      diorama.coreLight.position.y = diorama.coreGroup.position.y;
      diorama.coreLight.intensity = 7.2 + bobWave * 1.1;

      // 2. 4 Corner Braziers: layered blocky flame flicker + warm orange light pools
      const flickerRate = isBattery ? 0.35 : 1.0;
      for (let i = 0; i < diorama.braziers.length; i++) {
        const b = diorama.braziers[i];
        const t = idleTime * flickerRate;
        const f1 = Math.sin(t * 9.5 + b.phase);
        const f2 = Math.cos(t * 14.3 + b.phase * 1.7);
        const flicker = isBattery ? 0.5 + f1 * 0.18 : 0.5 + f1 * 0.32 + f2 * 0.18;

        b.outerFlame.scale.set(
          0.92 + f1 * 0.08,
          0.88 + flicker * 0.34,
          0.92 - f2 * 0.07,
        );
        b.outerFlame.rotation.y = Math.PI / 4 + f2 * 0.12;

        b.innerFlame.scale.set(
          0.9 + f2 * 0.1,
          0.85 + flicker * 0.42,
          0.9 + f1 * 0.1,
        );
        b.innerFlame.position.y = 1.52 + flicker * 0.08;

        b.tipFlame.scale.setScalar(0.8 + flicker * 0.42);
        b.tipFlame.position.y = 1.7 + flicker * 0.14;
        b.tipFlame.rotation.y += dt * (isBattery ? 0.6 : 1.8);

        b.light.intensity = isBattery
          ? 4.6 + f1 * 0.35
          : 4.9 + f1 * 0.95 + f2 * 0.55;
      }

      // 3. Blocky Dungeon Master gentle 2400ms breathing & staff bobbing
      const breathPhase = (idleTime * Math.PI * 2) / 2.4;
      const breath = Math.sin(breathPhase);
      diorama.dungeonMaster.upperBody.position.y = 0.72 + breath * 0.022;
      diorama.dungeonMaster.rightArmGroup.rotation.x = -0.38 + breath * 0.055;
      diorama.dungeonMaster.staffCrystal.rotation.y += dt * 1.4;
      diorama.dungeonMaster.staffCrystal.position.y = 1.62 + Math.sin(breathPhase + 0.6) * 0.025;

      // 4. Pooled Ember & Arcane Spark Cubes (HIGH: 64 active, BATTERY: 22 active)
      const activeEmberLimit = isBattery ? 22 : diorama.embers.length;
      for (let i = 0; i < diorama.embers.length; i++) {
        const p = diorama.embers[i];
        if (i >= activeEmberLimit) {
          _scale.set(0, 0, 0);
          _pos.set(0, -10, 0);
          _quat.identity();
          _mat4.compose(_pos, _quat, _scale);
          diorama.emberMesh.setMatrixAt(i, _mat4);
          continue;
        }

        p.life += dt;
        if (p.life >= p.maxLife) {
          p.life -= p.maxLife;
        }
        const norm = p.life / p.maxLife;
        const fade = Math.sin(norm * Math.PI);
        const s = p.baseScale * fade;

        p.x = p.originX + Math.sin(idleTime * 1.9 + p.driftPhase) * p.driftRadius;
        p.y = p.originY + norm * p.vy * p.maxLife;
        p.z = p.originZ + Math.cos(idleTime * 1.6 + p.driftPhase) * p.driftRadius;

        _pos.set(p.x, p.y, p.z);
        _euler.set(idleTime * 1.2 + p.driftPhase, idleTime * 1.5, 0);
        _quat.setFromEuler(_euler);
        _scale.setScalar(s);
        _mat4.compose(_pos, _quat, _scale);
        diorama.emberMesh.setMatrixAt(i, _mat4);
      }
      diorama.emberMesh.instanceMatrix.needsUpdate = true;

      // 5. Camera Choreography:
      //    - Menu: regal ±14° idle sway + interactive ±45° yaw / ±10° pitch drag
      //      with smooth 1200ms spring-like exponential return on release.
      //    - Zooming/Staging: swoop forward into the glowing Dungeon Core!
      const isZoomTarget = mode === 'zooming' || mode === 'staging';
      zoomBlend = dampScalar(zoomBlend, isZoomTarget ? 1 : 0, isZoomTarget ? 5.2 : 6.0, dt);

      const dampLambda = isDragging ? 14.0 : 2.9; // ~1200ms glide back on release
      currentDragYaw = dampScalar(currentDragYaw, isZoomTarget ? 0 : targetDragYaw, dampLambda, dt);
      currentDragPitch = dampScalar(currentDragPitch, isZoomTarget ? 0 : targetDragPitch, dampLambda, dt);

      const idleOrbit = computeIdleOrbitAngle(idleTime) * (1 - zoomBlend * 0.75);
      const baseYaw = 0.42 + idleOrbit + currentDragYaw;
      const basePitch = 0.37 + currentDragPitch;

      // Menu orbit radius frames the entire 5x5 obsidian platform cleanly inside right 56%
      const menuRadius = 9.85;
      const stagingRadius = 5.35;
      const radius = menuRadius + (stagingRadius - menuRadius) * zoomBlend;
      const pitch = basePitch + (0.2 - basePitch) * zoomBlend;

      // Offset look target slightly to the left (-X in camera view) in menu mode
      // so the 5x5 diorama + Core center sits right around X: 66%, Y: 52%
      const aspectBoost = Math.max(0.75, Math.min(1.25, camera.aspect / 1.77));
      const leftOffsetScale = (1 - zoomBlend) * 1.68 * aspectBoost;
      const rightDirX = Math.cos(baseYaw);
      const rightDirZ = -Math.sin(baseYaw);

      const targetX = -rightDirX * leftOffsetScale;
      const targetY = 1.05 + zoomBlend * 0.62;
      const targetZ = -rightDirZ * leftOffsetScale;

      _lookTarget.set(targetX, targetY, targetZ);

      const horiz = Math.cos(pitch) * radius;
      _camPos.set(
        targetX + Math.sin(baseYaw) * horiz,
        targetY + Math.sin(pitch) * radius,
        targetZ + Math.cos(baseYaw) * horiz,
      );

      camera.position.copy(_camPos);
      camera.lookAt(_lookTarget);
    };

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const rawDt = (now - lastTimestamp) / 1000;
      lastTimestamp = now;
      const dt = Math.min(Math.max(rawDt, 0.001), 0.05);

      updateScene(dt);
      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    // Initial synchronous draw so first frame is immediately populated
    updateScene(0.016);
    renderer.render(scene, camera);
    if (isSoftwareGl) {
      afterDraw(tick);
    } else {
      frameId = requestAnimationFrame(tick);
    }

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      resizeObserver.disconnect();
      window.removeEventListener('resize', handleResize);
      canvas.removeEventListener('webglcontextlost', handleContextLost);
      canvas.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', endDrag);
      window.removeEventListener('pointercancel', endDrag);

      for (const item of diorama.disposables) {
        item.dispose();
      }
      dioramaRef.current = null;
      envTarget.dispose();
      renderer.dispose();
      if (canvas.parentElement === container) {
        container.removeChild(canvas);
      }
    };
  }, []);

  return (
    <div
      ref={mountRef}
      aria-label="Interactive 3D Obsidian Dungeon Core Diorama"
      className="fixed inset-0 z-0 w-full h-full overflow-hidden"
    />
  );
}
