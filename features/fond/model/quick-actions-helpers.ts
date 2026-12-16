import * as PantryState from '@features/fond/model/pantry-state';
import * as Types from '@features/fond/model/quick-actions-types';
import * as TodayClock from '@features/fond/model/today-clock-query';
import type { HouseholdProfile, MealLog, ShoppingListItem } from '@repo/fond/contract/fond';
import * as Bridge from '@repo/fond/ui/health-bridge';
import { Array, Option, Schema } from 'effect';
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
    ...(mode === 'track-meal' && model.sheetMode !== 'track-meal'
      ? { mealSlot: TodayClock.currentDefaultMealSlot() }
      : {}),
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

const CLEARED_CHAT_PATCH = {
  ...EMPTY_PHOTO,
  chatMessages: EMPTY_CHAT_MESSAGES,
  chatDraft: '',
  chatError: null,
};

const MAX_SAVED_CHAT_ENTRIES = 20;
const SavedChatHistorySchema = Schema.Array(Types.AgentChatEntrySchema);

export function loadInitialChatModel(): Types.QuickActionsModelType {
  const raw = Bridge.readSavedChatJson();
  if (!raw) {
    return Types.initialQuickActionsModel;
  }
  try {
    const parsed: unknown = JSON.parse(raw);
    const decoded = Schema.decodeUnknownOption(SavedChatHistorySchema)(parsed);
    if (Option.isNone(decoded)) {
      return Types.initialQuickActionsModel;
    }
    const trimmed = decoded.value.slice(-MAX_SAVED_CHAT_ENTRIES);
    return {
      ...Types.initialQuickActionsModel,
      chatMessages: trimmed,
      nextChatSeq: trimmed.length + 1,
    };
  } catch {
    return Types.initialQuickActionsModel;
  }
}

export function clearedChatPatch() {
  Bridge.saveChatJson('[]');
  return CLEARED_CHAT_PATCH;
}

export type QuickActionsQuerySnapshot = {
  readonly profiles: AsyncResult.AsyncResult<ReadonlyArray<HouseholdProfile>, unknown>;
  readonly shoppingList?: AsyncResult.AsyncResult<ReadonlyArray<ShoppingListItem>, unknown>;
  readonly mealLogs?: AsyncResult.AsyncResult<ReadonlyArray<MealLog>, unknown>;
  readonly clock: AsyncResult.AsyncResult<
    { readonly todayDate: string; readonly weekOf: string },
    unknown
  >;
};

export type RecentMealPreset = {
  readonly title: string;
  readonly mealSlot: Types.MealSlotType;
  readonly kcal: number;
  readonly proteinG: number;
  readonly carbsG: number;
  readonly fatG: number;
};

export function deriveRecentMeals(
  mealLogs: ReadonlyArray<MealLog>,
  activeProfileId: string,
): ReadonlyArray<RecentMealPreset> {
  const seen = new Set<string>();
  const preferred = [
    ...mealLogs.filter((meal) => meal.profileId === activeProfileId),
    ...mealLogs.filter((meal) => meal.profileId !== activeProfileId),
  ];
  const recent: RecentMealPreset[] = [];
  for (const meal of preferred) {
    const key = meal.title.trim().toLowerCase();
    if (!key || seen.has(key)) {
      continue;
    }
    seen.add(key);
    recent.push({
      title: meal.title,
      mealSlot: meal.mealSlot,
      kcal: meal.kcal,
      proteinG: meal.proteinG,
      carbsG: meal.carbsG,
      fatG: meal.fatG,
    });
    if (recent.length >= 4) {
      break;
    }
  }
  return recent;
}

const STORAGE_CYCLE: ReadonlyArray<typeof Types.PantryStorageSchema.Type> = [
  'fridge',
  'freezer',
  'pantry',
  'counter',
];

export function nextReceiptStorage(
  current: typeof Types.PantryStorageSchema.Type,
): typeof Types.PantryStorageSchema.Type {
  const idx = STORAGE_CYCLE.indexOf(current);
  return STORAGE_CYCLE[(idx + 1) % STORAGE_CYCLE.length] ?? 'pantry';
}

export function formatReceiptMatchBadge(status: Types.ParsedReceiptItem['matchStatus']): {
  readonly label: string;
  readonly variant: 'success-light' | 'warning-light' | 'outline';
} {
  if (status === 'verified') {
    return { label: 'Catalog match', variant: 'success-light' };
  }
  if (status === 'needs-review') {
    return { label: 'Check match', variant: 'warning-light' };
  }
  return { label: 'Custom item', variant: 'outline' };
}

export function findMatchingOpenShoppingIds(
  selectedItems: ReadonlyArray<Types.ParsedReceiptItem>,
  shoppingItems: ReadonlyArray<ShoppingListItem>,
): ReadonlyArray<string> {
  const openItems = shoppingItems.filter((item) => !item.checked);
  const matchedIds: string[] = [];
  for (const open of openItems) {
    const target = open.name.trim().toLowerCase();
    if (target.length < 3) {
      continue;
    }
    const hits = selectedItems.some((item) => {
      const candidate = item.displayName.trim().toLowerCase();
      return candidate.length >= 3 && (candidate.includes(target) || target.includes(candidate));
    });
    if (hits) {
      matchedIds.push(open.id);
    }
  }
  return matchedIds;
}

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
  const mealLogs =
    queries.mealLogs !== undefined && AsyncResult.isSuccess(queries.mealLogs)
      ? queries.mealLogs.value
      : [];
  const recentMeals = deriveRecentMeals(mealLogs, activeProfileId);
  return {
    profiles,
    activeProfile,
    activeProfileId,
    todayDate,
    selectedReceiptCount,
    shoppingItems,
    openShoppingCount,
    recentMeals,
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

export function formatPantryAddedSummary(savedCount: number, reconciledCount = 0): string {
  const base = `Added ${savedCount} ${savedCount === 1 ? 'item' : 'items'} to pantry.`;
  if (reconciledCount <= 0) {
    return base;
  }
  const checkedNote =
    reconciledCount === 1
      ? 'Checked off 1 matching shopping item.'
      : `Checked off ${reconciledCount} matching shopping items.`;
  return `${base} ${checkedNote}`;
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

export function receiptSaveSuccessPatch(savedCount: number, reconciledCount = 0) {
  return {
    ...EMPTY_PHOTO,
    receiptSaving: false,
    parsedReceiptItems: [],
    receiptStore: null,
    receiptNote: '',
    receiptError: null,
    receiptSuccess: formatPantryAddedSummary(savedCount, reconciledCount),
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
  const nextMessages = [...model.chatMessages, assistantEntry].slice(-MAX_SAVED_CHAT_ENTRIES);
  Bridge.saveChatJson(JSON.stringify(nextMessages));
  return {
    chatSending: false,
    chatError: null,
    chatMessages: nextMessages,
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
