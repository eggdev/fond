import type { MealSlot, MealVoteChoice, PantryStorage } from '@repo/fond/contract/fond';

export type HabitField = 'proteinHit' | 'kcalHit' | 'creatine' | 'workoutDone' | 'zone2Done';

export type AgentAction =
  | {
      readonly kind: 'log_meal';
      readonly title: string;
      readonly mealSlot: MealSlot;
      readonly kcal: number;
      readonly proteinG: number;
      readonly carbsG: number;
      readonly fatG: number;
      readonly notes?: string | undefined;
    }
  | {
      readonly kind: 'add_pantry_items';
      readonly lines: ReadonlyArray<string>;
    }
  | {
      readonly kind: 'toggle_habit';
      readonly field: HabitField;
      readonly value: boolean;
    }
  | {
      readonly kind: 'cast_meal_vote';
      readonly recipeId: string;
      readonly vote: MealVoteChoice;
    };

export function isRecord(value: unknown): value is Readonly<globalThis.Record<string, unknown>> {
  return typeof value === 'object' && value !== null && !globalThis.Array.isArray(value);
}

export function clampNonNegativeInt(value: unknown, max = 20_000): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return 0;
  }
  return Math.max(0, Math.min(max, Math.round(value)));
}

export function clampConfidence(value: unknown, fallback = 0.7): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return fallback;
  }
  return Number(Math.max(0, Math.min(1, value)).toFixed(2));
}

export function parseMealSlot(value: unknown, fallback: MealSlot): MealSlot {
  if (value === 'breakfast' || value === 'lunch' || value === 'dinner' || value === 'snack') {
    return value;
  }
  return fallback;
}

export function parseStorage(value: unknown): PantryStorage | null {
  if (value === 'freezer' || value === 'fridge' || value === 'pantry' || value === 'counter') {
    return value;
  }
  return null;
}

function parseHabitField(value: unknown): HabitField | null {
  if (
    value === 'proteinHit' ||
    value === 'kcalHit' ||
    value === 'creatine' ||
    value === 'workoutDone' ||
    value === 'zone2Done'
  ) {
    return value;
  }
  return null;
}

function parseVoteChoice(value: unknown): MealVoteChoice | null {
  if (value === 'yes' || value === 'no' || value === 'craving') {
    return value;
  }
  return null;
}

export function sanitizeAgentAction(raw: unknown): AgentAction | null {
  if (!isRecord(raw) || typeof raw['kind'] !== 'string') {
    return null;
  }
  const { kind } = raw;
  if (kind === 'log_meal') {
    const title = typeof raw['title'] === 'string' ? raw['title'].trim().slice(0, 160) : '';
    if (title.length === 0) {
      return null;
    }
    const notes = typeof raw['notes'] === 'string' ? raw['notes'].trim().slice(0, 600) : undefined;
    return {
      kind: 'log_meal',
      title,
      mealSlot: parseMealSlot(raw['mealSlot'], 'lunch'),
      kcal: clampNonNegativeInt(raw['kcal'], 10_000),
      proteinG: clampNonNegativeInt(raw['proteinG'], 500),
      carbsG: clampNonNegativeInt(raw['carbsG'], 1000),
      fatG: clampNonNegativeInt(raw['fatG'], 500),
      ...(notes ? { notes } : {}),
    };
  }
  if (kind === 'add_pantry_items') {
    if (!globalThis.Array.isArray(raw['lines'])) {
      return null;
    }
    const lines = raw['lines']
      .filter((line): line is string => typeof line === 'string')
      .map((line) => line.trim())
      .filter((line) => line.length > 0);
    return lines.length > 0 ? { kind: 'add_pantry_items', lines } : null;
  }
  if (kind === 'toggle_habit') {
    const field = parseHabitField(raw['field']);
    if (!field || typeof raw['value'] !== 'boolean') {
      return null;
    }
    return { kind: 'toggle_habit', field, value: raw['value'] };
  }
  if (kind === 'cast_meal_vote') {
    const recipeId =
      typeof raw['recipeId'] === 'string' ? raw['recipeId'].trim().slice(0, 120) : '';
    const vote = parseVoteChoice(raw['vote']);
    if (recipeId.length === 0 || !vote) {
      return null;
    }
    return { kind: 'cast_meal_vote', recipeId, vote };
  }
  return null;
}
