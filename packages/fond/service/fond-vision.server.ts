import type { MealSlot, PantryMatchStatus, PantryStorage } from '@repo/fond/contract/fond';
import * as Catalog from '@repo/fond/service/catalog';
import * as Prompts from '@repo/fond/service/fond-vision-prompts.server';
import type {
  FondAgentContext,
  FondAgentMessage,
} from '@repo/fond/service/fond-vision-prompts.server';
import * as Sanitize from '@repo/fond/service/fond-vision-sanitize.server';
import type { AgentAction } from '@repo/fond/service/fond-vision-sanitize.server';
import * as NeonAgent from '@repo/fond/service/neon-agent.server';
import type { NeonAgentError, NeonRuntime } from '@repo/fond/service/neon-agent.server';
import { Effect } from 'effect';

function validateMimeType(
  mimeType: string | undefined,
): Effect.Effect<string | undefined, NeonAgentError> {
  if (mimeType === undefined) {
    return Effect.sync(() => mimeType);
  }
  if (!Sanitize.isAllowedImageMimeType(mimeType)) {
    return Effect.fail(
      new NeonAgent.NeonAgentError({ reason: `Unsupported mimeType: ${mimeType}` }),
    );
  }
  return Effect.succeed(mimeType);
}

export type ParsedMealEstimate = {
  readonly title: string;
  readonly mealSlot: MealSlot;
  readonly kcal: number;
  readonly proteinG: number;
  readonly carbsG: number;
  readonly fatG: number;
  readonly confidence: number;
  readonly items: ReadonlyArray<string>;
  readonly notes: string;
};

export type ParsedReceiptItem = {
  readonly rawLine: string;
  readonly itemId: string;
  readonly displayName: string;
  readonly matchStatus: PantryMatchStatus;
  readonly suggestedItemId: string | null;
  readonly suggestedName: string | null;
  readonly confidence: number | null;
  readonly storage: PantryStorage;
  readonly amount: number;
  readonly unit: string;
};

export type FondAgentTurnResult = {
  readonly reply: string;
  readonly actions: ReadonlyArray<AgentAction>;
  readonly runtime: NeonRuntime;
  readonly model: string;
};

function findBalancedJsonObject(text: string): string | null {
  const start = text.indexOf('{');
  if (start === -1) {
    return null;
  }
  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let i = start; i < text.length; i += 1) {
    const ch = text[i];
    if (inString) {
      if (escaped) {
        escaped = false;
      } else if (ch === '\\') {
        escaped = true;
      } else if (ch === '"') {
        inString = false;
      }
      continue;
    }
    if (ch === '"') {
      inString = true;
    } else if (ch === '{') {
      depth += 1;
    } else if (ch === '}') {
      depth -= 1;
      if (depth === 0) {
        return text.slice(start, i + 1);
      }
    }
  }
  return null;
}

/** Strips markdown code fences and safely parses the outermost JSON object from model output. */
export function extractJsonObject(
  rawText: string,
): Readonly<globalThis.Record<string, unknown>> | null {
  const trimmed = rawText.trim();
  if (trimmed.length === 0) {
    return null;
  }
  const fenceMatch = /```(?:json)?\s*([\s\S]*?)```/iu.exec(trimmed);
  const candidate = fenceMatch?.[1]?.trim() ?? trimmed;
  const slice = findBalancedJsonObject(candidate);
  if (!slice) {
    return null;
  }
  try {
    const parsed: unknown = JSON.parse(slice);
    return Sanitize.isRecord(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

/** Prompts Gemini 4 Neon to estimate calories and macros from a meal photo and/or description. */
export function parseMealWithNeon(input: {
  readonly imageBase64?: string | undefined;
  readonly mimeType?: string | undefined;
  readonly note?: string | undefined;
  readonly mealSlot?: MealSlot | undefined;
  readonly profileSummary?: string | undefined;
}): Effect.Effect<
  { readonly meal: ParsedMealEstimate; readonly runtime: NeonRuntime; readonly model: string },
  NeonAgentError
> {
  return validateMimeType(input.mimeType).pipe(
    Effect.flatMap((mimeType) =>
      NeonAgent.runNeonPrompt({
        prompt: Prompts.buildMealPhotoPrompt(input),
        imageBase64: input.imageBase64,
        mimeType,
      }),
    ),
    Effect.flatMap((result) => {
      const obj = extractJsonObject(result.text);
      if (obj === null) {
        return Effect.fail(
          new NeonAgent.NeonAgentError({
            reason: 'Neon meal estimate response did not contain a valid JSON object.',
          }),
        );
      }
      const fallbackSlot = input.mealSlot ?? 'lunch';
      const fallbackTitle = input.note?.trim().slice(0, 80) || 'Logged meal';

      const rawTitle = typeof obj['title'] === 'string' ? obj['title'].trim() : '';
      const rawNotes = typeof obj['notes'] === 'string' ? obj['notes'].trim() : '';
      const rawItems = globalThis.Array.isArray(obj['items'])
        ? obj['items']
            .filter((item): item is string => typeof item === 'string')
            .map((item) => item.trim().slice(0, Sanitize.MAX_ITEM_LINE_LENGTH))
            .filter((item) => item.length > 0)
            .slice(0, Sanitize.MAX_ITEMS_PER_ACTION)
        : [];

      const meal: ParsedMealEstimate = {
        title: (rawTitle.length > 0 ? rawTitle : fallbackTitle).slice(0, 160),
        mealSlot: Sanitize.parseMealSlot(obj['mealSlot'], fallbackSlot),
        kcal: Sanitize.clampNonNegativeInt(obj['kcal'], 10_000),
        proteinG: Sanitize.clampNonNegativeInt(obj['proteinG'], 500),
        carbsG: Sanitize.clampNonNegativeInt(obj['carbsG'], 1000),
        fatG: Sanitize.clampNonNegativeInt(obj['fatG'], 500),
        confidence: Sanitize.clampConfidence(obj['confidence'], 0.75),
        items: rawItems,
        notes: rawNotes.slice(0, 600),
      };

      return Effect.succeed({ meal, runtime: result.runtime, model: result.model });
    }),
  );
}

function matchReceiptEntry(
  entry: unknown,
  ingredients: ReadonlyArray<Catalog.FondIngredient>,
  concepts: ReadonlyArray<Catalog.FondConcept>,
): ParsedReceiptItem | null {
  if (!Sanitize.isRecord(entry)) {
    return null;
  }
  const rawLine = typeof entry['rawLine'] === 'string' ? entry['rawLine'].trim() : '';
  const nameHint = typeof entry['displayName'] === 'string' ? entry['displayName'].trim() : '';
  const matchInput = nameHint.length > 0 ? nameHint : rawLine;
  if (matchInput.length === 0) {
    return null;
  }
  const matched = Catalog.parsePantryLines(matchInput, ingredients, concepts)[0];
  if (!matched) {
    return null;
  }
  const rawAmount = entry['amount'];
  const explicitAmount =
    typeof rawAmount === 'number' && Number.isFinite(rawAmount) && rawAmount > 0 ? rawAmount : null;
  const rawUnit = typeof entry['unit'] === 'string' ? entry['unit'].trim().slice(0, 32) : '';
  const neonStorage = Sanitize.parseStorage(entry['storage']);
  const storage =
    matched.matchStatus === 'verified' && neonStorage !== 'freezer'
      ? matched.storage
      : (neonStorage ?? matched.storage);

  return {
    rawLine: (rawLine.length > 0 ? rawLine : matchInput).slice(0, 200),
    itemId: matched.itemId,
    displayName: matched.displayName,
    matchStatus: matched.matchStatus,
    suggestedItemId: matched.suggestedItemId,
    suggestedName: matched.suggestedName,
    confidence: matched.confidence,
    storage,
    amount: explicitAmount ?? matched.amount,
    unit: rawUnit.length > 0 ? rawUnit : matched.unit,
  };
}

/** Prompts Gemini 4 Neon to extract grocery items from a receipt/haul photo and matches via Fond's catalog matcher. */
export function parseReceiptWithNeon(input: {
  readonly imageBase64?: string | undefined;
  readonly mimeType?: string | undefined;
  readonly note?: string | undefined;
  readonly ingredients: ReadonlyArray<Catalog.FondIngredient>;
  readonly concepts: ReadonlyArray<Catalog.FondConcept>;
}): Effect.Effect<
  {
    readonly store: string | null;
    readonly items: ReadonlyArray<ParsedReceiptItem>;
    readonly runtime: NeonRuntime;
    readonly model: string;
  },
  NeonAgentError
> {
  return validateMimeType(input.mimeType).pipe(
    Effect.flatMap((mimeType) =>
      NeonAgent.runNeonPrompt({
        prompt: Prompts.buildReceiptPhotoPrompt(input.note),
        imageBase64: input.imageBase64,
        mimeType,
      }),
    ),
    Effect.flatMap((result) => {
      const obj = extractJsonObject(result.text);
      if (obj === null) {
        return Effect.fail(
          new NeonAgent.NeonAgentError({
            reason: 'Neon receipt response did not contain a valid JSON object.',
          }),
        );
      }
      const rawStore = typeof obj['store'] === 'string' ? obj['store'].trim() : '';
      const store = rawStore.length > 0 ? rawStore.slice(0, 120) : null;
      const rawList = globalThis.Array.isArray(obj['items']) ? obj['items'] : [];

      const items: ParsedReceiptItem[] = [];
      for (const entry of rawList) {
        const matched = matchReceiptEntry(entry, input.ingredients, input.concepts);
        if (matched !== null) {
          items.push(matched);
        }
      }

      return Effect.succeed({ store, items, runtime: result.runtime, model: result.model });
    }),
  );
}

/** Runs one household coach turn on Gemini 4 Neon with structured action extraction and plain-text fallback. */
export function runFondAgentTurn(input: {
  readonly messages: ReadonlyArray<FondAgentMessage>;
  readonly imageBase64?: string | undefined;
  readonly mimeType?: string | undefined;
  readonly context: FondAgentContext;
}): Effect.Effect<FondAgentTurnResult, NeonAgentError> {
  return validateMimeType(input.mimeType).pipe(
    Effect.flatMap((mimeType) =>
      NeonAgent.runNeonPrompt({
        prompt: Prompts.buildAgentChatPrompt(input.messages, input.context),
        imageBase64: input.imageBase64,
        mimeType,
      }),
    ),
    Effect.map((result) => {
      const obj = extractJsonObject(result.text);
      const replyText = obj && typeof obj['reply'] === 'string' ? obj['reply'].trim() : '';
      if (!obj || replyText.length === 0) {
        return {
          reply: result.text.trim(),
          actions: [],
          runtime: result.runtime,
          model: result.model,
        };
      }
      const rawActions = globalThis.Array.isArray(obj['actions']) ? obj['actions'] : [];
      return {
        reply: replyText,
        actions: Sanitize.sanitizeAgentActions(rawActions),
        runtime: result.runtime,
        model: result.model,
      };
    }),
  );
}
