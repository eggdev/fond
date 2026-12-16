import type {
  DailyCheckin,
  HouseholdProfile,
  MealLog,
  MealSlot,
  MealVote,
  PantryItem,
  PantryLevel,
  PantryMatchStatus,
  PantryStorage,
  ShoppingAisle,
  ShoppingListItem,
} from '@repo/fond/contract/fond';
import type {
  MealPlanSlot,
  PersonalDailyVitals,
  PersonalWorkoutSession,
} from '@repo/fond/contract/personal';

export type AddPantryItemInput = {
  readonly id: string;
  readonly spaceId: string;
  readonly itemId: string;
  readonly displayName: string;
  readonly rawInput: string;
  readonly storage: PantryStorage;
  readonly amount: number;
  readonly unit: string;
  readonly level: PantryLevel;
  readonly matchStatus: PantryMatchStatus;
  readonly suggestedItemId?: string | null;
  readonly suggestedName?: string | null;
  readonly confidence?: number | null;
  readonly addedBy: string;
  readonly useBy?: string | null;
  readonly at: string;
};

export type UpdatePantryItemInput = {
  readonly id: string;
  readonly level?: PantryLevel | null;
  readonly storage?: PantryStorage | null;
  readonly amount?: number | null;
  readonly unit?: string | null;
  readonly displayName?: string | null;
  readonly itemId?: string | null;
  readonly matchStatus?: PantryMatchStatus | null;
  readonly suggestedItemId?: string | null;
  readonly suggestedName?: string | null;
  readonly confidence?: number | null;
  readonly useBy?: string | null;
  readonly at: string;
};

export type UpsertProfileInput = Omit<HouseholdProfile, 'createdAt' | 'updatedAt'> & {
  readonly at: string;
};

export type SaveCheckinInput = Omit<DailyCheckin, 'updatedAt'> & {
  readonly at: string;
};

export type CastMealVoteInput = Omit<MealVote, 'updatedAt'> & {
  readonly at: string;
};

export type LogMealInput = Omit<MealLog, 'createdAt' | 'updatedAt'> & {
  readonly at: string;
};

export type AddShoppingItemInput = Omit<ShoppingListItem, 'createdAt' | 'updatedAt'> & {
  readonly at: string;
};

export type ToggleShoppingItemInput = {
  readonly id: string;
  readonly checked: boolean;
  readonly at: string;
};

export type SavePersonalVitalsInput = Omit<PersonalDailyVitals, 'updatedAt'> & {
  readonly at: string;
};

export type LogPersonalWorkoutInput = Omit<PersonalWorkoutSession, 'updatedAt'> & {
  readonly at: string;
};

export type AssignMealPlanSlotInput = Omit<MealPlanSlot, 'updatedAt'> & {
  readonly at: string;
};

export type UpdateMealLogInput = {
  readonly id: string;
  readonly mealSlot: MealSlot;
  readonly title: string;
  readonly notes: string;
  readonly kcal: number;
  readonly proteinG: number;
  readonly carbsG: number;
  readonly fatG: number;
  readonly at: string;
};

export type UpdateShoppingItemInput = {
  readonly id: string;
  readonly name: string;
  readonly quantity: string;
  readonly aisle: ShoppingAisle;
  readonly note: string;
  readonly at: string;
};

/** Append-only create: a repeated ID keeps the existing lot unchanged. */
export function createdPantryItem(
  existing: PantryItem | undefined,
  input: AddPantryItemInput,
): PantryItem {
  if (existing !== undefined) {
    return existing;
  }
  return {
    id: input.id,
    spaceId: input.spaceId,
    itemId: input.itemId,
    displayName: input.displayName,
    rawInput: input.rawInput,
    storage: input.storage,
    amount: input.amount,
    unit: input.unit,
    level: input.level,
    matchStatus: input.matchStatus,
    suggestedItemId: input.suggestedItemId ?? null,
    suggestedName: input.suggestedName ?? null,
    confidence: input.confidence ?? null,
    addedBy: input.addedBy,
    useBy: input.useBy ?? null,
    createdAt: input.at,
    updatedAt: input.at,
  };
}

/** Updates provided fields on an existing pantry lot while preserving identity and creation time. */
export function updatedPantryItem(existing: PantryItem, input: UpdatePantryItemInput): PantryItem {
  return {
    ...existing,
    level: input.level ?? existing.level,
    storage: input.storage ?? existing.storage,
    amount: input.amount ?? existing.amount,
    unit: input.unit ?? existing.unit,
    displayName: input.displayName ?? existing.displayName,
    itemId: input.itemId ?? existing.itemId,
    matchStatus: input.matchStatus ?? existing.matchStatus,
    suggestedItemId:
      input.suggestedItemId === undefined
        ? (existing.suggestedItemId ?? null)
        : input.suggestedItemId,
    suggestedName:
      input.suggestedName === undefined ? (existing.suggestedName ?? null) : input.suggestedName,
    confidence: input.confidence === undefined ? (existing.confidence ?? null) : input.confidence,
    useBy: input.useBy === undefined ? (existing.useBy ?? null) : input.useBy,
    updatedAt: input.at,
  };
}

/** Removes the requested pantry lot and leaves any other lot untouched. */
export function deletedPantryItem(
  existing: PantryItem | undefined,
  id: string,
): PantryItem | undefined {
  if (existing !== undefined && existing.id === id) {
    return undefined;
  }
  return existing;
}

/** Upserts a household profile, preserving spaceId and createdAt when already present. */
export function upsertedProfile(
  existing: HouseholdProfile | undefined,
  input: UpsertProfileInput,
): HouseholdProfile {
  return {
    id: input.id,
    spaceId: existing ? existing.spaceId : input.spaceId,
    name: input.name,
    role: input.role,
    initials: input.initials,
    colorSlot: input.colorSlot,
    phase: input.phase,
    kcalTarget: input.kcalTarget,
    proteinTarget: input.proteinTarget,
    carbsTarget: input.carbsTarget,
    fatTarget: input.fatTarget,
    trainingKcalTarget: input.trainingKcalTarget,
    restKcalTarget: input.restKcalTarget,
    stepsDaily: input.stepsDaily,
    programId: input.programId,
    avoidList: [...input.avoidList],
    setupComplete: input.setupComplete,
    createdAt: existing ? existing.createdAt : input.at,
    updatedAt: input.at,
  };
}

/** Upserts a daily check-in, preserving spaceId when already present. */
export function savedCheckin(
  existing: DailyCheckin | undefined,
  input: SaveCheckinInput,
): DailyCheckin {
  return {
    id: input.id,
    spaceId: existing ? existing.spaceId : input.spaceId,
    profileId: input.profileId,
    date: input.date,
    weightLb: input.weightLb ?? null,
    steps: input.steps ?? null,
    proteinHit: input.proteinHit,
    kcalHit: input.kcalHit,
    creatine: input.creatine,
    sleepHours: input.sleepHours ?? null,
    workoutDone: input.workoutDone,
    zone2Done: input.zone2Done,
    updatedAt: input.at,
  };
}

/** Upserts a weekly meal vote, preserving spaceId when already present. */
export function castVote(existing: MealVote | undefined, input: CastMealVoteInput): MealVote {
  return {
    id: input.id,
    spaceId: existing ? existing.spaceId : input.spaceId,
    weekOf: input.weekOf,
    profileId: input.profileId,
    recipeId: input.recipeId,
    vote: input.vote,
    updatedAt: input.at,
  };
}

/** Append-only meal log creation; a repeated ID keeps the existing meal unchanged. */
export function createdMealLog(existing: MealLog | undefined, input: LogMealInput): MealLog {
  if (existing !== undefined) {
    return existing;
  }
  return {
    id: input.id,
    spaceId: input.spaceId,
    profileId: input.profileId,
    date: input.date,
    mealSlot: input.mealSlot,
    title: input.title,
    notes: input.notes,
    kcal: input.kcal,
    proteinG: input.proteinG,
    carbsG: input.carbsG,
    fatG: input.fatG,
    source: input.source,
    createdAt: input.at,
    updatedAt: input.at,
  };
}

/** Removes the requested meal log and leaves any other meal log untouched. */
export function deletedMealLog(existing: MealLog | undefined, id: string): MealLog | undefined {
  if (existing !== undefined && existing.id === id) {
    return undefined;
  }
  return existing;
}

/** Append-only shopping list item creation; a repeated ID keeps the existing item unchanged. */
export function createdShoppingItem(
  existing: ShoppingListItem | undefined,
  input: AddShoppingItemInput,
): ShoppingListItem {
  if (existing !== undefined) {
    return existing;
  }
  return {
    id: input.id,
    spaceId: input.spaceId,
    name: input.name,
    quantity: input.quantity,
    aisle: input.aisle,
    checked: input.checked,
    note: input.note,
    addedBy: input.addedBy,
    createdAt: input.at,
    updatedAt: input.at,
  };
}

/** Updates checked state and timestamp on an existing shopping list item. */
export function toggledShoppingItem(
  existing: ShoppingListItem,
  input: ToggleShoppingItemInput,
): ShoppingListItem {
  return {
    ...existing,
    checked: input.checked,
    updatedAt: input.at,
  };
}

/** Removes the requested shopping list item and leaves any other item untouched. */
export function deletedShoppingItem(
  existing: ShoppingListItem | undefined,
  id: string,
): ShoppingListItem | undefined {
  if (existing !== undefined && existing.id === id) {
    return undefined;
  }
  return existing;
}

/** Upserts private daily vitals while locking the record to its owning userId. */
export function savedPersonalVitals(
  existing: PersonalDailyVitals | undefined,
  input: SavePersonalVitalsInput,
): PersonalDailyVitals {
  return {
    id: input.id,
    userId: existing ? existing.userId : input.userId,
    date: input.date,
    weightLb: input.weightLb ?? null,
    bodyFatPct: input.bodyFatPct ?? null,
    steps: input.steps ?? null,
    activeKcal: input.activeKcal ?? null,
    restingKcal: input.restingKcal ?? null,
    sleepHours: input.sleepHours ?? null,
    waterOz: input.waterOz ?? null,
    restingHrBpm: input.restingHrBpm ?? null,
    hrvMs: input.hrvMs ?? null,
    creatineDone: input.creatineDone,
    workoutDone: input.workoutDone,
    zone2Done: input.zone2Done,
    source: input.source,
    healthSyncedAt: input.healthSyncedAt ?? null,
    updatedAt: input.at,
  };
}

/** Append-only personal workout creation; repeated ID keeps existing workout unchanged. */
export function createdPersonalWorkout(
  existing: PersonalWorkoutSession | undefined,
  input: LogPersonalWorkoutInput,
): PersonalWorkoutSession {
  if (existing !== undefined) {
    return existing;
  }
  return {
    id: input.id,
    userId: input.userId,
    date: input.date,
    programId: input.programId,
    dayKey: input.dayKey,
    title: input.title,
    durationMinutes: input.durationMinutes,
    activeKcal: input.activeKcal ?? null,
    setsJson: input.setsJson,
    completedAt: input.completedAt,
    exportedToHealth: input.exportedToHealth,
    updatedAt: input.at,
  };
}

/** Upserts a household meal plan slot while preserving spaceId when present. */
export function assignedMealPlanSlot(
  existing: MealPlanSlot | undefined,
  input: AssignMealPlanSlotInput,
): MealPlanSlot {
  return {
    id: input.id,
    spaceId: existing ? existing.spaceId : input.spaceId,
    weekOf: input.weekOf,
    dayKey: input.dayKey,
    mealSlot: input.mealSlot,
    recipeId: input.recipeId,
    servings: input.servings,
    assignedBy: input.assignedBy,
    updatedAt: input.at,
  };
}

/** Updates editable fields on an existing logged meal. */
export function updatedMealLog(existing: MealLog, input: UpdateMealLogInput): MealLog {
  return {
    ...existing,
    mealSlot: input.mealSlot,
    title: input.title,
    notes: input.notes,
    kcal: input.kcal,
    proteinG: input.proteinG,
    carbsG: input.carbsG,
    fatG: input.fatG,
    updatedAt: input.at,
  };
}

/** Updates editable fields on an existing shopping list item. */
export function updatedShoppingItem(
  existing: ShoppingListItem,
  input: UpdateShoppingItemInput,
): ShoppingListItem {
  return {
    ...existing,
    name: input.name,
    quantity: input.quantity,
    aisle: input.aisle,
    note: input.note,
    updatedAt: input.at,
  };
}
