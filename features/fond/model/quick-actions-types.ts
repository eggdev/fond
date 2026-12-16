import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';

export const QuickActionSheetMode = Schema.Literals([
  'closed',
  'menu',
  'track-meal',
  'add-groceries',
  'agent-chat',
]);
export type QuickActionSheetModeType = typeof QuickActionSheetMode.Type;

export const MealSlotSchema = Schema.Literals(['breakfast', 'lunch', 'dinner', 'snack']);
export type MealSlotType = typeof MealSlotSchema.Type;

export const MealMacroFieldSchema = Schema.Literals(['kcal', 'proteinG', 'carbsG', 'fatG']);
export type MealMacroFieldType = typeof MealMacroFieldSchema.Type;

export const PantryStorageSchema = Schema.Literals(['freezer', 'fridge', 'pantry', 'counter']);
export const PantryMatchStatusSchema = Schema.Literals(['verified', 'needs-review', 'custom']);
export const MealLogSourceSchema = Schema.Literals(['photo', 'agent', 'manual', 'recipe']);

export const ParsedMealDraftSchema = Schema.Struct({
  title: Schema.String,
  mealSlot: MealSlotSchema,
  kcal: Schema.Number,
  proteinG: Schema.Number,
  carbsG: Schema.Number,
  fatG: Schema.Number,
  confidence: Schema.Number,
  items: Schema.Array(Schema.String),
  notes: Schema.String,
});
export type ParsedMealDraft = typeof ParsedMealDraftSchema.Type;

export const ParsedReceiptItemSchema = Schema.Struct({
  rawInput: Schema.String,
  itemId: Schema.String,
  displayName: Schema.String,
  storage: PantryStorageSchema,
  amount: Schema.Number,
  unit: Schema.String,
  matchStatus: PantryMatchStatusSchema,
  suggestedItemId: Schema.NullOr(Schema.String),
  suggestedName: Schema.NullOr(Schema.String),
  confidence: Schema.NullOr(Schema.Number),
  selected: Schema.Boolean,
});
export type ParsedReceiptItem = typeof ParsedReceiptItemSchema.Type;

export const ExecutedActionSchema = Schema.Struct({
  kind: Schema.String,
  summary: Schema.String,
});
export type ExecutedAction = typeof ExecutedActionSchema.Type;

export const AgentChatEntrySchema = Schema.Struct({
  id: Schema.String,
  role: Schema.Literals(['user', 'assistant']),
  content: Schema.String,
  hasPhoto: Schema.Boolean,
  actions: Schema.Array(ExecutedActionSchema),
  runtime: Schema.NullOr(Schema.String),
});
export type AgentChatEntry = typeof AgentChatEntrySchema.Type;

export const QuickActionsMessage = UiSchema.TaggedEnum({
  OpenedMenu: {},
  OpenedSheet: { mode: QuickActionSheetMode },
  ClosedSheet: {},
  TappedAccount: {},
  SignedInHintLoaded: { signedInHint: Schema.NullOr(Schema.String) },
  TappedOpenShoppingList: {},
  TappedOpenPantry: {},
  TappedOpenToday: {},
  SelectedProfile: { profileId: Schema.String },

  SelectedPhoto: {
    base64: Schema.String,
    mimeType: Schema.String,
    previewUri: Schema.NullOr(Schema.String),
    label: Schema.NullOr(Schema.String),
  },
  ClearedPhoto: {},

  SelectedMealSlot: { mealSlot: MealSlotSchema },
  UpdatedMealNote: { value: Schema.String },
  ToggledMealAutoSave: { enabled: Schema.Boolean },
  SubmittedMealParse: {},
  MealParseFinished: {
    ok: Schema.Boolean,
    meal: Schema.NullOr(ParsedMealDraftSchema),
    savedMealId: Schema.NullOr(Schema.String),
    runtime: Schema.NullOr(Schema.String),
    error: Schema.NullOr(Schema.String),
  },
  EditedParsedMealTitle: { value: Schema.String },
  EditedParsedMealMacro: { field: MealMacroFieldSchema, value: Schema.String },
  StartedManualMeal: {},
  LoggedRecentMeal: {
    title: Schema.String,
    mealSlot: MealSlotSchema,
    kcal: Schema.Number,
    proteinG: Schema.Number,
    carbsG: Schema.Number,
    fatG: Schema.Number,
  },
  SubmittedSaveMeal: {},
  MealSaveFinished: {
    ok: Schema.Boolean,
    title: Schema.String,
    error: Schema.NullOr(Schema.String),
  },
  ResetMealDraft: {},

  UpdatedReceiptNote: { value: Schema.String },
  SubmittedReceiptParse: {},
  ReceiptParseFinished: {
    ok: Schema.Boolean,
    store: Schema.NullOr(Schema.String),
    items: Schema.Array(ParsedReceiptItemSchema),
    savedCount: Schema.Number,
    runtime: Schema.NullOr(Schema.String),
    error: Schema.NullOr(Schema.String),
  },
  ToggledReceiptItem: { index: Schema.Number },
  CycledReceiptStorage: { index: Schema.Number },
  RemovedReceiptItem: { index: Schema.Number },
  SubmittedSaveReceipt: {},
  ReceiptSaveFinished: {
    ok: Schema.Boolean,
    savedCount: Schema.Number,
    reconciledCount: Schema.optional(Schema.Number),
    error: Schema.NullOr(Schema.String),
  },
  ResetReceiptDraft: {},

  UpdatedChatDraft: { value: Schema.String },
  TappedStarterPrompt: { prompt: Schema.String },
  SubmittedChatMessage: {},
  AgentChatFinished: {
    ok: Schema.Boolean,
    reply: Schema.String,
    executedActions: Schema.Array(ExecutedActionSchema),
    model: Schema.NullOr(Schema.String),
    runtime: Schema.NullOr(Schema.String),
    error: Schema.NullOr(Schema.String),
  },
  ClearedChat: {},
});
export type QuickActionsMessageType = typeof QuickActionsMessage.Type;

export const QuickActionsModel = Schema.Struct({
  sheetMode: QuickActionSheetMode,
  selectedProfileId: Schema.String,
  signedInHint: Schema.NullOr(Schema.String),

  photoBase64: Schema.NullOr(Schema.String),
  photoMimeType: Schema.NullOr(Schema.String),
  photoPreviewUri: Schema.NullOr(Schema.String),
  photoLabel: Schema.NullOr(Schema.String),

  mealSlot: MealSlotSchema,
  mealNote: Schema.String,
  mealAutoSave: Schema.Boolean,
  mealParsing: Schema.Boolean,
  mealSaving: Schema.Boolean,
  mealError: Schema.NullOr(Schema.String),
  mealSuccess: Schema.NullOr(Schema.String),
  mealRuntime: Schema.NullOr(Schema.String),
  parsedMeal: Schema.NullOr(ParsedMealDraftSchema),

  receiptNote: Schema.String,
  receiptParsing: Schema.Boolean,
  receiptSaving: Schema.Boolean,
  receiptError: Schema.NullOr(Schema.String),
  receiptSuccess: Schema.NullOr(Schema.String),
  receiptRuntime: Schema.NullOr(Schema.String),
  receiptStore: Schema.NullOr(Schema.String),
  parsedReceiptItems: Schema.Array(ParsedReceiptItemSchema),

  chatDraft: Schema.String,
  chatSending: Schema.Boolean,
  chatError: Schema.NullOr(Schema.String),
  chatMessages: Schema.Array(AgentChatEntrySchema),
  nextChatSeq: Schema.Number,
});
export type QuickActionsModelType = typeof QuickActionsModel.Type;

export const initialQuickActionsModel: QuickActionsModelType = {
  sheetMode: 'closed',
  selectedProfileId: '',
  signedInHint: null,

  photoBase64: null,
  photoMimeType: null,
  photoPreviewUri: null,
  photoLabel: null,

  mealSlot: 'lunch',
  mealNote: '',
  mealAutoSave: false,
  mealParsing: false,
  mealSaving: false,
  mealError: null,
  mealSuccess: null,
  mealRuntime: null,
  parsedMeal: null,

  receiptNote: '',
  receiptParsing: false,
  receiptSaving: false,
  receiptError: null,
  receiptSuccess: null,
  receiptRuntime: null,
  receiptStore: null,
  parsedReceiptItems: [],

  chatDraft: '',
  chatSending: false,
  chatError: null,
  chatMessages: [],
  nextChatSeq: 1,
};
