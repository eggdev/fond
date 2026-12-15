import * as PantryState from '@features/fond/model/pantry-state';
import type * as Types from '@features/fond/model/quick-actions-types';
import type { HouseholdProfile } from '@repo/fond/contract/fond';
import { Array } from 'effect';
import { AsyncResult } from 'effect/reactivity';

const FALLBACK_TODAY = '2026-12-15';

export const EMPTY_PHOTO = {
  photoBase64: null,
  photoMimeType: null,
  photoPreviewUri: null,
  photoLabel: null,
} as const;

export type QuickActionsQuerySnapshot = {
  readonly profiles: AsyncResult.AsyncResult<ReadonlyArray<HouseholdProfile>, unknown>;
  readonly clock: AsyncResult.AsyncResult<
    { readonly todayDate: string; readonly weekOf: string },
    unknown
  >;
};

export function deriveQuickActionsContext(
  model: Types.QuickActionsModelType,
  queries: QuickActionsQuerySnapshot,
  propProfileId?: string,
) {
  const profiles = AsyncResult.isSuccess(queries.profiles) ? queries.profiles.value : [];
  const todayDate = AsyncResult.isSuccess(queries.clock)
    ? queries.clock.value.todayDate
    : FALLBACK_TODAY;
  const preferred = model.selectedProfileId || propProfileId || '';
  const activeProfileId = PantryState.resolveActiveProfileId(preferred, profiles);
  const activeProfile =
    profiles.find((profile) => profile.id === activeProfileId) ?? profiles[0] ?? null;
  const selectedReceiptCount = model.parsedReceiptItems.filter((item) => item.selected).length;
  return { profiles, activeProfile, activeProfileId, todayDate, selectedReceiptCount };
}

export function parseNonNegativeInt(raw: string): number {
  const digits = raw.replaceAll(/[^0-9]/gu, '');
  if (!digits) {
    return 0;
  }
  const value = Math.trunc(Number(digits));
  return Number.isFinite(value) && value >= 0 ? value : 0;
}

export function hasPhotoAttachment(model: Types.QuickActionsModelType): boolean {
  return model.photoBase64 !== null && model.photoBase64.trim().length > 0;
}

export function formatPantryAddedSummary(savedCount: number): string {
  return `Added ${savedCount} ${savedCount === 1 ? 'item' : 'items'} to pantry.`;
}

export function mealParseSuccessPatch(
  meal: Types.ParsedMealDraft,
  savedMealId: string | null,
  runtime: string | null,
) {
  return {
    mealParsing: false,
    parsedMeal: meal,
    mealSlot: meal.mealSlot,
    mealRuntime: runtime,
    mealError: null,
    mealSuccess:
      savedMealId === null
        ? null
        : `Logged "${meal.title}" (${meal.kcal} kcal · ${meal.proteinG}g protein).`,
  };
}

export function mealSaveSuccessPatch(title: string) {
  return {
    ...EMPTY_PHOTO,
    mealSaving: false,
    parsedMeal: null,
    mealNote: '',
    mealError: null,
    mealSuccess: `Logged "${title}" to Today.`,
  };
}

export function receiptParseSuccessPatch(
  store: string | null,
  items: ReadonlyArray<Types.ParsedReceiptItem>,
  savedCount: number,
  runtime: string | null,
) {
  return {
    receiptParsing: false,
    receiptStore: store,
    parsedReceiptItems: items,
    receiptRuntime: runtime,
    receiptError: Array.isReadonlyArrayEmpty(items)
      ? 'No grocery items detected. Try a clearer photo or add a note.'
      : null,
    receiptSuccess: savedCount > 0 ? formatPantryAddedSummary(savedCount) : null,
  };
}

export function receiptSaveSuccessPatch(savedCount: number) {
  return {
    ...EMPTY_PHOTO,
    receiptSaving: false,
    parsedReceiptItems: [],
    receiptStore: null,
    receiptNote: '',
    receiptError: null,
    receiptSuccess: formatPantryAddedSummary(savedCount),
  };
}

export function buildSaveMealInput(
  spaceId: string,
  profileId: string,
  date: string,
  meal: Types.ParsedMealDraft,
  title: string,
  hasPhoto: boolean,
) {
  return {
    spaceId,
    profileId,
    date,
    mealSlot: meal.mealSlot,
    title,
    notes: meal.notes,
    kcal: meal.kcal,
    proteinG: meal.proteinG,
    carbsG: meal.carbsG,
    fatG: meal.fatG,
    source: hasPhoto ? ('photo' as const) : ('manual' as const),
  };
}

export function buildChatTurn(model: Types.QuickActionsModelType, rawText: string) {
  const trimmed = rawText.trim();
  const hasPhoto = hasPhotoAttachment(model);
  const userEntry: Types.AgentChatEntry = {
    id: `msg-${model.nextChatSeq}`,
    role: 'user',
    content: trimmed || 'Attached a photo',
    hasPhoto,
    actions: [],
    runtime: null,
  };
  const nextMessages = [...model.chatMessages, userEntry];
  return {
    hasContent: Boolean(trimmed || hasPhoto),
    nextMessages,
    patch: {
      ...EMPTY_PHOTO,
      chatDraft: '',
      chatSending: true,
      chatError: null,
      chatMessages: nextMessages,
      nextChatSeq: model.nextChatSeq + 1,
    },
    apiMessages: nextMessages.map((entry) => ({ role: entry.role, content: entry.content })),
  };
}
