// Bunyi asas dijana dengan Web Audio (SPEC §10). Tiada fail audio luar.
// Phone (terutama iPhone) hanya benarkan bunyi selepas tap pertama: kita "unlock" masa tu.
import type Phaser from 'phaser';

export type SfxName = 'click' | 'pour' | 'blender' | 'drink' | 'good' | 'bad' | 'discovery' | 'cash' | 'drumroll' | 'crash' | 'fanfare' | 'meh' | 'sad' | 'cast' | 'bite' | 'splash';

const SOUND_KEY = 'ccs_sound';
let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let enabled = true;
let lastCash = 0;

function readSetting(): boolean {
  try {
    return localStorage.getItem(SOUND_KEY) !== '0';
  } catch {
    return true;
  }
}

export function isSoundOn(): boolean {
  return enabled;
}

export function setSoundOn(on: boolean): void {
  enabled = on;
  try {
    localStorage.setItem(SOUND_KEY, on ? '1' : '0');
  } catch {
    // abaikan
  }
}

function audio(): AudioContext | null {
  if (!enabled) return null;
  if (!ctx) {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.35;
    master.connect(ctx.destination);
  }
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

/** Panggil sekali masa Boot. Unlock audio pada sentuhan pertama. */
export function initSfx(_scene: Phaser.Scene): void {
  enabled = readSetting();
  const unlock = () => {
    audio();
    window.removeEventListener('pointerdown', unlock);
    window.removeEventListener('touchend', unlock);
  };
  window.addEventListener('pointerdown', unlock);
  window.addEventListener('touchend', unlock); // iPhone lama perlukan touchend
  // Senyapkan bila tukar app / tab, sambung bila balik
  document.addEventListener('visibilitychange', () => {
    if (!ctx) return;
    if (document.hidden) void ctx.suspend();
    else if (enabled) void ctx.resume();
  });
}

function tone(a: AudioContext, type: OscillatorType, f0: number, f1: number, start: number, dur: number, vol = 0.5): void {
  const o = a.createOscillator();
  const g = a.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f0, start);
  o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), start + dur);
  g.gain.setValueAtTime(vol, start);
  g.gain.exponentialRampToValueAtTime(0.001, start + dur);
  o.connect(g).connect(master!);
  o.start(start);
  o.stop(start + dur + 0.02);
}

function noise(a: AudioContext, start: number, dur: number, f0: number, f1: number, vol = 0.3): void {
  const len = Math.floor(a.sampleRate * dur);
  const buf = a.createBuffer(1, len, a.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  const src = a.createBufferSource();
  src.buffer = buf;
  const filt = a.createBiquadFilter();
  filt.type = 'bandpass';
  filt.frequency.setValueAtTime(f0, start);
  filt.frequency.exponentialRampToValueAtTime(f1, start + dur);
  const g = a.createGain();
  g.gain.setValueAtTime(vol, start);
  g.gain.exponentialRampToValueAtTime(0.001, start + dur);
  src.connect(filt).connect(g).connect(master!);
  src.start(start);
}

export function playSfx(name: SfxName): void {
  const a = audio();
  if (!a || !master) return;
  const t = a.currentTime;
  switch (name) {
    case 'click':
      tone(a, 'square', 880, 660, t, 0.04, 0.2);
      break;
    case 'pour':
      noise(a, t, 0.6, 400, 1600, 0.35);
      break;
    case 'blender':
      tone(a, 'sawtooth', 90, 140, t, 0.7, 0.18);
      noise(a, t, 0.7, 800, 1200, 0.25);
      break;
    case 'drink':
      [320, 260, 210].forEach((f, i) => tone(a, 'sine', f, f * 0.7, t + i * 0.12, 0.1, 0.4));
      break;
    case 'good':
      [523, 659, 784, 1047].forEach((f, i) => tone(a, 'triangle', f, f, t + i * 0.08, 0.18, 0.4));
      break;
    case 'bad':
      tone(a, 'sawtooth', 320, 90, t, 0.6, 0.25);
      tone(a, 'square', 160, 60, t + 0.1, 0.5, 0.12);
      break;
    case 'discovery':
      [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => tone(a, 'square', f, f, t + i * 0.07, 0.2, 0.22));
      [2093, 2637, 3136].forEach((f, i) => tone(a, 'sine', f, f, t + 0.5 + i * 0.09, 0.25, 0.2));
      break;
    case 'drumroll':
      // Gendang laju makin kuat (~1.6 saat)
      for (let i = 0; i < 28; i++) noise(a, t + i * 0.055, 0.05, 180, 120, 0.08 + (i / 28) * 0.25);
      tone(a, 'triangle', 70, 90, t, 1.6, 0.15);
      break;
    case 'crash':
      noise(a, t, 0.9, 6000, 2500, 0.35);
      tone(a, 'square', 110, 55, t, 0.25, 0.2);
      break;
    case 'fanfare':
      [523, 523, 523, 659, 784, 659, 784, 1047].forEach((f, i) => tone(a, 'square', f, f, t + [0, 0.1, 0.2, 0.32, 0.5, 0.62, 0.74, 0.9][i], i === 7 ? 0.5 : 0.11, 0.22));
      [262, 330, 392].forEach((f) => tone(a, 'triangle', f, f, t + 0.9, 0.5, 0.18));
      break;
    case 'meh':
      tone(a, 'triangle', 440, 440, t, 0.15, 0.3);
      tone(a, 'triangle', 392, 392, t + 0.18, 0.25, 0.3);
      break;
    case 'sad':
      // Trombone sedih: wah wah wahhh
      [[392, 370], [370, 349], [349, 300]].forEach(([f0, f1], i) => tone(a, 'sawtooth', f0, f1, t + i * 0.35, i === 2 ? 0.9 : 0.3, 0.16));
      break;
    case 'cast':
      // Joran dibaling: desir angin
      noise(a, t, 0.35, 600, 3000, 0.25);
      break;
    case 'bite':
      // Umpan dimakan: dua bip tinggi
      tone(a, 'square', 1320, 1320, t, 0.06, 0.2);
      tone(a, 'square', 1760, 1760, t + 0.09, 0.08, 0.2);
      break;
    case 'splash':
      noise(a, t, 0.4, 1500, 300, 0.35);
      tone(a, 'sine', 300, 120, t, 0.25, 0.2);
      break;
    case 'cash': {
      // Elak bunyi bertindih terlalu kerap masa laju 4x
      if (t - lastCash < 0.12) return;
      lastCash = t;
      tone(a, 'square', 1200, 1200, t, 0.05, 0.18);
      tone(a, 'square', 1600, 1600, t + 0.06, 0.12, 0.18);
      noise(a, t, 0.05, 3000, 5000, 0.1);
      break;
    }
  }
}
