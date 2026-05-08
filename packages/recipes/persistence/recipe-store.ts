import { createDatabaseClient } from "@repo/database/client";
import {
  createRecipe,
  findRecipeAndActivePantryForHouseholdByName,
  findRecipeForHouseholdByName,
  listRecipesForHousehold,
  type CreateRecipeInput,
  type RecipePantryCheckItemPersistenceRow,
  type RecipePantryCheckPersistenceResult,
  type RecipePersistenceRow,
} from "@repo/database/queries/create-recipe";

export type {
  CreateRecipeInput,
  RecipePantryCheckItemPersistenceRow,
  RecipePantryCheckPersistenceResult,
  RecipePersistenceRow,
};

export interface RecipeStore {
  readonly createRecipe: (input: CreateRecipeInput) => Promise<RecipePersistenceRow>;
  readonly listRecipesForHousehold: (
    householdId: string,
  ) => Promise<readonly RecipePersistenceRow[]>;
  readonly findRecipeForHouseholdByName: (
    householdId: string,
    name: string,
  ) => Promise<RecipePersistenceRow | null>;
  readonly findRecipeAndActivePantryForHouseholdByName: (
    householdId: string,
    name: string,
  ) => Promise<RecipePantryCheckPersistenceResult>;
}

export interface CreatePostgresRecipeStoreOptions {
  readonly connectionString?: string;
}

const withDatabase = async <Result>(
  options: CreatePostgresRecipeStoreOptions,
  operation: (db: ReturnType<typeof createDatabaseClient>["db"]) => Promise<Result>,
): Promise<Result> => {
  const client = createDatabaseClient({
    connectionString: options.connectionString,
    maxConnections: 1,
  });

  try {
    return await operation(client.db);
  } finally {
    await client.close();
  }
};

export const createPostgresRecipeStore = (
  options: CreatePostgresRecipeStoreOptions = {},
): RecipeStore => ({
  createRecipe: (input) => withDatabase(options, (db) => createRecipe(db, input)),
  listRecipesForHousehold: (householdId) =>
    withDatabase(options, (db) => listRecipesForHousehold(db, householdId)),
  findRecipeForHouseholdByName: (householdId, name) =>
    withDatabase(options, (db) => findRecipeForHouseholdByName(db, householdId, name)),
  findRecipeAndActivePantryForHouseholdByName: (householdId, name) =>
    withDatabase(options, (db) =>
      findRecipeAndActivePantryForHouseholdByName(db, householdId, name),
    ),
});
