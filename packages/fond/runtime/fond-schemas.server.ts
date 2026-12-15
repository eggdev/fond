import { Schema } from 'effect';

const PantryStorageSchema = Schema.Literals(['freezer', 'fridge', 'pantry', 'counter']);

const IngredientSchema = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  aliases: Schema.Array(Schema.String),
  tags: Schema.Array(Schema.String),
  section: Schema.String,
  shelf: Schema.String,
  storage: PantryStorageSchema,
  unit: Schema.String,
  staple: Schema.optionalKey(Schema.Boolean),
  buy: Schema.optionalKey(Schema.Struct({ amount: Schema.Number, label: Schema.String })),
  per_100g: Schema.Struct({
    kcal: Schema.Number,
    protein: Schema.Number,
    carbs: Schema.Number,
    fat: Schema.Number,
    fiber: Schema.Number,
  }),
});

export const IngredientsDocSchema = Schema.Struct({
  ingredients: Schema.Array(IngredientSchema),
});

const ConceptSchema = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  aliases: Schema.Array(Schema.String),
  default: Schema.String,
  members: Schema.Array(Schema.String),
});

export const ConceptsDocSchema = Schema.Struct({
  concepts: Schema.Array(ConceptSchema),
});

export const RecipeSchema = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  servings: Schema.Number,
  minutes: Schema.Struct({ active: Schema.Number, total: Schema.Number }),
  meals: Schema.Array(Schema.String),
  cuisine: Schema.String,
  protein: Schema.String,
  keeps_days: Schema.Number,
  equipment: Schema.Array(Schema.String),
  ingredients: Schema.Array(
    Schema.Struct({
      item: Schema.String,
      amount: Schema.Number,
      unit: Schema.String,
      optional: Schema.optionalKey(Schema.Boolean),
    }),
  ),
  steps: Schema.Array(Schema.String),
  notes: Schema.optionalKey(Schema.String),
});

export const ProgramSchema = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  description: Schema.String,
  training_days: Schema.Array(Schema.String),
  zone2_days: Schema.Array(Schema.String),
  schedule: Schema.Record(Schema.String, Schema.String),
  days: Schema.Record(
    Schema.String,
    Schema.Struct({
      id: Schema.String,
      name: Schema.String,
      weekday: Schema.String,
      kind: Schema.String,
      optional: Schema.optionalKey(Schema.Boolean),
    }),
  ),
});

export const PantryDocSchema = Schema.Struct({
  lots: Schema.Array(
    Schema.Struct({
      id: Schema.Number,
      item: Schema.String,
      amount: Schema.Number,
      storage: PantryStorageSchema,
      raw: Schema.String,
      use_by: Schema.NullOr(Schema.String),
      added: Schema.optionalKey(Schema.String),
    }),
  ),
});

export const ProfilesDocSchema = Schema.Struct({
  profiles: Schema.Array(
    Schema.Struct({
      id: Schema.String,
      name: Schema.String,
      role: Schema.Literals(['owner', 'member']),
      avatar_color: Schema.optionalKey(Schema.String),
      initials: Schema.String,
      setup_complete: Schema.Boolean,
      blueprint: Schema.Struct({
        phase: Schema.Literals(['cut', 'recomp', 'bulk', 'maintain']),
        steps_daily: Schema.Number,
      }),
      nutrition: Schema.Struct({
        targets: Schema.Struct({
          kcal: Schema.Number,
          protein: Schema.Number,
          carbs: Schema.Number,
          fat: Schema.Number,
        }),
        training_day_targets: Schema.optionalKey(Schema.Struct({ kcal: Schema.Number })),
        rest_day_targets: Schema.optionalKey(Schema.Struct({ kcal: Schema.Number })),
        avoid: Schema.Array(Schema.String),
      }),
      fitness: Schema.Struct({ program_id: Schema.String }),
    }),
  ),
});

export const ShelfLifeSchema = Schema.Record(Schema.String, Schema.Unknown);
