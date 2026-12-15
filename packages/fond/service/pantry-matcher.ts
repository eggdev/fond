import type { PantryStorage } from '@repo/fond/contract/fond';
import * as Vocab from '@repo/fond/service/pantry-vocab';

export type ExtractedLine = {
  readonly raw: string;
  readonly cleaned: string;
  readonly amount: number;
  readonly unit: string;
  readonly explicitStorage: PantryStorage | null;
};

export type MatchableIngredient = {
  readonly id: string;
  readonly name: string;
  readonly aliases: ReadonlyArray<string>;
};

export type MatchableConcept = {
  readonly id: string;
  readonly name: string;
  readonly aliases: ReadonlyArray<string>;
  readonly default: string;
};

export type CandidateMatch<T extends MatchableIngredient> = {
  readonly ingredient: T;
  readonly score: number;
  readonly conflicted: boolean;
};

/** Splits free-text pantry input by newlines and commas outside parentheses. */
export function splitPantryInput(rawText: string): string[] {
  const parts: string[] = [];
  let current = '';
  let depth = 0;
  for (const ch of rawText) {
    if (ch === '(') {
      depth += 1;
      current += ch;
    } else if (ch === ')') {
      depth = Math.max(0, depth - 1);
      current += ch;
    } else if ((ch === '\n' || ch === '\r' || ch === ';' || ch === ',') && depth === 0) {
      const trimmed = current.trim();
      if (trimmed.length > 0) {
        parts.push(trimmed);
      }
      current = '';
    } else {
      current += ch;
    }
  }
  const tail = current.trim();
  if (tail.length > 0) {
    parts.push(tail);
  }
  return parts;
}

/** Normalizes text into lowercase alphanumeric tokens. */
export function normalizeText(value: string): string {
  return value
    .toLowerCase()
    .replaceAll('&', ' and ')
    .replaceAll(/[^a-z0-9\s]/gu, ' ')
    .replaceAll(/\s+/gu, ' ')
    .trim();
}

export function stemToken(token: string): string {
  if (token.length <= 3) {
    return token;
  }
  if (token.endsWith('ies') && token.length > 4) {
    return `${token.slice(0, -3)}y`;
  }
  if (token.endsWith('es') && token.length > 4 && /(?:sh|ch|x|z|s)es$/u.test(token)) {
    return token.slice(0, -2);
  }
  if (token.endsWith('ss')) {
    return token.slice(0, -1);
  }
  if (token.endsWith('s') && !token.endsWith('us') && !token.endsWith('is')) {
    return token.slice(0, -1);
  }
  return token;
}

export function tokenize(value: string): string[] {
  return normalizeText(value)
    .split(' ')
    .filter((token) => token.length > 0 && !Vocab.STOP_WORDS.has(token));
}

export function slugify(value: string): string {
  const slug = normalizeText(value).replaceAll(' ', '-').slice(0, 80);
  return slug.length > 0 ? slug : 'item';
}

export function formatDisplayName(value: string): string {
  const trimmed = value.trim().replaceAll(/\s+/gu, ' ');
  if (trimmed.length === 0) {
    return 'Custom item';
  }
  return `${trimmed[0]?.toUpperCase() ?? ''}${trimmed.slice(1)}`;
}

/** Extracts leading quantity, unit, and optional storage hint from one pantry line. */
export function extractLine(rawLine: string): ExtractedLine {
  const raw = rawLine.replace(/^\s*(?:[-*•]|\d+[.)])\s+/u, '').trim() || rawLine.trim();
  let working = raw;
  let explicitStorage: PantryStorage | null = null;

  const storagePrefix = working.match(
    /^(freezer|fridge|refrigerator|pantry|counter)\s*[:-]\s*(.+)$/iu,
  );
  if (storagePrefix?.[1] && storagePrefix[2]) {
    explicitStorage = Vocab.STORAGE_PREFIX_MAP[storagePrefix[1].toLowerCase()] ?? null;
    working = storagePrefix[2].trim();
  }

  let amount = 1;
  let unit = 'each';

  const qtyUnitMatch = working.match(/^(\d+(?:\.\d+)?)\s*([a-zA-Z]+)?\s+(.+)$/u);
  if (qtyUnitMatch?.[1] && qtyUnitMatch[3]) {
    const parsedNum = Number(qtyUnitMatch[1]);
    const maybeUnit = qtyUnitMatch[2]?.toLowerCase();
    const mappedUnit = maybeUnit ? Vocab.UNIT_ALIASES[maybeUnit] : undefined;
    if (Number.isFinite(parsedNum) && parsedNum > 0) {
      if (mappedUnit !== undefined) {
        amount = parsedNum;
        unit = mappedUnit;
        working = qtyUnitMatch[3].trim();
      } else if (maybeUnit === undefined) {
        amount = parsedNum;
        working = qtyUnitMatch[3].trim();
      }
    }
  }

  if (explicitStorage === null && /\bfrozen\b/iu.test(working)) {
    explicitStorage = 'freezer';
  }

  return { raw, cleaned: working.trim() || raw, amount, unit, explicitStorage };
}

export function inferDefaultStorage(text: string, explicit: PantryStorage | null): PantryStorage {
  if (explicit !== null) {
    return explicit;
  }
  const tokens = tokenize(text);
  if (tokens.includes('frozen')) {
    return 'freezer';
  }
  if (tokens.some((token) => Vocab.COUNTER_HINTS.has(token))) {
    return 'counter';
  }
  if (tokens.some((token) => Vocab.FRIDGE_HINTS.has(token))) {
    return 'fridge';
  }
  return 'pantry';
}

function editDistance(a: string, b: string): number {
  if (a === b) {
    return 0;
  }
  if (a.length === 0) {
    return b.length;
  }
  if (b.length === 0) {
    return a.length;
  }
  const prev = globalThis.Array.from({ length: b.length + 1 }, (_, i) => i);
  const curr = new globalThis.Array<number>(b.length + 1).fill(0);
  for (let i = 1; i <= a.length; i += 1) {
    curr[0] = i;
    for (let j = 1; j <= b.length; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min((prev[j] ?? 0) + 1, (curr[j - 1] ?? 0) + 1, (prev[j - 1] ?? 0) + cost);
    }
    for (let j = 0; j <= b.length; j += 1) {
      prev[j] = curr[j] ?? 0;
    }
  }
  return prev[b.length] ?? Math.max(a.length, b.length);
}

function tokensMatch(a: string, b: string): boolean {
  const sa = stemToken(a);
  const sb = stemToken(b);
  return sa === sb || (sa.length >= 5 && sb.length >= 5 && editDistance(sa, sb) <= 1);
}

function hasConflictingModifier(
  queryTokens: ReadonlyArray<string>,
  candidateTokens: ReadonlyArray<string>,
): boolean {
  const candidateSet = new Set(candidateTokens.map(stemToken));
  return queryTokens.some(
    (token) => Vocab.CONFLICTING_MODIFIERS.has(token) && !candidateSet.has(stemToken(token)),
  );
}

function compoundSubstringMatch(
  queryTokens: ReadonlyArray<string>,
  candidateTokens: ReadonlyArray<string>,
): boolean {
  return queryTokens.some(
    (q) =>
      q.length >= 5 &&
      candidateTokens.some((c) => c.length >= 4 && q !== c && (q.endsWith(c) || q.startsWith(c))),
  );
}

function scorePhrase(
  queryNorm: string,
  queryTokens: ReadonlyArray<string>,
  phrase: string,
  allCandidateTokens: ReadonlyArray<string>,
): { readonly score: number; readonly conflicted: boolean } {
  const phraseNorm = normalizeText(phrase);
  if (phraseNorm.length === 0) {
    return { score: 0, conflicted: false };
  }
  if (queryNorm === phraseNorm) {
    return { score: 1, conflicted: false };
  }
  const phraseTokens = tokenize(phrase);
  if (queryTokens.length === 0 || phraseTokens.length === 0) {
    return { score: 0, conflicted: false };
  }
  const conflicted = hasConflictingModifier(queryTokens, allCandidateTokens);
  const matchedQuery = queryTokens.filter((qt) =>
    phraseTokens.some((pt) => tokensMatch(qt, pt)),
  ).length;
  const matchedPhrase = phraseTokens.filter((pt) =>
    queryTokens.some((qt) => tokensMatch(qt, pt)),
  ).length;

  if (matchedQuery === 0 || matchedPhrase === 0) {
    return compoundSubstringMatch(queryTokens, phraseTokens)
      ? { score: 0.62, conflicted: true }
      : { score: 0, conflicted: false };
  }
  const precision = matchedQuery / queryTokens.length;
  const recall = matchedPhrase / phraseTokens.length;
  const f1 = (2 * precision * recall) / (precision + recall);
  if (conflicted) {
    return { score: Math.min(0.72, Math.max(0.6, f1 * 0.85)), conflicted: true };
  }
  if (matchedPhrase === phraseTokens.length && matchedQuery === queryTokens.length) {
    return { score: 0.96, conflicted: false };
  }
  return { score: Number(f1.toFixed(3)), conflicted: false };
}

/** Finds the closest catalog ingredient match for a cleaned pantry phrase. */
export function findBestCandidate<T extends MatchableIngredient>(
  cleaned: string,
  ingredients: ReadonlyArray<T>,
  concepts: ReadonlyArray<MatchableConcept>,
): CandidateMatch<T> | null {
  const queryNorm = normalizeText(cleaned);
  const queryTokens = tokenize(cleaned);
  if (queryNorm.length === 0) {
    return null;
  }
  const byId = new Map(ingredients.map((item) => [item.id, item]));
  let best: CandidateMatch<T> | null = null;

  for (const ingredient of ingredients) {
    const phrases = [ingredient.id.replaceAll('-', ' '), ingredient.name, ...ingredient.aliases];
    const allTokens = phrases.flatMap((phrase) => tokenize(phrase));
    for (const phrase of phrases) {
      const scored = scorePhrase(queryNorm, queryTokens, phrase, allTokens);
      if (best === null || scored.score > best.score) {
        best = { ingredient, score: scored.score, conflicted: scored.conflicted };
      }
    }
  }
  if (best !== null && best.score === 1) {
    return best;
  }
  for (const concept of concepts) {
    const fallback = byId.get(concept.default);
    if (!fallback) {
      continue;
    }
    const phrases = [concept.id.replaceAll('-', ' '), concept.name, ...concept.aliases];
    const allTokens = phrases.flatMap((phrase) => tokenize(phrase));
    for (const phrase of phrases) {
      const scored = scorePhrase(queryNorm, queryTokens, phrase, allTokens);
      if (best === null || scored.score > best.score) {
        best = { ingredient: fallback, score: scored.score, conflicted: scored.conflicted };
      }
    }
  }
  return best;
}
