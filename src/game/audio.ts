import {
  GameSettings,
  getEffectiveMusicGain,
  getEffectiveSfxGain,
} from './settings';
import type { MagicElementId } from './shopCatalog';

export type HapticStyle = 'light' | 'medium' | 'confirm' | 'urgent' | 'celebrate';
export type MusicLayerMode = 'build' | 'raid';

export interface MusicLayerTargets {
  buildGain: number;
  raidGain: number;
  bossGain: number;
}

/**
 * Pure helper computing smooth 3-layer music mix targets:
 * - Build / Main Menu: calm subterranean D-minor harp & drone
 * - Active Raid: rhythmic war-drums + low tension bass pulse
 * - Boss / Ultra-Rare Accent: dark choir/brass harmonic swell layered under war-drums
 */
export function computeMusicLayerTargets(
  mode: MusicLayerMode,
  bossOrUltraRareActive: boolean,
): MusicLayerTargets {
  if (mode === 'raid') {
    return {
      buildGain: 0.36,
      raidGain: 1.0,
      bossGain: bossOrUltraRareActive ? 1.0 : 0.0001,
    };
  }
  return {
    buildGain: 1.0,
    raidGain: 0.0001,
    bossGain: 0.0001,
  };
}

/**
 * Refined mobile haptic vibration patterns (Step 8):
 * - light: single crisp tick (button taps, tile placements, refunds, pickups)
 * - medium: crisp pulse (DM spells, Trap Overcharge, Capture chains)
 * - urgent: double buzz (Core damaged, Monster <30% HP danger)
 * - celebrate: rising triple pulse (Rank Up, Evolution, S-Rank Loot Drop)
 */
export function getHapticPattern(style: HapticStyle): number | number[] {
  switch (style) {
    case 'light':
      return 10;
    case 'medium':
      return 24;
    case 'urgent':
      return [34, 48, 42];
    case 'celebrate':
      return [18, 35, 28, 35, 48];
    case 'confirm':
    default:
      return [14, 28, 18];
  }
}

export interface SfxPolyphonyLimiter {
  canTrigger: (category: string, nowMs: number, minGapMs?: number) => boolean;
  reset: () => void;
}

/**
 * Smart anti-clutter limiter preventing audio distortion during 15-unit cavern brawls.
 */
export function createSfxLimiter(maxPerWindow = 6, windowMs = 180): SfxPolyphonyLimiter {
  const lastByCategory = new Map<string, number>();
  const recentTimestamps: number[] = [];

  return {
    canTrigger(category: string, nowMs: number, minGapMs = 75): boolean {
      const prev = lastByCategory.get(category) ?? -Infinity;
      if (nowMs - prev < minGapMs) return false;

      while (recentTimestamps.length > 0 && nowMs - recentTimestamps[0] > windowMs) {
        recentTimestamps.shift();
      }
      if (recentTimestamps.length >= maxPerWindow) return false;

      lastByCategory.set(category, nowMs);
      recentTimestamps.push(nowMs);
      return true;
    },
    reset(): void {
      lastByCategory.clear();
      recentTimestamps.length = 0;
    },
  };
}

// Haunting D-minor subterranean scale frequencies (D3..E5)
const HARP_NOTES_HZ = [
  293.66, // D4
  349.23, // F4
  440.0, // A4
  523.25, // C5
  587.33, // D5
  329.63, // E4
  220.0, // A3
];

class DungeonAudioEngine {
  private ctx: AudioContext | null = null;
  private musicMasterGain: GainNode | null = null;
  private buildLayerGain: GainNode | null = null;
  private raidLayerGain: GainNode | null = null;
  private bossLayerGain: GainNode | null = null;
  private sfxMasterGain: GainNode | null = null;
  private droneStarted = false;
  private pluckTimerId: number | null = null;
  private drumTimerId: number | null = null;
  private drumStep = 0;
  private musicMode: MusicLayerMode = 'build';
  private bossIntensity = false;
  private currentSettings: GameSettings | null = null;
  private noteIndex = 0;
  private sfxLimiter = createSfxLimiter(7, 175);

  public applySettings(settings: GameSettings): void {
    this.currentSettings = settings;
    if (!this.ctx || !this.musicMasterGain || !this.sfxMasterGain) return;

    const now = this.ctx.currentTime;
    const musicGain = getEffectiveMusicGain(settings) * 0.26;
    const sfxGain = getEffectiveSfxGain(settings) * 0.65;

    this.musicMasterGain.gain.cancelScheduledValues(now);
    this.musicMasterGain.gain.setTargetAtTime(musicGain, now, 0.08);

    this.sfxMasterGain.gain.cancelScheduledValues(now);
    this.sfxMasterGain.gain.setTargetAtTime(sfxGain, now, 0.04);
  }

  public setMusicState(mode: MusicLayerMode, bossOrUltraRareActive = false): void {
    this.musicMode = mode;
    this.bossIntensity = bossOrUltraRareActive;
    if (!this.ctx || !this.buildLayerGain || !this.raidLayerGain || !this.bossLayerGain) return;

    const now = this.ctx.currentTime;
    const targets = computeMusicLayerTargets(mode, bossOrUltraRareActive);
    // Smooth 600ms cross-fade (time constant 0.2s reaches ~95% in 600ms)
    this.buildLayerGain.gain.setTargetAtTime(targets.buildGain, now, 0.2);
    this.raidLayerGain.gain.setTargetAtTime(targets.raidGain, now, 0.2);
    this.bossLayerGain.gain.setTargetAtTime(targets.bossGain, now, 0.22);
  }

  public unlockAndStart(settings: GameSettings): void {
    this.currentSettings = settings;
    if (typeof window === 'undefined') return;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
      this.musicMasterGain = this.ctx.createGain();
      this.buildLayerGain = this.ctx.createGain();
      this.raidLayerGain = this.ctx.createGain();
      this.bossLayerGain = this.ctx.createGain();
      this.sfxMasterGain = this.ctx.createGain();

      // Gentle DynamicsCompressor on SFX bus keeps big 15-unit fights crisp and distortion-free
      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.value = -14;
      comp.knee.value = 18;
      comp.ratio.value = 5;
      comp.attack.value = 0.004;
      comp.release.value = 0.14;

      const initTargets = computeMusicLayerTargets(this.musicMode, this.bossIntensity);
      this.musicMasterGain.gain.value = 0.0001;
      this.buildLayerGain.gain.value = initTargets.buildGain;
      this.raidLayerGain.gain.value = initTargets.raidGain;
      this.bossLayerGain.gain.value = initTargets.bossGain;
      this.sfxMasterGain.gain.value = getEffectiveSfxGain(settings) * 0.65;

      this.buildLayerGain.connect(this.musicMasterGain);
      this.raidLayerGain.connect(this.musicMasterGain);
      this.bossLayerGain.connect(this.musicMasterGain);
      this.musicMasterGain.connect(this.ctx.destination);

      this.sfxMasterGain.connect(comp);
      comp.connect(this.ctx.destination);
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {
        // Autoplay restriction — will resume on next interaction
      });
    }

    if (!this.droneStarted && this.ctx.state === 'running') {
      this.startAmbientDrone();
    }
    this.applySettings(settings);
    this.setMusicState(this.musicMode, this.bossIntensity);
  }

  private startAmbientDrone(): void {
    if (
      !this.ctx ||
      !this.buildLayerGain ||
      !this.bossLayerGain ||
      this.droneStarted
    ) {
      return;
    }
    this.droneStarted = true;

    const now = this.ctx.currentTime;

    // LAYER 1: Warm subterranean D-minor drone
    const droneFilter = this.ctx.createBiquadFilter();
    droneFilter.type = 'lowpass';
    droneFilter.frequency.setValueAtTime(220, now);
    droneFilter.Q.setValueAtTime(1.4, now);
    droneFilter.connect(this.buildLayerGain);

    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(0.11, now);
    lfoGain.gain.setValueAtTime(65, now);
    lfo.connect(lfoGain);
    lfoGain.connect(droneFilter.frequency);
    lfo.start(now);

    const droneVoices = [
      { freq: 73.42, type: 'sawtooth' as OscillatorType, gain: 0.28 },
      { freq: 73.1, type: 'triangle' as OscillatorType, gain: 0.34 },
      { freq: 110.0, type: 'sine' as OscillatorType, gain: 0.2 },
      { freq: 87.31, type: 'sine' as OscillatorType, gain: 0.11 },
    ];

    for (const v of droneVoices) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = v.type;
      osc.frequency.setValueAtTime(v.freq, now);
      g.gain.setValueAtTime(v.gain, now);
      osc.connect(g);
      g.connect(droneFilter);
      osc.start(now);
    }

    // LAYER 3: Boss / Ultra-Rare dark choir/brass harmonic swell (D3 + A3 + F4 formant-filtered)
    const choirFilter = this.ctx.createBiquadFilter();
    choirFilter.type = 'bandpass';
    choirFilter.frequency.setValueAtTime(460, now);
    choirFilter.Q.setValueAtTime(2.2, now);
    choirFilter.connect(this.bossLayerGain);

    const choirLfo = this.ctx.createOscillator();
    const choirLfoGain = this.ctx.createGain();
    choirLfo.type = 'sine';
    choirLfo.frequency.setValueAtTime(0.35, now);
    choirLfoGain.gain.setValueAtTime(95, now);
    choirLfo.connect(choirLfoGain);
    choirLfoGain.connect(choirFilter.frequency);
    choirLfo.start(now);

    const bossVoices = [
      { freq: 146.83, type: 'sawtooth' as OscillatorType, gain: 0.22 },
      { freq: 220.0, type: 'sawtooth' as OscillatorType, gain: 0.18 },
      { freq: 349.23, type: 'triangle' as OscillatorType, gain: 0.14 },
    ];
    for (const bv of bossVoices) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = bv.type;
      osc.frequency.setValueAtTime(bv.freq, now);
      g.gain.setValueAtTime(bv.gain, now);
      osc.connect(g);
      g.connect(choirFilter);
      osc.start(now);
    }

    this.scheduleNextPluck();
    this.startRaidDrumPulse();
  }

  private startRaidDrumPulse(): void {
    if (this.drumTimerId !== null) {
      window.clearInterval(this.drumTimerId);
    }
    // 132 BPM eighth-note war-drum pulse (~227ms per step)
    this.drumTimerId = window.setInterval(() => {
      if (
        !this.ctx ||
        !this.raidLayerGain ||
        this.ctx.state !== 'running' ||
        this.musicMode !== 'raid' ||
        (this.currentSettings && getEffectiveMusicGain(this.currentSettings) <= 0)
      ) {
        return;
      }
      const step = this.drumStep % 8;
      this.drumStep += 1;
      const now = this.ctx.currentTime;

      // Deep war-drum hits on beats 0, 3, 4, 6
      if (step === 0 || step === 3 || step === 4 || step === 6) {
        const accent = step === 0 ? 1.0 : step === 4 ? 0.85 : 0.62;
        const drum = this.ctx.createOscillator();
        const env = this.ctx.createGain();
        drum.type = 'triangle';
        drum.frequency.setValueAtTime(step === 0 ? 112 : 94, now);
        drum.frequency.exponentialRampToValueAtTime(38, now + 0.18);
        env.gain.setValueAtTime(0.42 * accent, now);
        env.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
        drum.connect(env);
        env.connect(this.raidLayerGain);
        drum.start(now);
        drum.stop(now + 0.24);
      }

      // Low tension D-minor bass ostinato on steps 0, 2, 4, 6
      if (step % 2 === 0) {
        const bassNotes = [73.42, 73.42, 87.31, 65.41];
        const freq = bassNotes[(step / 2) % bassNotes.length];
        const bass = this.ctx.createOscillator();
        const lp = this.ctx.createBiquadFilter();
        const env = this.ctx.createGain();
        bass.type = 'sawtooth';
        bass.frequency.setValueAtTime(freq, now);
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(this.bossIntensity ? 340 : 230, now);
        env.gain.setValueAtTime(0.18, now);
        env.gain.exponentialRampToValueAtTime(0.001, now + 0.21);
        bass.connect(lp);
        lp.connect(env);
        env.connect(this.raidLayerGain);
        bass.start(now);
        bass.stop(now + 0.22);
      }

      // Metallic war-rim tick on steps 2 & 6 (plus extra double-time accent during Boss!)
      if (step === 2 || step === 6 || (this.bossIntensity && step === 7)) {
        const rim = this.ctx.createOscillator();
        const env = this.ctx.createGain();
        rim.type = 'square';
        rim.frequency.setValueAtTime(step === 7 ? 740 : 520, now);
        rim.frequency.exponentialRampToValueAtTime(180, now + 0.04);
        env.gain.setValueAtTime(0.08, now);
        env.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
        rim.connect(env);
        env.connect(this.raidLayerGain);
        rim.start(now);
        rim.stop(now + 0.055);
      }
    }, 227);
  }

  private scheduleNextPluck(): void {
    if (this.pluckTimerId !== null) {
      window.clearTimeout(this.pluckTimerId);
    }
    const delayMs = 3100 + Math.random() * 1900; // 3.1s - 5.0s
    this.pluckTimerId = window.setTimeout(() => {
      this.playAmbientPluck();
      this.scheduleNextPluck();
    }, delayMs);
  }

  private playAmbientPluck(): void {
    if (
      !this.ctx ||
      !this.musicMasterGain ||
      this.ctx.state !== 'running' ||
      (this.currentSettings && getEffectiveMusicGain(this.currentSettings) <= 0)
    ) {
      return;
    }

    const now = this.ctx.currentTime;
    const freq = HARP_NOTES_HZ[this.noteIndex % HARP_NOTES_HZ.length];
    this.noteIndex = (this.noteIndex + 1 + Math.floor(Math.random() * 2)) % HARP_NOTES_HZ.length;

    const osc = this.ctx.createOscillator();
    const overtone = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const env = this.ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now);

    overtone.type = 'sine';
    overtone.frequency.setValueAtTime(freq * 2, now);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1600, now);
    filter.frequency.exponentialRampToValueAtTime(360, now + 2.4);

    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(0.22, now + 0.025);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 2.8);

    const overGain = this.ctx.createGain();
    overGain.gain.setValueAtTime(0.08, now);

    osc.connect(filter);
    overtone.connect(overGain);
    overGain.connect(filter);
    filter.connect(env);
    env.connect(this.buildLayerGain ?? this.musicMasterGain);

    osc.start(now);
    overtone.start(now);
    osc.stop(now + 2.9);
    overtone.stop(now + 2.9);
  }

  private ensureReady(): boolean {
    if (this.currentSettings) {
      this.unlockAndStart(this.currentSettings);
    }
    return Boolean(
      this.ctx &&
        this.sfxMasterGain &&
        this.ctx.state === 'running' &&
        (!this.currentSettings ||
          getEffectiveSfxGain(this.currentSettings) > 0),
    );
  }

  // Deep crisp stone-click on standard button taps
  public playStoneClick(): void {
    if (!this.ensureReady() || !this.ctx || !this.sfxMasterGain) return;
    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(170, now);
    osc.frequency.exponentialRampToValueAtTime(68, now + 0.065);

    env.gain.setValueAtTime(0.45, now);
    env.gain.exponentialRampToValueAtTime(0.001, now + 0.075);

    osc.connect(env);
    env.connect(this.sfxMasterGain);
    osc.start(now);
    osc.stop(now + 0.08);

    // Crisp transient tap
    const tap = this.ctx.createOscillator();
    const tapEnv = this.ctx.createGain();
    tap.type = 'sine';
    tap.frequency.setValueAtTime(840, now);
    tap.frequency.exponentialRampToValueAtTime(240, now + 0.025);
    tapEnv.gain.setValueAtTime(0.18, now);
    tapEnv.gain.exponentialRampToValueAtTime(0.001, now + 0.03);
    tap.connect(tapEnv);
    tapEnv.connect(this.sfxMasterGain);
    tap.start(now);
    tap.stop(now + 0.035);
  }

  // Rich metallic gold-chime on Settings confirmation or SFX slider release
  public playGoldChime(): void {
    if (!this.ensureReady() || !this.ctx || !this.sfxMasterGain) return;
    const now = this.ctx.currentTime;
    const partials = [
      { freq: 1174.66, amp: 0.24, decay: 0.45 }, // D6
      { freq: 1760.0, amp: 0.16, decay: 0.38 }, // A6
      { freq: 2349.32, amp: 0.11, decay: 0.3 }, // D7
    ];

    for (const p of partials) {
      const osc = this.ctx.createOscillator();
      const env = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(p.freq, now);
      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(p.amp, now + 0.008);
      env.gain.exponentialRampToValueAtTime(0.0001, now + p.decay);
      osc.connect(env);
      env.connect(this.sfxMasterGain);
      osc.start(now);
      osc.stop(now + p.decay + 0.02);
    }
  }

  // Soft stone-slide on opening/closing modals
  public playModalSlide(opening = true): void {
    if (!this.ensureReady() || !this.ctx || !this.sfxMasterGain) return;
    const now = this.ctx.currentTime;
    const duration = 0.18;
    const bufferSize = Math.floor(this.ctx.sampleRate * duration);
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * 0.5;
    }

    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.setValueAtTime(2.0, now);
    filter.frequency.setValueAtTime(opening ? 260 : 520, now);
    filter.frequency.exponentialRampToValueAtTime(
      opening ? 620 : 210,
      now + duration,
    );

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.001, now);
    env.gain.linearRampToValueAtTime(0.24, now + 0.04);
    env.gain.exponentialRampToValueAtTime(0.001, now + duration);

    noise.connect(filter);
    filter.connect(env);
    env.connect(this.sfxMasterGain);
    noise.start(now);
    noise.stop(now + duration + 0.01);
  }

  // Dramatic low amethyst whoosh + resonant crystal chord on ENTER DUNGEON
  public playEnterDungeon(): void {
    if (!this.ensureReady() || !this.ctx || !this.sfxMasterGain) return;
    const now = this.ctx.currentTime;

    // 1. Sub-bass amethyst whoosh
    const sub = this.ctx.createOscillator();
    const subEnv = this.ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(55, now);
    sub.frequency.exponentialRampToValueAtTime(110, now + 0.35);
    sub.frequency.exponentialRampToValueAtTime(48, now + 0.72);
    subEnv.gain.setValueAtTime(0.001, now);
    subEnv.gain.linearRampToValueAtTime(0.45, now + 0.12);
    subEnv.gain.exponentialRampToValueAtTime(0.001, now + 0.75);
    sub.connect(subEnv);
    subEnv.connect(this.sfxMasterGain);
    sub.start(now);
    sub.stop(now + 0.78);

    // 2. Filtered air whoosh
    const dur = 0.62;
    const buf = this.ctx.createBuffer(1, Math.floor(this.ctx.sampleRate * dur), this.ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < ch.length; i++) {
      ch[i] = (Math.random() * 2 - 1) * 0.45;
    }
    const noise = this.ctx.createBufferSource();
    noise.buffer = buf;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.setValueAtTime(1.8, now);
    bp.frequency.setValueAtTime(180, now);
    bp.frequency.exponentialRampToValueAtTime(1400, now + 0.42);
    bp.frequency.exponentialRampToValueAtTime(420, now + dur);
    const nEnv = this.ctx.createGain();
    nEnv.gain.setValueAtTime(0.001, now);
    nEnv.gain.linearRampToValueAtTime(0.3, now + 0.16);
    nEnv.gain.exponentialRampToValueAtTime(0.001, now + dur);
    noise.connect(bp);
    bp.connect(nEnv);
    nEnv.connect(this.sfxMasterGain);
    noise.start(now);
    noise.stop(now + dur + 0.02);

    // 3. Resonant crystal chord (D4 + A4 + F5 + A5)
    const chord = [293.66, 440.0, 698.46, 880.0];
    chord.forEach((freq, idx) => {
      if (!this.ctx || !this.sfxMasterGain) return;
      const osc = this.ctx.createOscillator();
      const env = this.ctx.createGain();
      osc.type = idx % 2 === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, now + 0.04 * idx);
      env.gain.setValueAtTime(0.001, now + 0.04 * idx);
      env.gain.linearRampToValueAtTime(0.14, now + 0.12 + 0.04 * idx);
      env.gain.exponentialRampToValueAtTime(0.0001, now + 1.15);
      osc.connect(env);
      env.connect(this.sfxMasterGain);
      osc.start(now + 0.04 * idx);
      osc.stop(now + 1.2);
    });
  }

  public playSoftThud(): void {
    if (!this.ensureReady() || !this.ctx || !this.sfxMasterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(110, now);
    osc.frequency.exponentialRampToValueAtTime(55, now + 0.09);
    env.gain.setValueAtTime(0.24, now);
    env.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    osc.connect(env);
    env.connect(this.sfxMasterGain);
    osc.start(now);
    osc.stop(now + 0.11);
  }

  // Subtle dark-stone boot tap for walking footsteps
  public playFootstep(): void {
    if (!this.ensureReady() || !this.ctx || !this.sfxMasterGain) return;
    const now = this.ctx.currentTime;
    const variance = 0.92 + Math.random() * 0.16;

    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(115 * variance, now);
    osc.frequency.exponentialRampToValueAtTime(48 * variance, now + 0.045);

    env.gain.setValueAtTime(0.11, now);
    env.gain.exponentialRampToValueAtTime(0.001, now + 0.055);

    osc.connect(env);
    env.connect(this.sfxMasterGain);
    osc.start(now);
    osc.stop(now + 0.06);
  }

  // Deep arcane thump + shimmering amethyst shockwave chime for Staff Pulse
  public playStaffPulse(): void {
    if (!this.ensureReady() || !this.ctx || !this.sfxMasterGain) return;
    const now = this.ctx.currentTime;

    // Ground impact sub-thump
    const thump = this.ctx.createOscillator();
    const thumpEnv = this.ctx.createGain();
    thump.type = 'sine';
    thump.frequency.setValueAtTime(145, now);
    thump.frequency.exponentialRampToValueAtTime(38, now + 0.28);
    thumpEnv.gain.setValueAtTime(0.52, now);
    thumpEnv.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
    thump.connect(thumpEnv);
    thumpEnv.connect(this.sfxMasterGain);
    thump.start(now);
    thump.stop(now + 0.36);

    // Expanding amethyst crystal shimmer
    const ringNotes = [392.0, 587.33, 880.0];
    ringNotes.forEach((freq, idx) => {
      if (!this.ctx || !this.sfxMasterGain) return;
      const osc = this.ctx.createOscillator();
      const env = this.ctx.createGain();
      osc.type = idx === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, now + 0.02 * idx);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.03, now + 0.42);
      env.gain.setValueAtTime(0.001, now + 0.02 * idx);
      env.gain.linearRampToValueAtTime(0.16, now + 0.05 + 0.02 * idx);
      env.gain.exponentialRampToValueAtTime(0.0001, now + 0.55);
      osc.connect(env);
      env.connect(this.sfxMasterGain);
      osc.start(now + 0.02 * idx);
      osc.stop(now + 0.58);
    });
  }

  // Crisp sweeping camera-whoosh + stone chime on Walk <-> Architect toggle
  public playCameraMorph(toArchitect: boolean): void {
    if (!this.ensureReady() || !this.ctx || !this.sfxMasterGain) return;
    const now = this.ctx.currentTime;
    const dur = 0.28;

    const buf = this.ctx.createBuffer(
      1,
      Math.floor(this.ctx.sampleRate * dur),
      this.ctx.sampleRate,
    );
    const ch = buf.getChannelData(0);
    for (let i = 0; i < ch.length; i++) {
      ch[i] = (Math.random() * 2 - 1) * 0.42;
    }

    const noise = this.ctx.createBufferSource();
    noise.buffer = buf;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.setValueAtTime(2.2, now);
    filter.frequency.setValueAtTime(toArchitect ? 320 : 920, now);
    filter.frequency.exponentialRampToValueAtTime(
      toArchitect ? 980 : 280,
      now + dur,
    );

    const nEnv = this.ctx.createGain();
    nEnv.gain.setValueAtTime(0.001, now);
    nEnv.gain.linearRampToValueAtTime(0.22, now + 0.06);
    nEnv.gain.exponentialRampToValueAtTime(0.001, now + dur);

    noise.connect(filter);
    filter.connect(nEnv);
    nEnv.connect(this.sfxMasterGain);
    noise.start(now);
    noise.stop(now + dur + 0.02);

    // Subtle stone-bell accent
    const chime = this.ctx.createOscillator();
    const cEnv = this.ctx.createGain();
    chime.type = 'sine';
    chime.frequency.setValueAtTime(toArchitect ? 659.25 : 440.0, now + 0.04);
    cEnv.gain.setValueAtTime(0.001, now + 0.04);
    cEnv.gain.linearRampToValueAtTime(0.14, now + 0.07);
    cEnv.gain.exponentialRampToValueAtTime(0.0001, now + 0.34);
    chime.connect(cEnv);
    cEnv.connect(this.sfxMasterGain);
    chime.start(now + 0.04);
    chime.stop(now + 0.36);
  }

  // Coin + wood drawer slide when opening/closing the 5-Tab Dungeon Shop
  public playShopDrawer(opening = true): void {
    this.playModalSlide(opening);
    if (!opening || !this.ensureReady() || !this.ctx || !this.sfxMasterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1318.5, now + 0.04);
    osc.frequency.exponentialRampToValueAtTime(1760, now + 0.14);
    env.gain.setValueAtTime(0.001, now + 0.04);
    env.gain.linearRampToValueAtTime(0.14, now + 0.055);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);
    osc.connect(env);
    env.connect(this.sfxMasterGain);
    osc.start(now + 0.04);
    osc.stop(now + 0.24);
  }

  // Deep resonant carved-stone drop thud when placing Walls or Traps
  public playPlaceWall(): void {
    if (!this.ensureReady() || !this.ctx || !this.sfxMasterGain) return;
    const now = this.ctx.currentTime;

    const thud = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    thud.type = 'triangle';
    thud.frequency.setValueAtTime(155, now);
    thud.frequency.exponentialRampToValueAtTime(52, now + 0.13);
    env.gain.setValueAtTime(0.48, now);
    env.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    thud.connect(env);
    env.connect(this.sfxMasterGain);
    thud.start(now);
    thud.stop(now + 0.18);

    const clack = this.ctx.createOscillator();
    const cEnv = this.ctx.createGain();
    clack.type = 'square';
    clack.frequency.setValueAtTime(420, now);
    clack.frequency.exponentialRampToValueAtTime(190, now + 0.045);
    cEnv.gain.setValueAtTime(0.1, now);
    cEnv.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
    clack.connect(cEnv);
    cEnv.connect(this.sfxMasterGain);
    clack.start(now);
    clack.stop(now + 0.06);
  }

  // Arcane summon shimmer + low monster arrival rumble
  public playSummonMonster(): void {
    if (!this.ensureReady() || !this.ctx || !this.sfxMasterGain) return;
    const now = this.ctx.currentTime;

    // Low arcane rumble
    const sub = this.ctx.createOscillator();
    const sEnv = this.ctx.createGain();
    sub.type = 'sawtooth';
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(260, now);
    sub.frequency.setValueAtTime(92, now);
    sub.frequency.exponentialRampToValueAtTime(138, now + 0.18);
    sEnv.gain.setValueAtTime(0.001, now);
    sEnv.gain.linearRampToValueAtTime(0.24, now + 0.03);
    sEnv.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    sub.connect(filter);
    filter.connect(sEnv);
    sEnv.connect(this.sfxMasterGain);
    sub.start(now);
    sub.stop(now + 0.3);

    // Rising violet chime triad
    [440, 587.33, 880].forEach((freq, i) => {
      if (!this.ctx || !this.sfxMasterGain) return;
      const osc = this.ctx.createOscillator();
      const env = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + i * 0.045);
      env.gain.setValueAtTime(0.001, now + i * 0.045);
      env.gain.linearRampToValueAtTime(0.14, now + i * 0.045 + 0.02);
      env.gain.exponentialRampToValueAtTime(0.0001, now + 0.42);
      osc.connect(env);
      env.connect(this.sfxMasterGain);
      osc.start(now + i * 0.045);
      osc.stop(now + 0.45);
    });
  }

  // Crumble + bright refund gold clink when demolishing/selling
  public playDemolishRefund(): void {
    if (!this.ensureReady() || !this.ctx || !this.sfxMasterGain) return;
    const now = this.ctx.currentTime;

    // Short stone crumble burst
    const dur = 0.15;
    const buf = this.ctx.createBuffer(1, Math.floor(this.ctx.sampleRate * dur), this.ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < ch.length; i++) {
      ch[i] = (Math.random() * 2 - 1) * (1 - i / ch.length) * 0.65;
    }
    const noise = this.ctx.createBufferSource();
    noise.buffer = buf;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(520, now);
    const nEnv = this.ctx.createGain();
    nEnv.gain.setValueAtTime(0.32, now);
    nEnv.gain.exponentialRampToValueAtTime(0.001, now + dur);
    noise.connect(lp);
    lp.connect(nEnv);
    nEnv.connect(this.sfxMasterGain);
    noise.start(now);
    noise.stop(now + dur + 0.01);

    // Bright gold refund double-clink
    [1318.5, 1760].forEach((freq, idx) => {
      if (!this.ctx || !this.sfxMasterGain) return;
      const osc = this.ctx.createOscillator();
      const env = this.ctx.createGain();
      osc.type = 'sine';
      const t0 = now + 0.05 + idx * 0.065;
      osc.frequency.setValueAtTime(freq, t0);
      env.gain.setValueAtTime(0.001, t0);
      env.gain.linearRampToValueAtTime(0.18, t0 + 0.01);
      env.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.25);
      osc.connect(env);
      env.connect(this.sfxMasterGain);
      osc.start(t0);
      osc.stop(t0 + 0.27);
    });
  }

  // Muffled iron lock-click / path-blocked rejection thud
  public playLockReject(): void {
    if (!this.ensureReady() || !this.ctx || !this.sfxMasterGain) return;
    const now = this.ctx.currentTime;
    [140, 102].forEach((freq, idx) => {
      if (!this.ctx || !this.sfxMasterGain) return;
      const osc = this.ctx.createOscillator();
      const env = this.ctx.createGain();
      osc.type = 'triangle';
      const t0 = now + idx * 0.06;
      osc.frequency.setValueAtTime(freq, t0);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.72, t0 + 0.07);
      env.gain.setValueAtTime(0.28, t0);
      env.gain.exponentialRampToValueAtTime(0.001, t0 + 0.08);
      osc.connect(env);
      env.connect(this.sfxMasterGain);
      osc.start(t0);
      osc.stop(t0 + 0.09);
    });
  }

  // Grand resonant crystalline chord fanfare when upgrading the Dungeon Core
  public playCoreUpgrade(): void {
    if (!this.ensureReady() || !this.ctx || !this.sfxMasterGain) return;
    const now = this.ctx.currentTime;
    const fanfare = [293.66, 440, 587.33, 739.99, 880, 1174.66];
    fanfare.forEach((freq, i) => {
      if (!this.ctx || !this.sfxMasterGain) return;
      const osc = this.ctx.createOscillator();
      const env = this.ctx.createGain();
      const t0 = now + i * 0.055;
      osc.type = i < 2 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, t0);
      env.gain.setValueAtTime(0.001, t0);
      env.gain.linearRampToValueAtTime(0.16, t0 + 0.035);
      env.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.95);
      osc.connect(env);
      env.connect(this.sfxMasterGain);
      osc.start(t0);
      osc.stop(t0 + 1.0);
    });
  }

  // Subtle muffled wooden whack when a monster hits the Training Dummy
  public playDummyKnock(): void {
    if (!this.ensureReady() || !this.ctx || !this.sfxMasterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(240 + Math.random() * 35, now);
    osc.frequency.exponentialRampToValueAtTime(95, now + 0.07);
    env.gain.setValueAtTime(0.14, now);
    env.gain.exponentialRampToValueAtTime(0.001, now + 0.085);
    osc.connect(env);
    env.connect(this.sfxMasterGain);
    osc.start(now);
    osc.stop(now + 0.09);
  }

  // Soft liquid bloop when a monster splashes in the Underground Moss Puddle
  public playWaterSplash(): void {
    if (!this.ensureReady() || !this.ctx || !this.sfxMasterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.exponentialRampToValueAtTime(720, now + 0.09);
    env.gain.setValueAtTime(0.001, now);
    env.gain.linearRampToValueAtTime(0.11, now + 0.02);
    env.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    osc.connect(env);
    env.connect(this.sfxMasterGain);
    osc.start(now);
    osc.stop(now + 0.13);
  }

  // Delicate amethyst bell ping when inspecting crystals/mushrooms/bones
  public playCrystalChime(): void {
    if (!this.ensureReady() || !this.ctx || !this.sfxMasterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1046.5 + Math.random() * 140, now);
    env.gain.setValueAtTime(0.001, now);
    env.gain.linearRampToValueAtTime(0.075, now + 0.012);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 0.3);
    osc.connect(env);
    env.connect(this.sfxMasterGain);
    osc.start(now);
    osc.stop(now + 0.32);
  }

  // Warm two-note cheerful chirp when a monster salutes the Dungeon Master nearby
  public playMonsterSalute(): void {
    if (!this.ensureReady() || !this.ctx || !this.sfxMasterGain) return;
    const now = this.ctx.currentTime;
    [523.25, 659.25].forEach((freq, idx) => {
      if (!this.ctx || !this.sfxMasterGain) return;
      const osc = this.ctx.createOscillator();
      const env = this.ctx.createGain();
      const t0 = now + idx * 0.065;
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t0);
      env.gain.setValueAtTime(0.001, t0);
      env.gain.linearRampToValueAtTime(0.095, t0 + 0.015);
      env.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.16);
      osc.connect(env);
      env.connect(this.sfxMasterGain);
      osc.start(t0);
      osc.stop(t0 + 0.18);
    });
  }

  // Deep subterranean warhorn + iron gate rise when launching a Raid Wave
  public playRaidHorn(): void {
    if (!this.ensureReady() || !this.ctx || !this.sfxMasterGain) return;
    const now = this.ctx.currentTime;
    const freqs = [110.0, 164.81, 220.0];
    freqs.forEach((f, idx) => {
      if (!this.ctx || !this.sfxMasterGain) return;
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const env = this.ctx.createGain();
      osc.type = idx === 0 ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(f * 0.94, now);
      osc.frequency.linearRampToValueAtTime(f, now + 0.22);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(520, now);
      env.gain.setValueAtTime(0.001, now);
      env.gain.linearRampToValueAtTime(idx === 0 ? 0.26 : 0.14, now + 0.14);
      env.gain.exponentialRampToValueAtTime(0.0001, now + 1.05);
      osc.connect(filter);
      filter.connect(env);
      env.connect(this.sfxMasterGain);
      osc.start(now);
      osc.stop(now + 1.08);
    });
  }

  // Crisp arcane crackle for Shadow Bolt & DM Spells
  public playShadowBolt(): void {
    if (!this.ensureReady() || !this.ctx || !this.sfxMasterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(680, now);
    osc.frequency.exponentialRampToValueAtTime(160, now + 0.18);
    env.gain.setValueAtTime(0.24, now);
    env.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    osc.connect(env);
    env.connect(this.sfxMasterGain);
    osc.start(now);
    osc.stop(now + 0.24);
  }

  // Step 8: Distinct balanced combat SFX (steel sword clang, weighty axe/hammer thud, bow twang, iron shield ring, magic snap)
  public playCombatHit(
    kind: 'melee' | 'melee_heavy' | 'arrow' | 'magic' | 'shield_block',
  ): void {
    if (!this.ensureReady() || !this.ctx || !this.sfxMasterGain) return;
    if (!this.sfxLimiter.canTrigger(`hit:${kind}`, performance.now(), kind === 'shield_block' ? 95 : 80)) {
      return;
    }
    const now = this.ctx.currentTime;

    if (kind === 'shield_block') {
      // Resonant metallic iron shield RING!
      [980, 1480].forEach((freq, idx) => {
        if (!this.ctx || !this.sfxMasterGain) return;
        const osc = this.ctx.createOscillator();
        const env = this.ctx.createGain();
        osc.type = idx === 0 ? 'triangle' : 'sine';
        osc.frequency.setValueAtTime(freq + Math.random() * 60, now);
        osc.frequency.exponentialRampToValueAtTime(freq * 0.88, now + 0.16);
        env.gain.setValueAtTime(idx === 0 ? 0.19 : 0.11, now);
        env.gain.exponentialRampToValueAtTime(0.0005, now + 0.18);
        osc.connect(env);
        env.connect(this.sfxMasterGain);
        osc.start(now);
        osc.stop(now + 0.2);
      });
      return;
    }

    if (kind === 'melee_heavy') {
      // Weighty axe / hammer THUD!
      const thud = this.ctx.createOscillator();
      const env = this.ctx.createGain();
      thud.type = 'triangle';
      thud.frequency.setValueAtTime(145 + Math.random() * 25, now);
      thud.frequency.exponentialRampToValueAtTime(44, now + 0.12);
      env.gain.setValueAtTime(0.26, now);
      env.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
      thud.connect(env);
      env.connect(this.sfxMasterGain);
      thud.start(now);
      thud.stop(now + 0.15);
      return;
    }

    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    if (kind === 'melee') {
      // Crisp steel sword SLASH / CLANG
      osc.type = 'sawtooth';
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1350 + Math.random() * 240, now);
      bp.Q.setValueAtTime(2.6, now);
      osc.frequency.setValueAtTime(340 + Math.random() * 70, now);
      osc.frequency.exponentialRampToValueAtTime(125, now + 0.075);
      env.gain.setValueAtTime(0.15, now);
      env.gain.exponentialRampToValueAtTime(0.001, now + 0.085);
      osc.connect(bp);
      bp.connect(env);
      env.connect(this.sfxMasterGain);
      osc.start(now);
      osc.stop(now + 0.095);
      return;
    } else if (kind === 'arrow') {
      // Taut bow TWANG + air zip
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(620 + Math.random() * 90, now);
      osc.frequency.exponentialRampToValueAtTime(210, now + 0.08);
      env.gain.setValueAtTime(0.13, now);
      env.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    } else {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(760 + Math.random() * 140, now);
      osc.frequency.exponentialRampToValueAtTime(340, now + 0.11);
      env.gain.setValueAtTime(0.13, now);
      env.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    }
    osc.connect(env);
    env.connect(this.sfxMasterGain);
    osc.start(now);
    osc.stop(now + 0.14);
  }

  // Step 8: Distinct signature SFX for ALL 7 Magic Elements (+ Shadow), scaled up for Tier 4-5!
  public playElementalSpell(elementId: MagicElementId | 'shadow', tier = 1): void {
    if (!this.ensureReady() || !this.ctx || !this.sfxMasterGain) return;
    if (!this.sfxLimiter.canTrigger(`el:${elementId}`, performance.now(), tier >= 4 ? 100 : 120)) {
      return;
    }
    const now = this.ctx.currentTime;
    const grand = tier >= 4;

    if (elementId === 'earth') {
      // Deep rock rumble
      const osc = this.ctx.createOscillator();
      const env = this.ctx.createGain();
      osc.type = 'sawtooth';
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(grand ? 210 : 165, now);
      osc.frequency.setValueAtTime(grand ? 98 : 112, now);
      osc.frequency.exponentialRampToValueAtTime(36, now + (grand ? 0.36 : 0.22));
      env.gain.setValueAtTime(grand ? 0.3 : 0.2, now);
      env.gain.exponentialRampToValueAtTime(0.001, now + (grand ? 0.38 : 0.24));
      osc.connect(lp);
      lp.connect(env);
      env.connect(this.sfxMasterGain);
      osc.start(now);
      osc.stop(now + 0.4);
      return;
    }

    if (elementId === 'fire') {
      // Crackling filtered whoosh + warm boom
      const dur = grand ? 0.42 : 0.22;
      const buf = this.ctx.createBuffer(1, Math.floor(this.ctx.sampleRate * dur), this.ctx.sampleRate);
      const ch = buf.getChannelData(0);
      for (let i = 0; i < ch.length; i++) ch[i] = (Math.random() * 2 - 1) * (1 - i / ch.length);
      const noise = this.ctx.createBufferSource();
      noise.buffer = buf;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(grand ? 420 : 620, now);
      bp.frequency.exponentialRampToValueAtTime(160, now + dur);
      const env = this.ctx.createGain();
      env.gain.setValueAtTime(grand ? 0.34 : 0.22, now);
      env.gain.exponentialRampToValueAtTime(0.001, now + dur);
      noise.connect(bp);
      bp.connect(env);
      env.connect(this.sfxMasterGain);
      noise.start(now);
      noise.stop(now + dur + 0.02);
      return;
    }

    if (elementId === 'air') {
      // Crisp high wind-slice
      const dur = grand ? 0.32 : 0.16;
      const buf = this.ctx.createBuffer(1, Math.floor(this.ctx.sampleRate * dur), this.ctx.sampleRate);
      const ch = buf.getChannelData(0);
      for (let i = 0; i < ch.length; i++) ch[i] = (Math.random() * 2 - 1) * 0.55;
      const noise = this.ctx.createBufferSource();
      noise.buffer = buf;
      const hp = this.ctx.createBiquadFilter();
      hp.type = 'bandpass';
      hp.Q.setValueAtTime(3.2, now);
      hp.frequency.setValueAtTime(1250, now);
      hp.frequency.exponentialRampToValueAtTime(2800, now + dur);
      const env = this.ctx.createGain();
      env.gain.setValueAtTime(grand ? 0.24 : 0.16, now);
      env.gain.exponentialRampToValueAtTime(0.001, now + dur);
      noise.connect(hp);
      hp.connect(env);
      env.connect(this.sfxMasterGain);
      noise.start(now);
      noise.stop(now + dur + 0.02);
      return;
    }

    if (elementId === 'water') {
      // Glossy splash + icy crystal crack
      const osc = this.ctx.createOscillator();
      const env = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(380, now);
      osc.frequency.exponentialRampToValueAtTime(grand ? 1280 : 880, now + 0.14);
      env.gain.setValueAtTime(grand ? 0.22 : 0.15, now);
      env.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      osc.connect(env);
      env.connect(this.sfxMasterGain);
      osc.start(now);
      osc.stop(now + 0.26);
      return;
    }

    if (elementId === 'healing') {
      // Warm ascending emerald chord
      const notes = grand ? [523.25, 659.25, 783.99, 1046.5] : [523.25, 659.25, 783.99];
      notes.forEach((f, i) => {
        if (!this.ctx || !this.sfxMasterGain) return;
        const osc = this.ctx.createOscillator();
        const env = this.ctx.createGain();
        const t0 = now + i * 0.04;
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f, t0);
        env.gain.setValueAtTime(0.001, t0);
        env.gain.linearRampToValueAtTime(0.11, t0 + 0.02);
        env.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.38);
        osc.connect(env);
        env.connect(this.sfxMasterGain);
        osc.start(t0);
        osc.stop(t0 + 0.4);
      });
      return;
    }

    if (elementId === 'light') {
      // Radiant celestial bell-beam!
      const notes = grand ? [880, 1318.5, 1760, 2637] : [880, 1318.5];
      notes.forEach((f, i) => {
        if (!this.ctx || !this.sfxMasterGain) return;
        const osc = this.ctx.createOscillator();
        const env = this.ctx.createGain();
        const t0 = now + i * 0.035;
        osc.type = i === 0 ? 'triangle' : 'sine';
        osc.frequency.setValueAtTime(f, t0);
        env.gain.setValueAtTime(0.001, t0);
        env.gain.linearRampToValueAtTime(grand ? 0.17 : 0.13, t0 + 0.015);
        env.gain.exponentialRampToValueAtTime(0.0001, t0 + (grand ? 0.65 : 0.34));
        osc.connect(env);
        env.connect(this.sfxMasterGain);
        osc.start(t0);
        osc.stop(t0 + (grand ? 0.68 : 0.36));
      });
      return;
    }

    // DARKNESS / SHADOW: Deep subterranean void sub-drop!
    const sub = this.ctx.createOscillator();
    const sEnv = this.ctx.createGain();
    sub.type = 'sawtooth';
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(grand ? 360 : 280, now);
    sub.frequency.setValueAtTime(grand ? 150 : 120, now);
    sub.frequency.exponentialRampToValueAtTime(34, now + (grand ? 0.48 : 0.24));
    sEnv.gain.setValueAtTime(grand ? 0.32 : 0.2, now);
    sEnv.gain.exponentialRampToValueAtTime(0.001, now + (grand ? 0.52 : 0.26));
    sub.connect(lp);
    lp.connect(sEnv);
    sEnv.connect(this.sfxMasterGain);
    sub.start(now);
    sub.stop(now + 0.55);
  }

  // Step 8: Distinct signature SFX for ALL 6 Traps!
  public playTrapEffect(itemId: string): void {
    if (!this.ensureReady() || !this.ctx || !this.sfxMasterGain) return;
    if (!this.sfxLimiter.canTrigger(`trap:${itemId}`, performance.now(), 110)) return;
    const now = this.ctx.currentTime;

    if (itemId === 'sticky_tar_pit') {
      // Wet bubble-squelch
      const osc = this.ctx.createOscillator();
      const env = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(160, now);
      osc.frequency.exponentialRampToValueAtTime(390, now + 0.09);
      env.gain.setValueAtTime(0.14, now);
      env.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
      osc.connect(env);
      env.connect(this.sfxMasterGain);
      osc.start(now);
      osc.stop(now + 0.12);
      return;
    }

    if (itemId === 'dart_wall') {
      // Sharp pneumatic THWIP!
      const osc = this.ctx.createOscillator();
      const env = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(1240, now);
      osc.frequency.exponentialRampToValueAtTime(280, now + 0.055);
      env.gain.setValueAtTime(0.18, now);
      env.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
      osc.connect(env);
      env.connect(this.sfxMasterGain);
      osc.start(now);
      osc.stop(now + 0.07);
      return;
    }

    if (itemId === 'flame_jet') {
      this.playElementalSpell('fire', 3);
      return;
    }

    if (itemId === 'frost_rune') {
      // Crisp crystalline glass freeze!
      [1480, 2217].forEach((freq, i) => {
        if (!this.ctx || !this.sfxMasterGain) return;
        const osc = this.ctx.createOscillator();
        const env = this.ctx.createGain();
        const t0 = now + i * 0.025;
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, t0);
        osc.frequency.exponentialRampToValueAtTime(freq * 0.92, t0 + 0.18);
        env.gain.setValueAtTime(0.14, t0);
        env.gain.exponentialRampToValueAtTime(0.0005, t0 + 0.22);
        osc.connect(env);
        env.connect(this.sfxMasterGain);
        osc.start(t0);
        osc.stop(t0 + 0.24);
      });
      return;
    }

    if (itemId === 'void_sawblade') {
      // Dark metallic spin-whirr!
      const osc = this.ctx.createOscillator();
      const env = this.ctx.createGain();
      osc.type = 'sawtooth';
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(680, now);
      osc.frequency.setValueAtTime(190, now);
      osc.frequency.exponentialRampToValueAtTime(520, now + 0.14);
      env.gain.setValueAtTime(0.2, now);
      env.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      osc.connect(bp);
      bp.connect(env);
      env.connect(this.sfxMasterGain);
      osc.start(now);
      osc.stop(now + 0.2);
      return;
    }

    // Default / Iron Spikes: sharp metallic SHING!
    this.playTrapSnap();
  }

  // Metallic trap snap (Iron Spikes SHING)
  public playTrapSnap(): void {
    if (!this.ensureReady() || !this.ctx || !this.sfxMasterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(640, now);
    osc.frequency.exponentialRampToValueAtTime(170, now + 0.085);
    env.gain.setValueAtTime(0.15, now);
    env.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    osc.connect(env);
    env.connect(this.sfxMasterGain);
    osc.start(now);
    osc.stop(now + 0.11);
  }

  // Pitch-scaled cascading gold coin chimes (higher & richer for bigger payouts!)
  public playGoldCascade(amount = 30): void {
    if (!this.ensureReady() || !this.ctx || !this.sfxMasterGain) return;
    if (!this.sfxLimiter.canTrigger('gold', performance.now(), 95)) return;
    const now = this.ctx.currentTime;
    const pitchBoost = Math.min(1.28, 0.95 + Math.log10(Math.max(10, amount)) * 0.12);
    const count = amount >= 250 ? 4 : amount >= 80 ? 3 : 2;
    const baseNotes = [1174.66, 1567.98, 1760.0, 2349.32];
    for (let i = 0; i < count; i++) {
      const osc = this.ctx.createOscillator();
      const env = this.ctx.createGain();
      const t0 = now + i * 0.045;
      osc.type = 'sine';
      osc.frequency.setValueAtTime(baseNotes[i] * pitchBoost, t0);
      env.gain.setValueAtTime(0.001, t0);
      env.gain.linearRampToValueAtTime(0.14, t0 + 0.01);
      env.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.22);
      osc.connect(env);
      env.connect(this.sfxMasterGain);
      osc.start(t0);
      osc.stop(t0 + 0.24);
    }
  }

  // Soft crystalline low-Core-HP heartbeat warning chime (< 25% Core HP)
  public playCoreHeartbeatWarning(): void {
    if (!this.ensureReady() || !this.ctx || !this.sfxMasterGain) return;
    if (!this.sfxLimiter.canTrigger('core_warn', performance.now(), 1600)) return;
    const now = this.ctx.currentTime;
    [220.0, 196.0].forEach((freq, i) => {
      if (!this.ctx || !this.sfxMasterGain) return;
      const osc = this.ctx.createOscillator();
      const env = this.ctx.createGain();
      const t0 = now + i * 0.18;
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t0);
      env.gain.setValueAtTime(0.001, t0);
      env.gain.linearRampToValueAtTime(0.14, t0 + 0.02);
      env.gain.exponentialRampToValueAtTime(0.0005, t0 + 0.28);
      osc.connect(env);
      env.connect(this.sfxMasterGain);
      osc.start(t0);
      osc.stop(t0 + 0.3);
    });
  }

  // Bright gold drop clink when an Adventurer falls
  public playGoldDrop(): void {
    if (!this.ensureReady() || !this.ctx || !this.sfxMasterGain) return;
    const now = this.ctx.currentTime;
    [1318.5, 1760].forEach((freq, i) => {
      if (!this.ctx || !this.sfxMasterGain) return;
      const osc = this.ctx.createOscillator();
      const env = this.ctx.createGain();
      const t0 = now + i * 0.05;
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t0);
      env.gain.setValueAtTime(0.001, t0);
      env.gain.linearRampToValueAtTime(0.14, t0 + 0.01);
      env.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.22);
      osc.connect(env);
      env.connect(this.sfxMasterGain);
      osc.start(t0);
      osc.stop(t0 + 0.24);
    });
  }

  // Rising golden level-up arpeggio
  public playLevelUp(): void {
    if (!this.ensureReady() || !this.ctx || !this.sfxMasterGain) return;
    const now = this.ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
      if (!this.ctx || !this.sfxMasterGain) return;
      const osc = this.ctx.createOscillator();
      const env = this.ctx.createGain();
      const t0 = now + i * 0.06;
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t0);
      env.gain.setValueAtTime(0.001, t0);
      env.gain.linearRampToValueAtTime(0.16, t0 + 0.02);
      env.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.36);
      osc.connect(env);
      env.connect(this.sfxMasterGain);
      osc.start(t0);
      osc.stop(t0 + 0.38);
    });
  }

  // Amethyst teleport whoosh on Tactical Monster Recall
  public playMonsterRecall(): void {
    if (!this.ensureReady() || !this.ctx || !this.sfxMasterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(280, now);
    osc.frequency.exponentialRampToValueAtTime(980, now + 0.26);
    env.gain.setValueAtTime(0.22, now);
    env.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
    osc.connect(env);
    env.connect(this.sfxMasterGain);
    osc.start(now);
    osc.stop(now + 0.32);
  }

  // Somber low gong when a monster suffers permadeath
  public playMonsterDeath(): void {
    if (!this.ensureReady() || !this.ctx || !this.sfxMasterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(146.83, now);
    osc.frequency.exponentialRampToValueAtTime(65.41, now + 0.45);
    env.gain.setValueAtTime(0.28, now);
    env.gain.exponentialRampToValueAtTime(0.001, now + 0.5);
    osc.connect(env);
    env.connect(this.sfxMasterGain);
    osc.start(now);
    osc.stop(now + 0.52);
  }

  // Sharp crystal fracture chime when Dungeon Core takes damage
  public playCoreHit(): void {
    if (!this.ensureReady() || !this.ctx || !this.sfxMasterGain) return;
    const now = this.ctx.currentTime;
    [311.13, 233.08].forEach((freq, i) => {
      if (!this.ctx || !this.sfxMasterGain) return;
      const osc = this.ctx.createOscillator();
      const env = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, now + i * 0.03);
      env.gain.setValueAtTime(0.2, now + i * 0.03);
      env.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
      osc.connect(env);
      env.connect(this.sfxMasterGain);
      osc.start(now + i * 0.03);
      osc.stop(now + 0.28);
    });
  }

  // Triumphant dark-fantasy victory fanfare
  public playRaidVictory(): void {
    if (!this.ensureReady() || !this.ctx || !this.sfxMasterGain) return;
    const now = this.ctx.currentTime;
    [293.66, 369.99, 440.0, 587.33, 880.0].forEach((freq, i) => {
      if (!this.ctx || !this.sfxMasterGain) return;
      const osc = this.ctx.createOscillator();
      const env = this.ctx.createGain();
      const t0 = now + i * 0.08;
      osc.type = i < 2 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, t0);
      env.gain.setValueAtTime(0.001, t0);
      env.gain.linearRampToValueAtTime(0.18, t0 + 0.03);
      env.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.9);
      osc.connect(env);
      env.connect(this.sfxMasterGain);
      osc.start(t0);
      osc.stop(t0 + 0.95);
    });
  }

  // Dramatic descending shatter chord on Core Shattered defeat
  public playRaidDefeat(): void {
    if (!this.ensureReady() || !this.ctx || !this.sfxMasterGain) return;
    const now = this.ctx.currentTime;
    [293.66, 261.63, 220.0, 146.83].forEach((freq, i) => {
      if (!this.ctx || !this.sfxMasterGain) return;
      const osc = this.ctx.createOscillator();
      const env = this.ctx.createGain();
      const t0 = now + i * 0.12;
      osc.type = 'sawtooth';
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(480, t0);
      osc.frequency.setValueAtTime(freq, t0);
      env.gain.setValueAtTime(0.2, t0);
      env.gain.exponentialRampToValueAtTime(0.001, t0 + 0.7);
      osc.connect(lp);
      lp.connect(env);
      env.connect(this.sfxMasterGain);
      osc.start(t0);
      osc.stop(t0 + 0.72);
    });
  }

  // Dramatic golden-amethyst brass-and-bell fanfare on Dungeon Rank Advancement!
  public playRankUpFanfare(): void {
    if (!this.ensureReady() || !this.ctx || !this.sfxMasterGain) return;
    const now = this.ctx.currentTime;
    const brass = [146.83, 220.0, 293.66, 369.99, 440.0, 587.33];
    brass.forEach((freq, i) => {
      if (!this.ctx || !this.sfxMasterGain) return;
      const osc = this.ctx.createOscillator();
      const lp = this.ctx.createBiquadFilter();
      const env = this.ctx.createGain();
      const t0 = now + i * 0.075;
      osc.type = i < 3 ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(freq, t0);
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(1250, t0);
      env.gain.setValueAtTime(0.001, t0);
      env.gain.linearRampToValueAtTime(i < 2 ? 0.2 : 0.16, t0 + 0.04);
      env.gain.exponentialRampToValueAtTime(0.0001, t0 + 1.25);
      osc.connect(lp);
      lp.connect(env);
      env.connect(this.sfxMasterGain);
      osc.start(t0);
      osc.stop(t0 + 1.3);
    });
    // High golden bell shimmer
    [1174.66, 1760.0].forEach((freq, idx) => {
      if (!this.ctx || !this.sfxMasterGain) return;
      const bell = this.ctx.createOscillator();
      const bEnv = this.ctx.createGain();
      const t0 = now + 0.34 + idx * 0.09;
      bell.type = 'sine';
      bell.frequency.setValueAtTime(freq, t0);
      bEnv.gain.setValueAtTime(0.001, t0);
      bEnv.gain.linearRampToValueAtTime(0.16, t0 + 0.015);
      bEnv.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.85);
      bell.connect(bEnv);
      bEnv.connect(this.sfxMasterGain);
      bell.start(t0);
      bell.stop(t0 + 0.9);
    });
  }

  // Swirling violet-gold thunder-chime fanfare on Monster Evolution Ritual!
  public playEvolutionRitual(): void {
    if (!this.ensureReady() || !this.ctx || !this.sfxMasterGain) return;
    const now = this.ctx.currentTime;
    // Deep thunder swell
    const sub = this.ctx.createOscillator();
    const sEnv = this.ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(75, now);
    sub.frequency.exponentialRampToValueAtTime(165, now + 0.35);
    sub.frequency.exponentialRampToValueAtTime(52, now + 0.9);
    sEnv.gain.setValueAtTime(0.001, now);
    sEnv.gain.linearRampToValueAtTime(0.42, now + 0.14);
    sEnv.gain.exponentialRampToValueAtTime(0.001, now + 0.92);
    sub.connect(sEnv);
    sEnv.connect(this.sfxMasterGain);
    sub.start(now);
    sub.stop(now + 0.95);

    // Ascending crystalline chord
    [329.63, 440.0, 587.33, 880.0, 1174.66].forEach((freq, i) => {
      if (!this.ctx || !this.sfxMasterGain) return;
      const osc = this.ctx.createOscillator();
      const env = this.ctx.createGain();
      const t0 = now + 0.08 + i * 0.065;
      osc.type = i % 2 === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, t0);
      env.gain.setValueAtTime(0.001, t0);
      env.gain.linearRampToValueAtTime(0.17, t0 + 0.025);
      env.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.82);
      osc.connect(env);
      env.connect(this.sfxMasterGain);
      osc.start(t0);
      osc.stop(t0 + 0.86);
    });
  }

  // Prismatic elemental chime on Rank A Elemental Infusion
  public playElementInfuse(): void {
    if (!this.ensureReady() || !this.ctx || !this.sfxMasterGain) return;
    const now = this.ctx.currentTime;
    [523.25, 698.46, 987.77, 1318.5].forEach((freq, i) => {
      if (!this.ctx || !this.sfxMasterGain) return;
      const osc = this.ctx.createOscillator();
      const env = this.ctx.createGain();
      const t0 = now + i * 0.05;
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t0);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.06, t0 + 0.25);
      env.gain.setValueAtTime(0.001, t0);
      env.gain.linearRampToValueAtTime(0.15, t0 + 0.015);
      env.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.45);
      osc.connect(env);
      env.connect(this.sfxMasterGain);
      osc.start(t0);
      osc.stop(t0 + 0.48);
    });
  }

  // Metallic chain-clank + amethyst containment lock when capturing a Raider!
  public playCaptureChains(): void {
    if (!this.ensureReady() || !this.ctx || !this.sfxMasterGain) return;
    const now = this.ctx.currentTime;
    [720, 540, 880, 460].forEach((freq, i) => {
      if (!this.ctx || !this.sfxMasterGain) return;
      const osc = this.ctx.createOscillator();
      const env = this.ctx.createGain();
      const t0 = now + i * 0.055;
      osc.type = 'square';
      osc.frequency.setValueAtTime(freq, t0);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.52, t0 + 0.07);
      env.gain.setValueAtTime(0.14, t0);
      env.gain.exponentialRampToValueAtTime(0.001, t0 + 0.085);
      osc.connect(env);
      env.connect(this.sfxMasterGain);
      osc.start(t0);
      osc.stop(t0 + 0.095);
    });
  }

  // Dark violet ritual hum on converting a prisoner into a loyal Dark Thrall
  public playThrallConvert(): void {
    if (!this.ensureReady() || !this.ctx || !this.sfxMasterGain) return;
    const now = this.ctx.currentTime;
    [130.81, 196.0, 261.63, 392.0].forEach((freq, i) => {
      if (!this.ctx || !this.sfxMasterGain) return;
      const osc = this.ctx.createOscillator();
      const env = this.ctx.createGain();
      const t0 = now + i * 0.07;
      osc.type = i < 2 ? 'sawtooth' : 'triangle';
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(640, t0);
      osc.frequency.setValueAtTime(freq, t0);
      env.gain.setValueAtTime(0.001, t0);
      env.gain.linearRampToValueAtTime(0.16, t0 + 0.04);
      env.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.7);
      osc.connect(lp);
      lp.connect(env);
      env.connect(this.sfxMasterGain);
      osc.start(t0);
      osc.stop(t0 + 0.74);
    });
  }

  // Heavy gilded chest creak + warm chime on opening the Loot Vault
  public playVaultOpen(): void {
    this.playModalSlide(true);
    if (!this.ensureReady() || !this.ctx || !this.sfxMasterGain) return;
    const now = this.ctx.currentTime;
    [587.33, 880.0, 1174.66].forEach((freq, i) => {
      if (!this.ctx || !this.sfxMasterGain) return;
      const osc = this.ctx.createOscillator();
      const env = this.ctx.createGain();
      const t0 = now + 0.03 + i * 0.045;
      osc.type = i === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, t0);
      env.gain.setValueAtTime(0.001, t0);
      env.gain.linearRampToValueAtTime(0.13, t0 + 0.012);
      env.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.28);
      osc.connect(env);
      env.connect(this.sfxMasterGain);
      osc.start(t0);
      osc.stop(t0 + 0.3);
    });
  }

  // Distinct Rank-scaled Loot Drop chime (A & S Ranks get resonant crystal-gold fanfare!)
  public playLootDrop(rank: 'E' | 'D' | 'C' | 'B' | 'A' | 'S'): void {
    if (!this.ensureReady() || !this.ctx || !this.sfxMasterGain) return;
    const now = this.ctx.currentTime;
    const chords: Record<'E' | 'D' | 'C' | 'B' | 'A' | 'S', number[]> = {
      E: [523.25],
      D: [587.33, 783.99],
      C: [659.25, 880.0, 1174.66],
      B: [587.33, 880.0, 1174.66, 1396.91],
      A: [440.0, 659.25, 880.0, 1318.5, 1760.0],
      S: [293.66, 440.0, 587.33, 880.0, 1174.66, 1760.0, 2349.32],
    };
    const notes = chords[rank];
    const isLegendary = rank === 'A' || rank === 'S';
    notes.forEach((freq, i) => {
      if (!this.ctx || !this.sfxMasterGain) return;
      const osc = this.ctx.createOscillator();
      const env = this.ctx.createGain();
      const t0 = now + i * (isLegendary ? 0.055 : 0.04);
      osc.type = isLegendary && i < 2 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, t0);
      env.gain.setValueAtTime(0.001, t0);
      env.gain.linearRampToValueAtTime(isLegendary ? 0.19 : 0.13, t0 + 0.015);
      env.gain.exponentialRampToValueAtTime(0.0001, t0 + (isLegendary ? 0.72 : 0.32));
      osc.connect(env);
      env.connect(this.sfxMasterGain);
      osc.start(t0);
      osc.stop(t0 + (isLegendary ? 0.76 : 0.35));
    });
  }

  // Crisp magnetic zip + sparkle chime when collecting a 3D loot drop
  public playLootPickup(rank: 'E' | 'D' | 'C' | 'B' | 'A' | 'S'): void {
    if (!this.ensureReady() || !this.ctx || !this.sfxMasterGain) return;
    const now = this.ctx.currentTime;
    const highBoost = rank === 'S' ? 1.35 : rank === 'A' ? 1.2 : rank === 'B' ? 1.1 : 1.0;
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(620 * highBoost, now);
    osc.frequency.exponentialRampToValueAtTime(1480 * highBoost, now + 0.14);
    env.gain.setValueAtTime(0.001, now);
    env.gain.linearRampToValueAtTime(0.18, now + 0.015);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);
    osc.connect(env);
    env.connect(this.sfxMasterGain);
    osc.start(now);
    osc.stop(now + 0.24);
  }

  // Solid metallic forge-lock clank + bright arcane ring when equipping gear to a monster
  public playEquipGear(): void {
    if (!this.ensureReady() || !this.ctx || !this.sfxMasterGain) return;
    const now = this.ctx.currentTime;
    const thud = this.ctx.createOscillator();
    const tEnv = this.ctx.createGain();
    thud.type = 'triangle';
    thud.frequency.setValueAtTime(220, now);
    thud.frequency.exponentialRampToValueAtTime(88, now + 0.09);
    tEnv.gain.setValueAtTime(0.32, now);
    tEnv.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    thud.connect(tEnv);
    tEnv.connect(this.sfxMasterGain);
    thud.start(now);
    thud.stop(now + 0.11);

    [880, 1318.5].forEach((freq, i) => {
      if (!this.ctx || !this.sfxMasterGain) return;
      const osc = this.ctx.createOscillator();
      const env = this.ctx.createGain();
      const t0 = now + 0.03 + i * 0.055;
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t0);
      env.gain.setValueAtTime(0.001, t0);
      env.gain.linearRampToValueAtTime(0.16, t0 + 0.012);
      env.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.34);
      osc.connect(env);
      env.connect(this.sfxMasterGain);
      osc.start(t0);
      osc.stop(t0 + 0.36);
    });
  }

  // Rapid shimmering coin cascade on Black Market Quick-Sell
  public playQuickSellCascade(): void {
    if (!this.ensureReady() || !this.ctx || !this.sfxMasterGain) return;
    const now = this.ctx.currentTime;
    [1046.5, 1318.5, 1567.98, 1760.0, 2093.0].forEach((freq, i) => {
      if (!this.ctx || !this.sfxMasterGain) return;
      const osc = this.ctx.createOscillator();
      const env = this.ctx.createGain();
      const t0 = now + i * 0.042;
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t0);
      env.gain.setValueAtTime(0.001, t0);
      env.gain.linearRampToValueAtTime(0.16, t0 + 0.01);
      env.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.24);
      osc.connect(env);
      env.connect(this.sfxMasterGain);
      osc.start(t0);
      osc.stop(t0 + 0.26);
    });
  }

  // Crisp mystic chime for new Shadow Codex discovery (extra celestial fanfare for Ultra-Rare!)
  public playCodexUnlock(ultraRare: boolean): void {
    if (!this.ensureReady() || !this.ctx || !this.sfxMasterGain) return;
    const now = this.ctx.currentTime;
    const notes = ultraRare
      ? [587.33, 880.0, 1174.66, 1396.91, 1760.0]
      : [587.33, 880.0, 1174.66];
    const spacing = ultraRare ? 0.06 : 0.055;
    notes.forEach((freq, i) => {
      if (!this.ctx || !this.sfxMasterGain) return;
      const osc = this.ctx.createOscillator();
      const env = this.ctx.createGain();
      const t0 = now + i * spacing;
      osc.type = ultraRare && i >= 3 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, t0);
      env.gain.setValueAtTime(0.001, t0);
      env.gain.linearRampToValueAtTime(ultraRare ? 0.19 : 0.15, t0 + 0.015);
      env.gain.exponentialRampToValueAtTime(0.0001, t0 + (ultraRare ? 0.55 : 0.34));
      osc.connect(env);
      env.connect(this.sfxMasterGain);
      osc.start(t0);
      osc.stop(t0 + (ultraRare ? 0.58 : 0.36));
    });
  }

  // Step 9: Grand Mythic Overlord Rank S Coronation brass-and-bell anthem!
  public playOverlordCoronationFanfare(): void {
    if (!this.ensureReady() || !this.ctx || !this.sfxMasterGain) return;
    const now = this.ctx.currentTime;
    // Deep majestic obsidian timpani / brass swell
    const brassChord = [146.83, 220.0, 293.66, 369.99, 440.0, 587.33, 739.99, 880.0];
    brassChord.forEach((freq, i) => {
      if (!this.ctx || !this.sfxMasterGain) return;
      const osc = this.ctx.createOscillator();
      const lp = this.ctx.createBiquadFilter();
      const env = this.ctx.createGain();
      const t0 = now + i * 0.085;
      osc.type = i < 4 ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(freq, t0);
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(1600, t0);
      env.gain.setValueAtTime(0.001, t0);
      env.gain.linearRampToValueAtTime(i < 2 ? 0.22 : 0.16, t0 + 0.05);
      env.gain.exponentialRampToValueAtTime(0.0001, t0 + 1.85);
      osc.connect(lp);
      lp.connect(env);
      env.connect(this.sfxMasterGain);
      osc.start(t0);
      osc.stop(t0 + 1.9);
    });
    // Radiant golden coronation bells
    [1174.66, 1479.98, 1760.0, 2349.32].forEach((freq, idx) => {
      if (!this.ctx || !this.sfxMasterGain) return;
      const bell = this.ctx.createOscillator();
      const bEnv = this.ctx.createGain();
      const t0 = now + 0.55 + idx * 0.11;
      bell.type = 'sine';
      bell.frequency.setValueAtTime(freq, t0);
      bEnv.gain.setValueAtTime(0.001, t0);
      bEnv.gain.linearRampToValueAtTime(0.18, t0 + 0.015);
      bEnv.gain.exponentialRampToValueAtTime(0.0001, t0 + 1.25);
      bell.connect(bEnv);
      bEnv.connect(this.sfxMasterGain);
      bell.start(t0);
      bell.stop(t0 + 1.3);
    });
  }

  public triggerHaptic(style: HapticStyle, settings: GameSettings): void {
    if (!settings.hapticsEnabled) return;
    if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') {
      return;
    }
    try {
      navigator.vibrate(getHapticPattern(style));
    } catch {
      // Ignore browser haptic errors
    }
  }
}

export const dungeonAudio = new DungeonAudioEngine();
