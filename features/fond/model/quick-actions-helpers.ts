import * as PantryState from '@features/fond/model/pantry-state';
import type * as Types from '@features/fond/model/quick-actions-types';
import * as TodayClock from '@features/fond/model/today-clock-query';
import type { HouseholdProfile, ShoppingListItem } from '@repo/fond/contract/fond';
import { Array } from 'effect';
import { AsyncResult } from 'effect/reactivity';

export const EMPTY_PHOTO = {
  photoBase64: null,
  photoMimeType: null,
  photoPreviewUri: null,
  photoLabel: null,
} as const;

export const OPENED_MENU_PATCH = {
  ...EMPTY_PHOTO,
  sheetMode: 'menu' as const,
  mealError: null,
  receiptError: null,
  chatError: null,
};

export function openedSheetPatch(
  model: Types.QuickActionsModelType,
  mode: Types.QuickActionSheetModeType,
) {
  return {
    ...(mode === model.sheetMode ? {} : EMPTY_PHOTO),
    sheetMode: mode,
    mealError: null,
    mealSuccess: null,
    receiptError: null,
    receiptSuccess: null,
    chatError: null,
  };
}

export function selectedPhotoPatch(
  payload: typeof Types.QuickActionsMessage.cases.SelectedPhoto.Type,
) {
  return {
    photoBase64: payload.base64,
    photoMimeType: payload.mimeType,
    photoPreviewUri: payload.previewUri,
    photoLabel: payload.label,
    mealError: null,
    receiptError: null,
    chatError: null,
  };
}

export const RESET_MEAL_DRAFT_PATCH = {
  ...EMPTY_PHOTO,
  parsedMeal: null,
  mealNote: '',
  mealError: null,
  mealSuccess: null,
};

const EMPTY_RECEIPT_ITEMS: ReadonlyArray<Types.ParsedReceiptItem> = [];
const EMPTY_CHAT_MESSAGES: ReadonlyArray<Types.AgentChatEntry> = [];

export const RESET_RECEIPT_DRAFT_PATCH = {
  ...EMPTY_PHOTO,
  parsedReceiptItems: EMPTY_RECEIPT_ITEMS,
  receiptStore: null,
  receiptNote: '',
  receiptError: null,
  receiptSuccess: null,
};

export const CLEARED_CHAT_PATCH = {
  ...EMPTY_PHOTO,
  chatMessages: EMPTY_CHAT_MESSAGES,
  chatDraft: '',
  chatError: null,
};

export type QuickActionsQuerySnapshot = {
  readonly profiles: AsyncResult.AsyncResult<ReadonlyArray<HouseholdProfile>, unknown>;
  readonly shoppingList?: AsyncResult.AsyncResult<ReadonlyArray<ShoppingListItem>, unknown>;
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
  const shoppingItems =
    queries.shoppingList !== undefined && AsyncResult.isSuccess(queries.shoppingList)
      ? queries.shoppingList.value
      : [];
  const openShoppingCount = shoppingItems.filter((item) => !item.checked).length;
  const todayDate = AsyncResult.isSuccess(queries.clock)
    ? queries.clock.value.todayDate
    : TodayClock.fallbackLocalClock().todayDate;
  const preferred = model.selectedProfileId || propProfileId || '';
  const activeProfileId = PantryState.resolveActiveProfileId(
    preferred,
    profiles,
    model.signedInHint,
  );
  const activeProfile =
    profiles.find((profile) => profile.id === activeProfileId) ?? profiles[0] ?? null;
  const selectedReceiptCount = model.parsedReceiptItems.filter((item) => item.selected).length;
  return {
    profiles,
    activeProfile,
    activeProfileId,
    todayDate,
    selectedReceiptCount,
    shoppingItems,
    openShoppingCount,
  };
}

export function parseNonNegativeInt(raw: string): number {
  const trimmed = raw.trim();
  if (!trimmed) {
    return 0;
  }
  const value = Number(trimmed);
  return Number.isFinite(value) && value >= 0 ? Math.round(value) : 0;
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
  if (savedMealId !== null) {
    return {
      ...EMPTY_PHOTO,
      mealParsing: false,
      parsedMeal: null,
      mealNote: '',
      mealSlot: meal.mealSlot,
      mealRuntime: runtime,
      mealError: null,
      mealSuccess: `Logged "${meal.title}" (${meal.kcal} kcal · ${meal.proteinG}g protein).`,
    };
  }
  return {
    mealParsing: false,
    parsedMeal: meal,
    mealSlot: meal.mealSlot,
    mealRuntime: runtime,
    mealError: null,
    mealSuccess: null,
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

export function agentChatReplyPatch(
  model: Types.QuickActionsModelType,
  reply: string,
  executedActions: ReadonlyArray<Types.ExecutedAction>,
  runtime: string | null,
) {
  const assistantEntry: Types.AgentChatEntry = {
    id: `msg-${model.nextChatSeq}`,
    role: 'assistant',
    content: reply,
    hasPhoto: false,
    actions: executedActions,
    runtime,
  };
  return {
    chatSending: false,
    chatError: null,
    chatMessages: [...model.chatMessages, assistantEntry],
    nextChatSeq: model.nextChatSeq + 1,
  };
}

export function buildParseMealInput(
  spaceId: string,
  profileId: string,
  date: string,
  model: Types.QuickActionsModelType,
  note: string,
) {
  return {
    spaceId,
    profileId,
    date,
    mealSlot: model.mealSlot,
    note,
    imageBase64: model.photoBase64,
    mimeType: model.photoMimeType,
    autoSave: model.mealAutoSave,
  };
}

export function buildParseReceiptInput(
  spaceId: string,
  addedBy: string,
  model: Types.QuickActionsModelType,
  note: string,
) {
  return {
    spaceId,
    addedBy,
    note,
    imageBase64: model.photoBase64,
    mimeType: model.photoMimeType,
    autoSave: false,
  };
}
