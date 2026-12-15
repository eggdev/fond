import type {
  FondConcept,
  FondIngredient,
  ParsedPantryLine,
} from '@features/fond/model/catalog-types';
import * as Vocab from '@features/fond/model/pantry-vocab';
import type { PantryStorage } from '@repo/fond/contract/fond';
import { Array } from 'effect';

function normalizeText(input: string): string {
  return input
    .toLowerCase()
    .replaceAll(/[^a-z0-9\s]+/gu, ' ')
    .replaceAll(/\s+/gu, ' ')
    .trim();
}

function singularize(word: string): string {
  if (word.length <= 3) {
    return word;
  }
  if (word.endsWith('ies')) {
    return `${word.slice(0, -3)}y`;
  }
  if (word.endsWith('es') && /(?:ch|sh|s|x|z)es$/u.test(word)) {
    return word.slice(0, -2);
  }
  if (word.endsWith('s') && !word.endsWith('ss')) {
    return word.slice(0, -1);
  }
  return word;
}

function tokenize(input: string): ReadonlyArray<string> {
  return normalizeText(input)
    .split(' ')
    .filter((token) => token.length > 0 && !Vocab.STOP_WORDS.has(token))
    .map(singularize);
}

export function slugify(input: string): string {
  return (
    normalizeText(input).replaceAll(' ', '-').replaceAll(/-+/gu, '-').replaceAll(/^-|-$/gu, '') ||
    'custom-item'
  );
}

function formatDisplayName(input: string): string {
  const trimmed = input.trim();
  if (!trimmed) {
    return 'Custom item';
  }
  return trimmed.slice(0, 1).toUpperCase() + trimmed.slice(1);
}

function splitLines(rawText: string): ReadonlyArray<string> {
  const result: string[] = [];
  for (const rawLine of rawText.split(/\r?\n/u)) {
    const cleaned = rawLine.replace(/^\s*(?:[-*•]+|\d+[.)])\s*/u, '').trim();
    if (!cleaned) {
      continue;
    }
    for (const part of cleaned.split(/[,;]+/u)) {
      const piece = part.trim();
      if (piece) {
        result.push(piece);
      }
    }
  }
  return result;
}

function extractLine(rawLine: string) {
  let working = rawLine.trim();
  let explicitStorage: PantryStorage | null = null;
  const prefixMatch = /^([a-z]+)\s*:\s*(.+)$/iu.exec(working);
  if (prefixMatch?.[1] && prefixMatch[2]) {
    const mapped = Vocab.STORAGE_PREFIX[prefixMatch[1].toLowerCase()];
    if (mapped) {
      explicitStorage = mapped;
      working = prefixMatch[2].trim();
    }
  }
  const parenMatch = /\((freezer|frozen|fridge|pantry|counter)\)\s*$/iu.exec(working);
  if (parenMatch?.[1]) {
    explicitStorage = Vocab.STORAGE_PREFIX[parenMatch[1].toLowerCase()] ?? explicitStorage;
    working = working.slice(0, parenMatch.index).trim();
  }
  let amount = 1;
  let unit = 'each';
  const qtyMatch = /^(\d+(?:\.\d+)?)\s*([a-z]+)?\s+(.+)$/iu.exec(working);
  if (qtyMatch?.[1] && qtyMatch[3]) {
    const parsed = Number(qtyMatch[1]);
    const maybeUnit = qtyMatch[2]?.toLowerCase();
    const mappedUnit = maybeUnit ? Vocab.UNIT_ALIASES[maybeUnit] : undefined;
    if (Number.isFinite(parsed) && parsed > 0) {
      if (mappedUnit) {
        amount = parsed;
        unit = mappedUnit;
        working = qtyMatch[3].trim();
      } else if (!maybeUnit) {
        amount = parsed;
        working = qtyMatch[3].trim();
      }
    }
  }
  return { raw: rawLine.trim(), cleaned: working.trim(), explicitStorage, amount, unit };
}

function inferStorage(cleaned: string, explicit: PantryStorage | null): PantryStorage {
  if (explicit) {
    return explicit;
  }
  const norm = normalizeText(cleaned);
  if (norm.includes('frozen') || norm.includes('freezer')) {
    return 'freezer';
  }
  const words = norm.split(' ');
  if (words.some((w) => Vocab.CONFLICT_MODIFIERS.has(w))) {
    return 'pantry';
  }
  if (words.some((w) => Vocab.COUNTER_HINTS.has(w))) {
    return 'counter';
  }
  if (words.some((w) => Vocab.FRIDGE_HINTS.has(w))) {
    return 'fridge';
  }
  return 'pantry';
}

function hasConflict(inputText: string, candidateText: string): boolean {
  const rawInput = new Set(normalizeText(inputText).split(' ').filter(Boolean));
  const rawCand = new Set(normalizeText(candidateText).split(' ').filter(Boolean));
  for (const mod of Vocab.CONFLICT_MODIFIERS) {
    if (rawInput.has(mod) !== rawCand.has(mod)) {
      return true;
    }
  }
  return false;
}

function scorePhrase(inputText: string, candidateText: string) {
  const normIn = normalizeText(inputText);
  const normCand = normalizeText(candidateText);
  if (!normIn || !normCand) {
    return { score: 0, conflicted: false };
  }
  if (normIn === normCand) {
    return { score: 1, conflicted: false };
  }
  const inTokens = tokenize(inputText);
  const candTokens = tokenize(candidateText);
  const conflicted = hasConflict(inputText, candidateText);
  if (Array.isReadonlyArrayEmpty(inTokens) || Array.isReadonlyArrayEmpty(candTokens)) {
    return { score: 0, conflicted };
  }
  const inSet = new Set(inTokens);
  const candSet = new Set(candTokens);
  let overlap = 0;
  for (const token of inSet) {
    if (candSet.has(token)) {
      overlap += 1;
    }
  }
  if (overlap === 0) {
    if (normIn.includes('popcorn') && normCand.includes('corn')) {
      return { score: 0.62, conflicted: true };
    }
    return { score: 0, conflicted };
  }
  const jaccard = overlap / (inSet.size + candSet.size - overlap);
  const score = conflicted ? Math.min(jaccard + 0.25, 0.72) : jaccard;
  return { score, conflicted };
}

type BestMatch = {
  readonly ingredient: FondIngredient;
  readonly score: number;
  readonly conflicted: boolean;
};

function pickBetter(
  current: BestMatch | null,
  ingredient: FondIngredient,
  cleaned: string,
  phrase: string,
): BestMatch | null {
  const scored = scorePhrase(cleaned, phrase);
  return scored.score > (current?.score ?? 0) ? { ingredient, ...scored } : current;
}

function findBest(
  cleaned: string,
  ingredients: ReadonlyArray<FondIngredient>,
  concepts: ReadonlyArray<FondConcept>,
): BestMatch | null {
  const byId = new Map(ingredients.map((item) => [item.id, item]));
  let best: BestMatch | null = null;

  for (const ingredient of ingredients) {
    best = pickBetter(best, ingredient, cleaned, ingredient.name);
    best = pickBetter(best, ingredient, cleaned, ingredient.id.replaceAll('-', ' '));
    for (const alias of ingredient.aliases) {
      best = pickBetter(best, ingredient, cleaned, alias);
    }
  }
  for (const concept of concepts) {
    const target = byId.get(concept.default);
    if (!target) {
      continue;
    }
    best = pickBetter(best, target, cleaned, concept.name);
    for (const alias of concept.aliases) {
      best = pickBetter(best, target, cleaned, alias);
    }
  }
  return best;
}

/** Local pure pantry parser mirroring Fond's anti-false-positive verification rules. */
export function parsePantryLinesLocal(
  rawText: string,
  ingredients: ReadonlyArray<FondIngredient>,
  concepts: ReadonlyArray<FondConcept>,
): ReadonlyArray<ParsedPantryLine> {
  return splitLines(rawText).map((rawLine) => {
    const extracted = extractLine(rawLine);
    const best = findBest(extracted.cleaned, ingredients, concepts);
    const storage = inferStorage(extracted.cleaned, extracted.explicitStorage);

    if (best !== null && !best.conflicted && best.score >= 0.85) {
      const useDefault = extracted.unit === 'each' && extracted.amount === 1;
      return {
        rawInput: extracted.raw,
        itemId: best.ingredient.id,
        displayName: best.ingredient.name,
        storage: extracted.explicitStorage ?? best.ingredient.storage,
        amount: useDefault && best.ingredient.buy ? best.ingredient.buy.amount : extracted.amount,
        unit: useDefault ? best.ingredient.unit : extracted.unit,
        matchStatus: 'verified',
        suggestedItemId: null,
        suggestedName: null,
        confidence: Number(best.score.toFixed(2)),
      };
    }

    const customId = `custom:${slugify(extracted.cleaned)}`;
    const displayName = formatDisplayName(extracted.cleaned);
    if (best !== null && best.score >= 0.55) {
      return {
        rawInput: extracted.raw,
        itemId: customId,
        displayName,
        storage,
        amount: extracted.amount,
        unit: extracted.unit,
        matchStatus: 'needs-review',
        suggestedItemId: best.ingredient.id,
        suggestedName: best.ingredient.name,
        confidence: Number(best.score.toFixed(2)),
      };
    }

    return {
      rawInput: extracted.raw,
      itemId: customId,
      displayName,
      storage,
      amount: extracted.amount,
      unit: extracted.unit,
      matchStatus: 'custom',
      suggestedItemId: null,
      suggestedName: null,
      confidence: null,
    };
  });
}
