import type {
  MealSlot,
  MealVoteChoice,
  PantryStorage,
  ShoppingAisle,
} from '@repo/fond/contract/fond';

export const MAX_ACTIONS_PER_TURN = 10;
export const MAX_ITEMS_PER_ACTION = 30;
export const MAX_ITEM_LINE_LENGTH = 200;

export const ALLOWED_IMAGE_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/heic',
] as const;

export type AllowedImageMimeType = (typeof ALLOWED_IMAGE_MIME_TYPES)[number];

export function isAllowedImageMimeType(value: string): value is AllowedImageMimeType {
  return (
    value === 'image/jpeg' ||
    value === 'image/png' ||
    value === 'image/webp' ||
    value === 'image/heic'
  );
}

export type HabitField = 'proteinHit' | 'kcalHit' | 'creatine' | 'workoutDone' | 'zone2Done';

export type ShoppingItemDraft = {
  readonly name: string;
  readonly quantity: string;
  readonly aisle: ShoppingAisle;
  readonly note: string;
};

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
    }
  | {
      readonly kind: 'add_shopping_items';
      readonly items: ReadonlyArray<ShoppingItemDraft>;
    }
  | {
      readonly kind: 'toggle_shopping_item';
      readonly name: string;
      readonly checked: boolean;
    }
  | {
      readonly kind: 'clear_checked_shopping_items';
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

const AISLE_PATTERNS: ReadonlyArray<readonly [ShoppingAisle, RegExp]> = [
  ['frozen', /\b(frozen|ice cream|sorbet|edamame|popsicle|tater tot)\b/iu],
  [
    'meat',
    /\b(chicken|beef|steak|sirloin|ribeye|pork|turkey|salmon|shrimp|fish|tuna|cod|tilapia|bacon|sausage|lamb|ham|prosciutto|deli|meatball|ground)\b/iu,
  ],
  [
    'dairy',
    /\b(milk|yogurt|cheese|butter|cream|cottage|kefir|eggs?|mozzarella|cheddar|parmesan|feta|ricotta)\b/iu,
  ],
  [
    'bakery',
    /\b(bread|buns?|bagels?|tortillas?|pita|naan|croissant|rolls?|baguette|muffins?|sourdough|lavash)\b/iu,
  ],
  [
    'produce',
    /\b(apples?|bananas?|berr(?:y|ies)|blueberr(?:y|ies)|strawberr(?:y|ies)|raspberr(?:y|ies)|lemons?|limes?|oranges?|avocados?|spinach|kale|lettuce|arugula|broccoli|carrots?|onions?|garlic|tomato(?:es)?|peppers?|jalapenos?|cucumbers?|cilantro|parsley|basil|ginger|potato(?:es)?|mushrooms?|zucchini|asparagus|celery|cabbage|slaw|scallions?|shallots?|corn|grapes?|mangos?|pineapple|herbs?|salad|greens)\b/iu,
  ],
  [
    'pantry',
    /\b(rice|pasta|oats|quinoa|flour|sugar|oil|vinegar|soy sauce|tamari|sauce|salsa|broth|stock|beans?|lentils?|chickpeas?|canned|spices?|salt|honey|maple|peanut butter|almond butter|nuts?|almonds?|walnuts?|chia|chips|crackers?|cereal|granola|coffee|tea|whey|protein|creatine|mayo|mustard|ketchup|sriracha|sesame|seasoning)\b/iu,
  ],
];

export function parseShoppingAisle(value: unknown): ShoppingAisle | null {
  if (typeof value !== 'string') {
    return null;
  }
  const normalized = value.trim().toLowerCase();
  if (
    normalized === 'produce' ||
    normalized === 'meat' ||
    normalized === 'dairy' ||
    normalized === 'pantry' ||
    normalized === 'frozen' ||
    normalized === 'bakery' ||
    normalized === 'other'
  ) {
    return normalized;
  }
  return null;
}

export function inferAisle(name: string): ShoppingAisle {
  for (const [aisle, pattern] of AISLE_PATTERNS) {
    if (pattern.test(name)) {
      return aisle;
    }
  }
  return 'other';
}

function formatQuantity(rawQty: unknown): string {
  if (typeof rawQty === 'string') {
    return rawQty.trim().slice(0, 60);
  }
  if (typeof rawQty === 'number' && Number.isFinite(rawQty)) {
    return String(rawQty).slice(0, 60);
  }
  return '';
}

function sanitizeShoppingItemEntry(entry: unknown): ShoppingItemDraft | null {
  if (typeof entry === 'string') {
    const name = entry.trim().slice(0, 160);
    if (name.length === 0) {
      return null;
    }
    return { name, quantity: '', aisle: inferAisle(name), note: '' };
  }
  if (!isRecord(entry)) {
    return null;
  }
  const name = typeof entry['name'] === 'string' ? entry['name'].trim().slice(0, 160) : '';
  if (name.length === 0) {
    return null;
  }
  const quantity = formatQuantity(entry['quantity']);
  const aisle = parseShoppingAisle(entry['aisle']) ?? inferAisle(name);
  const note = typeof entry['note'] === 'string' ? entry['note'].trim().slice(0, 200) : '';
  return { name, quantity, aisle, note };
}

function sanitizeLogMeal(raw: Readonly<globalThis.Record<string, unknown>>): AgentAction | null {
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

function sanitizeAddPantryItems(
  raw: Readonly<globalThis.Record<string, unknown>>,
): AgentAction | null {
  if (!globalThis.Array.isArray(raw['lines'])) {
    return null;
  }
  const lines = raw['lines']
    .filter((line): line is string => typeof line === 'string')
    .map((line) => line.trim().slice(0, MAX_ITEM_LINE_LENGTH))
    .filter((line) => line.length > 0)
    .slice(0, MAX_ITEMS_PER_ACTION);
  return lines.length > 0 ? { kind: 'add_pantry_items', lines } : null;
}

function sanitizeAddShoppingItems(
  raw: Readonly<globalThis.Record<string, unknown>>,
): AgentAction | null {
  if (!globalThis.Array.isArray(raw['items'])) {
    return null;
  }
  const items: ShoppingItemDraft[] = [];
  for (const entry of raw['items']) {
    if (items.length >= MAX_ITEMS_PER_ACTION) {
      break;
    }
    const sanitized = sanitizeShoppingItemEntry(entry);
    if (sanitized !== null) {
      items.push(sanitized);
    }
  }
  return items.length > 0 ? { kind: 'add_shopping_items', items } : null;
}

export function sanitizeAgentAction(raw: unknown): AgentAction | null {
  if (!isRecord(raw) || typeof raw['kind'] !== 'string') {
    return null;
  }
  const { kind } = raw;
  if (kind === 'log_meal') {
    return sanitizeLogMeal(raw);
  }
  if (kind === 'add_pantry_items') {
    return sanitizeAddPantryItems(raw);
  }
  if (kind === 'toggle_habit') {
    const field = parseHabitField(raw['field']);
    return field && typeof raw['value'] === 'boolean'
      ? { kind: 'toggle_habit', field, value: raw['value'] }
      : null;
  }
  if (kind === 'cast_meal_vote') {
    const recipeId =
      typeof raw['recipeId'] === 'string' ? raw['recipeId'].trim().slice(0, 120) : '';
    const vote = parseVoteChoice(raw['vote']);
    return recipeId.length > 0 && vote ? { kind: 'cast_meal_vote', recipeId, vote } : null;
  }
  if (kind === 'add_shopping_items') {
    return sanitizeAddShoppingItems(raw);
  }
  if (kind === 'toggle_shopping_item') {
    const name = typeof raw['name'] === 'string' ? raw['name'].trim().slice(0, 160) : '';
    return name.length > 0 && typeof raw['checked'] === 'boolean'
      ? { kind: 'toggle_shopping_item', name, checked: raw['checked'] }
      : null;
  }
  if (kind === 'clear_checked_shopping_items') {
    return { kind: 'clear_checked_shopping_items' };
  }
  return null;
}

export function sanitizeAgentActions(
  rawActions: ReadonlyArray<unknown>,
): ReadonlyArray<AgentAction> {
  const actions: AgentAction[] = [];
  for (const rawAction of rawActions) {
    if (actions.length >= MAX_ACTIONS_PER_TURN) {
      break;
    }
    const sanitized = sanitizeAgentAction(rawAction);
    if (sanitized !== null) {
      actions.push(sanitized);
    }
  }
  return actions;
}
