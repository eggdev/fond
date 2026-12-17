import * as CoachCharacter from '@repo/workout/types/coach-character';
import type { CoachCharacterConfig } from '@repo/workout/types/coach-character';

const COACH_PREF_SLOT = 'fond.v2.coach-character';

let memoryCoachFallback: CoachCharacterConfig | null = null;
const listeners = new Set<(config: CoachCharacterConfig) => void>();

function isRecord(value: unknown): value is globalThis.Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function readStorage(): string | null {
  try {
    const storage: unknown = Reflect.get(globalThis, 'localStorage');
    if (!isRecord(storage) || typeof storage['getItem'] !== 'function') {
      return null;
    }
    const value: unknown = Reflect.apply(storage['getItem'], storage, [COACH_PREF_SLOT]);
    return typeof value === 'string' ? value : null;
  } catch {
    return null;
  }
}

function writeStorage(serialized: string): void {
  try {
    const storage: unknown = Reflect.get(globalThis, 'localStorage');
    if (!isRecord(storage) || typeof storage['setItem'] !== 'function') {
      return;
    }
    Reflect.apply(storage['setItem'], storage, [COACH_PREF_SLOT, serialized]);
  } catch {
    // Fallback to in-memory storage when storage is restricted.
  }
}

export function loadCoachCharacter(): CoachCharacterConfig {
  const raw = readStorage();
  if (raw) {
    try {
      const parsed = CoachCharacter.normalizeCoachCharacter(JSON.parse(raw));
      memoryCoachFallback = parsed;
      return parsed;
    } catch {
      // Ignore corrupt saved payloads and fall back cleanly.
    }
  }
  return memoryCoachFallback ?? CoachCharacter.DEFAULT_COACH_CHARACTER;
}

export function saveCoachCharacter(config: CoachCharacterConfig): CoachCharacterConfig {
  const normalized = CoachCharacter.normalizeCoachCharacter(config);
  memoryCoachFallback = normalized;
  writeStorage(JSON.stringify(normalized));
  for (const listener of listeners) {
    listener(normalized);
  }
  return normalized;
}

export function subscribeCoachCharacter(
  listener: (config: CoachCharacterConfig) => void,
): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
