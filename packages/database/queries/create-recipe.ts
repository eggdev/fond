import { and, asc, desc, eq, isNull } from "drizzle-orm";

import type { DatabaseClient } from "@repo/database/client";
import { pantryItems, recipes } from "@repo/database/schema";
import { cleanNameText, normalizeNameKey } from "@repo/database/queries/name-normalization";

export interface CreateRecipeInput {
  readonly householdId: string;
  readonly createdByUserId?: string | null;
  readonly actorId: string;
  readonly name: string;
  readonly description?: string | null;
  readonly ingredients: readonly string[];
  readonly steps: readonly string[];
  readonly source?: string;
}

export interface RecipePersistenceRow {
  readonly id: string;
  readonly householdId: string;
  readonly createdByUserId: string | null;
  readonly createdByActorId: string;
  readonly name: string;
  readonly normalizedName: string;
  readonly description: string | null;
  readonly ingredients: readonly string[];
  readonly steps: readonly string[];
  readonly source: string;
  readonly createdAt: Date;
  readonly updatedAt: Date;
  readonly replayed?: boolean;
}

export interface RecipePantryCheckItemPersistenceRow {
  readonly id: string;
  readonly householdId: string;
  readonly name: string;
  readonly normalizedName: string;
  readonly quantityEstimate: string | null;
  readonly confidence: number;
  readonly estimatedExpirationAt: Date | null;
}

export interface RecipePantryCheckPersistenceResult {
  readonly recipe: RecipePersistenceRow | null;
  readonly pantry: readonly RecipePantryCheckItemPersistenceRow[];
}

const cleanOptional = (value: string | null | undefined): string | null => {
  if (value === null || value === undefined) return null;
  const cleaned = cleanNameText(value);
  return cleaned.length === 0 ? null : cleaned;
};

const cleanList = (values: readonly string[]): string[] =>
  values.map(cleanNameText).filter((value) => value.length > 0);

const toRow = (row: typeof recipes.$inferSelect, replayed: boolean): RecipePersistenceRow => ({
  id: row.id,
  householdId: row.householdId,
  createdByUserId: row.createdByUserId,
  createdByActorId: row.createdByActorId,
  name: row.name,
  normalizedName: row.normalizedName,
  description: row.description,
  ingredients: row.ingredients as string[],
  steps: row.steps as string[],
  source: row.source,
  createdAt: row.createdAt,
  updatedAt: row.updatedAt,
  replayed,
});

export async function createRecipe(
  db: DatabaseClient["db"],
  input: CreateRecipeInput,
): Promise<RecipePersistenceRow> {
  const name = cleanNameText(input.name);
  if (name.length === 0) throw new Error("recipe name cannot be blank.");
  const normalizedName = normalizeNameKey(name);
  const ingredients = cleanList(input.ingredients);
  const steps = cleanList(input.steps);

  return db.transaction(async (tx) => {
    const [existing] = await tx
      .select()
      .from(recipes)
      .where(
        and(eq(recipes.householdId, input.householdId), eq(recipes.normalizedName, normalizedName)),
      )
      .limit(1);

    if (existing) return toRow(existing, true);

    const [row] = await tx
      .insert(recipes)
      .values({
        householdId: input.householdId,
        createdByUserId: input.createdByUserId ?? null,
        createdByActorId: input.actorId,
        name,
        normalizedName,
        description: cleanOptional(input.description),
        ingredients,
        steps,
        source: input.source ?? "cli",
      })
      .returning();

    if (!row) throw new Error("Failed to create recipe.");
    return toRow(row, false);
  });
}

export async function listRecipesForHousehold(
  db: DatabaseClient["db"],
  householdId: string,
): Promise<RecipePersistenceRow[]> {
  const rows = await db
    .select()
    .from(recipes)
    .where(eq(recipes.householdId, householdId))
    .orderBy(desc(recipes.createdAt));
  return rows.map((row) => toRow(row, false));
}

export async function findRecipeForHouseholdByName(
  db: DatabaseClient["db"],
  householdId: string,
  name: string,
): Promise<RecipePersistenceRow | null> {
  const normalizedName = normalizeNameKey(name);
  if (normalizedName.length === 0) return null;

  const [row] = await db
    .select()
    .from(recipes)
    .where(and(eq(recipes.householdId, householdId), eq(recipes.normalizedName, normalizedName)))
    .limit(1);

  return row ? toRow(row, false) : null;
}

export async function findRecipeAndActivePantryForHouseholdByName(
  db: DatabaseClient["db"],
  householdId: string,
  name: string,
): Promise<RecipePantryCheckPersistenceResult> {
  const recipe = await findRecipeForHouseholdByName(db, householdId, name);
  if (!recipe) return { recipe: null, pantry: [] };

  const pantry = await db
    .select({
      id: pantryItems.id,
      householdId: pantryItems.householdId,
      name: pantryItems.name,
      normalizedName: pantryItems.normalizedName,
      quantityEstimate: pantryItems.quantityEstimate,
      confidence: pantryItems.confidence,
      estimatedExpirationAt: pantryItems.estimatedExpirationAt,
    })
    .from(pantryItems)
    .where(and(eq(pantryItems.householdId, householdId), isNull(pantryItems.removedAt)))
    .orderBy(asc(pantryItems.normalizedName));

  return { recipe, pantry };
}
