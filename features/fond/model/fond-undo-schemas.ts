import { Schema } from 'effect';

const PantryLevelSchema = Schema.Literals(['full', 'mostly', 'half', 'low', 'out']);
const PantryStorageSchema = Schema.Literals(['freezer', 'fridge', 'pantry', 'counter']);
const PantryMatchStatusSchema = Schema.Literals(['verified', 'needs-review', 'custom']);
const MealSlotSchema = Schema.Literals(['breakfast', 'lunch', 'dinner', 'snack']);
const MealSourceSchema = Schema.Literals(['photo', 'agent', 'manual', 'recipe']);
const ShoppingAisleSchema = Schema.Literals([
  'produce',
  'meat',
  'dairy',
  'pantry',
  'frozen',
  'bakery',
  'other',
]);

export const UndoMealPayload = Schema.Struct({
  id: Schema.String,
  spaceId: Schema.String,
  profileId: Schema.String,
  date: Schema.String,
  mealSlot: MealSlotSchema,
  title: Schema.String,
  notes: Schema.String,
  kcal: Schema.Number,
  proteinG: Schema.Number,
  carbsG: Schema.Number,
  fatG: Schema.Number,
  source: MealSourceSchema,
});

export const UndoPantryPayload = Schema.Struct({
  id: Schema.String,
  spaceId: Schema.String,
  itemId: Schema.String,
  displayName: Schema.String,
  rawInput: Schema.String,
  storage: PantryStorageSchema,
  amount: Schema.Number,
  unit: Schema.String,
  level: PantryLevelSchema,
  matchStatus: PantryMatchStatusSchema,
  suggestedItemId: Schema.NullOr(Schema.String),
  suggestedName: Schema.NullOr(Schema.String),
  confidence: Schema.NullOr(Schema.Number),
  addedBy: Schema.String,
  useBy: Schema.NullOr(Schema.String),
});

export const UndoShoppingPayload = Schema.Struct({
  id: Schema.String,
  spaceId: Schema.String,
  name: Schema.String,
  quantity: Schema.String,
  aisle: ShoppingAisleSchema,
  checked: Schema.Boolean,
  note: Schema.String,
  addedBy: Schema.String,
});

export const UndoSnapshotSchema = Schema.Union([
  Schema.Struct({
    kind: Schema.Literal('meal-log'),
    label: Schema.String,
    meal: UndoMealPayload,
  }),
  Schema.Struct({
    kind: Schema.Literal('pantry-item'),
    label: Schema.String,
    item: UndoPantryPayload,
  }),
  Schema.Struct({
    kind: Schema.Literal('shopping-item'),
    label: Schema.String,
    item: UndoShoppingPayload,
  }),
]);
