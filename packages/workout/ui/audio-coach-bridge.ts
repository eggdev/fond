import type { AudioCue } from '@repo/workout/types/workout';

export type CoachBeepKind = 'countdown' | 'transition' | 'complete';

const VOICE_ENABLED_PREF_ID = 'fond.v2.voice-coach-enabled';
let memoryVoiceEnabled: boolean | null = null;

function isRecord(value: unknown): value is globalThis.Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function getFondNativeModule(): globalThis.Record<string, unknown> | undefined {
  const expo: unknown = Reflect.get(globalThis, 'expo');
  if (!isRecord(expo)) {
    return undefined;
  }
  const { modules } = expo;
  if (!isRecord(modules)) {
    return undefined;
  }
  const { FondNative: fondNative } = modules;
  return isRecord(fondNative) ? fondNative : undefined;
}

function readPreference(key: string): string | null {
  try {
    const storage: unknown = Reflect.get(globalThis, 'localStorage');
    if (isRecord(storage) && typeof storage['getItem'] === 'function') {
      const val: unknown = Reflect.apply(storage['getItem'], storage, [key]);
      if (typeof val === 'string') {
        return val;
      }
    }
  } catch {
    // Fall through to native storage.
  }
  try {
    const nativeMod = getFondNativeModule();
    const fn = nativeMod?.['getStorageItem'];
    if (typeof fn === 'function') {
      const val: unknown = Reflect.apply(fn, nativeMod, [key]);
      return typeof val === 'string' ? val : null;
    }
  } catch {
    // Native storage unavailable.
  }
  return null;
}

function writePreference(key: string, value: string): void {
  try {
    const storage: unknown = Reflect.get(globalThis, 'localStorage');
    if (isRecord(storage) && typeof storage['setItem'] === 'function') {
      Reflect.apply(storage['setItem'], storage, [key, value]);
      return;
    }
  } catch {
    // Fall through to native storage.
  }
  try {
    const nativeMod = getFondNativeModule();
    const fn = nativeMod?.['setStorageItem'];
    if (typeof fn === 'function') {
      Reflect.apply(fn, nativeMod, [key, value]);
    }
  } catch {
    // Memory-only runtime.
  }
}

export function readVoiceCoachEnabled(): boolean {
  const stored = readPreference(VOICE_ENABLED_PREF_ID);
  if (stored === '0' || stored === 'false') {
    memoryVoiceEnabled = false;
    return false;
  }
  if (stored === '1' || stored === 'true') {
    memoryVoiceEnabled = true;
    return true;
  }
  return memoryVoiceEnabled ?? true;
}

export function saveVoiceCoachEnabled(enabled: boolean): boolean {
  memoryVoiceEnabled = enabled;
  writePreference(VOICE_ENABLED_PREF_ID, enabled ? '1' : '0');
  return enabled;
}

type WebAudioOscillator = {
  type: OscillatorType;
  frequency: { setValueAtTime: (value: number, startTime: number) => void };
  connect: (destination: unknown) => void;
  start: (when?: number) => void;
  stop: (when?: number) => void;
};

type WebAudioGain = {
  gain: {
    setValueAtTime: (value: number, startTime: number) => void;
    linearRampToValueAtTime: (value: number, endTime: number) => void;
    exponentialRampToValueAtTime: (value: number, endTime: number) => void;
  };
  connect: (destination: unknown) => void;
};

type MinimalAudioContext = {
  currentTime: number;
  state: string;
  destination: unknown;
  resume: () => Promise<void>;
  createOscillator: () => WebAudioOscillator;
  createGain: () => WebAudioGain;
};

function isMinimalAudioContext(value: unknown): value is MinimalAudioContext {
  return (
    isRecord(value) &&
    typeof value['createOscillator'] === 'function' &&
    typeof value['createGain'] === 'function' &&
    typeof value['currentTime'] === 'number'
  );
}

let cachedWebAudioCtx: MinimalAudioContext | null = null;

function getWebAudioContext(): MinimalAudioContext | null {
  if (cachedWebAudioCtx !== null) {
    return cachedWebAudioCtx;
  }
  const rawCtor: unknown =
    Reflect.get(globalThis, 'AudioContext') ?? Reflect.get(globalThis, 'webkitAudioContext');
  if (typeof rawCtor !== 'function') {
    return null;
  }
  try {
    const instance: unknown = Reflect.construct(rawCtor, []);
    if (isMinimalAudioContext(instance)) {
      cachedWebAudioCtx = instance;
      return instance;
    }
    return null;
  } catch {
    return null;
  }
}

function notesForBeep(
  kind: CoachBeepKind,
): ReadonlyArray<readonly [number, number, number, number]> {
  if (kind === 'complete') {
    return [
      [587.33, 0, 0.06, 0.14],
      [739.99, 0.078, 0.06, 0.14],
      [880, 0.156, 0.09, 0.14],
    ];
  }
  if (kind === 'transition') {
    return [
      [660, 0, 0.055, 0.12],
      [880, 0.075, 0.075, 0.12],
    ];
  }
  return [[660, 0, 0.075, 0.1]];
}

async function resumeWebAudioContext(ctx: MinimalAudioContext): Promise<void> {
  try {
    await ctx.resume();
  } catch {
    // Ignore autoplay-policy rejections until the user interacts.
  }
}

function playWebBeep(kind: CoachBeepKind): boolean {
  const ctx = getWebAudioContext();
  if (ctx === null) {
    return false;
  }
  try {
    if (ctx.state === 'suspended') {
      void resumeWebAudioContext(ctx);
    }
    const now = ctx.currentTime;
    const notes = notesForBeep(kind);

    for (const [freq, offsetS, durS, gainPeak] of notes) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + offsetS);
      gain.gain.setValueAtTime(0.0001, now + offsetS);
      gain.gain.linearRampToValueAtTime(gainPeak, now + offsetS + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + offsetS + durS);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + offsetS);
      osc.stop(now + offsetS + durS + 0.015);
    }
    return true;
  } catch {
    return false;
  }
}

function speakWebCue(text: string, interrupt: boolean): boolean {
  const synth: unknown = Reflect.get(globalThis, 'speechSynthesis');
  const utteranceCtor: unknown = Reflect.get(globalThis, 'SpeechSynthesisUtterance');
  if (!isRecord(synth) || typeof synth['speak'] !== 'function') {
    return false;
  }
  if (typeof utteranceCtor !== 'function') {
    return false;
  }
  try {
    if (interrupt && typeof synth['cancel'] === 'function') {
      Reflect.apply(synth['cancel'], synth, []);
    }
    const utterance: unknown = Reflect.construct(utteranceCtor, [text]);
    if (isRecord(utterance)) {
      utterance['rate'] = 1.02;
    }
    Reflect.apply(synth['speak'], synth, [utterance]);
    return true;
  } catch {
    return false;
  }
}

function stopWebAudio(): boolean {
  const synth: unknown = Reflect.get(globalThis, 'speechSynthesis');
  if (isRecord(synth) && typeof synth['cancel'] === 'function') {
    try {
      Reflect.apply(synth['cancel'], synth, []);
      return true;
    } catch {
      return false;
    }
  }
  return false;
}

export function speakCoachCue(text: string, interrupt = true): boolean {
  const trimmed = text.trim();
  if (!trimmed) {
    return false;
  }
  try {
    const nativeMod = getFondNativeModule();
    const fn = nativeMod?.['speakCoachCue'];
    if (typeof fn === 'function') {
      return Reflect.apply(fn, nativeMod, [trimmed, interrupt]) === true;
    }
  } catch {
    return false;
  }
  return speakWebCue(trimmed, interrupt);
}

export function playCoachBeep(kind: CoachBeepKind): boolean {
  try {
    const nativeMod = getFondNativeModule();
    const fn = nativeMod?.['playCoachBeep'];
    if (typeof fn === 'function') {
      return Reflect.apply(fn, nativeMod, [kind]) === true;
    }
  } catch {
    return false;
  }
  return playWebBeep(kind);
}

export function stopCoachAudio(): boolean {
  try {
    const nativeMod = getFondNativeModule();
    const fn = nativeMod?.['stopCoachAudio'];
    if (typeof fn === 'function') {
      return Reflect.apply(fn, nativeMod, []) === true;
    }
  } catch {
    return false;
  }
  return stopWebAudio();
}

export function dispatchCoachAudioCues(
  cues: ReadonlyArray<AudioCue>,
  options?: { readonly stepTransitioned?: boolean; readonly completed?: boolean },
): void {
  const hasCountdown = cues.some((cue) => cue.kind === 'countdown');
  const speechCues = cues.filter((cue) => cue.kind !== 'countdown' && cue.text.trim().length > 0);
  const completed = options?.completed === true || cues.some((cue) => cue.kind === 'complete');

  if (options?.stepTransitioned === true) {
    playCoachBeep(completed ? 'complete' : 'transition');
  } else if (hasCountdown) {
    playCoachBeep('countdown');
  }

  for (let i = 0; i < speechCues.length; i++) {
    const cue = speechCues[i];
    if (cue !== undefined) {
      speakCoachCue(cue.text, i === 0);
    }
  }
}
