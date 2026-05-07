import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { drizzle } from "drizzle-orm/postgres-js";

import { bootstrapLocalSetup } from "@repo/database/queries/bootstrap-local-setup";
import { createPantryItem } from "@repo/database/queries/create-pantry-item";
import {
  createRecipe,
  findRecipeAndActivePantryForHouseholdByName,
  findRecipeForHouseholdByName,
  listRecipesForHousehold,
} from "@repo/database/queries/create-recipe";
import { removePantryItemByName } from "@repo/database/queries/remove-pantry-item-by-name";
import * as schema from "@repo/database/schema";
import {
  createIsolatedMigratedTestDatabase,
  type IsolatedMigratedTestDatabase,
} from "@repo/database/testing/create-isolated-test-database";

let testDatabase: IsolatedMigratedTestDatabase | undefined;

beforeEach(async () => {
  testDatabase = await createIsolatedMigratedTestDatabase();
});

afterEach(async () => {
  const database = testDatabase;
  testDatabase = undefined;
  await database?.close();
});

describe("F23 local setup and recipes persistence", () => {
  test("bootstraps one local user household membership active session and pantry idempotently", async () => {
    if (!testDatabase) throw new Error("Test database was not initialized.");
    const db = drizzle(testDatabase.sql, { schema });

    const first = await bootstrapLocalSetup(db, {
      userEmail: " brendan@eggers.dev ",
      userName: " Brendan Eggers ",
      householdName: " Eggers Household ",
      pantryName: " Home Pantry ",
    });
    const second = await bootstrapLocalSetup(db, {
      userEmail: "brendan@eggers.dev",
      userName: "Brendan Eggers",
      householdName: "Eggers Household",
      pantryName: "Home Pantry",
    });

    expect(second.user.id).toBe(first.user.id);
    expect(second.household.id).toBe(first.household.id);
    expect(second.pantry.id).toBe(first.pantry.id);
    expect(second.localSession.active).toBe(true);
    expect(await testDatabase.countRows("users")).toBe(1);
    expect(await testDatabase.countRows("households")).toBe(1);
    expect(await testDatabase.countRows("household_memberships")).toBe(1);
    expect(await testDatabase.countRows("pantries")).toBe(1);
    expect(await testDatabase.countRows("local_sessions")).toBe(1);
  });

  test("creates and lists a household scoped recipe with ordered ingredients and steps", async () => {
    if (!testDatabase) throw new Error("Test database was not initialized.");
    const db = drizzle(testDatabase.sql, { schema });
    const setup = await bootstrapLocalSetup(db, {
      userEmail: "brendan@eggers.dev",
      userName: "Brendan Eggers",
      householdName: "Eggers Household",
      pantryName: "Home Pantry",
    });

    const recipe = await createRecipe(db, {
      householdId: setup.household.id,
      createdByUserId: setup.user.id,
      actorId: setup.user.id,
      name: "Soy-Garlic Salmon Bowl",
      description: "Simple weeknight bowl for salmon, rice, and vegetables.",
      ingredients: ["salmon fillet", "cooked rice", "soy sauce"],
      steps: ["Season salmon.", "Cook salmon and serve over rice."],
      source: "cli",
    });
    const recipes = await listRecipesForHousehold(db, setup.household.id);

    expect(recipe.name).toBe("Soy-Garlic Salmon Bowl");
    expect(recipe.ingredients).toEqual(["salmon fillet", "cooked rice", "soy sauce"]);
    expect(recipe.steps).toEqual(["Season salmon.", "Cook salmon and serve over rice."]);
    expect(recipes.map((row) => row.id)).toEqual([recipe.id]);
  });

  test("finds recipes by household scoped exact normalized name without leaking other households", async () => {
    if (!testDatabase) throw new Error("Test database was not initialized.");
    const db = drizzle(testDatabase.sql, { schema });
    const brendan = await bootstrapLocalSetup(db, {
      userEmail: "brendan@eggers.dev",
      userName: "Brendan Eggers",
      householdName: "Eggers Household",
      pantryName: "Home Pantry",
    });
    const emina = await bootstrapLocalSetup(db, {
      userEmail: "emina@example.com",
      userName: "Emina Zahirovic",
      householdName: "Emina Household",
      pantryName: "Other Pantry",
    });

    const brendanRecipe = await createRecipe(db, {
      householdId: brendan.household.id,
      createdByUserId: brendan.user.id,
      actorId: brendan.user.id,
      name: "Soy-Garlic Salmon Bowl",
      description: "Simple weeknight bowl for salmon, rice, and vegetables.",
      ingredients: ["salmon fillet", "cooked rice", "soy sauce"],
      steps: ["Season salmon.", "Cook salmon and serve over rice."],
      source: "cli",
    });
    await createRecipe(db, {
      householdId: emina.household.id,
      createdByUserId: emina.user.id,
      actorId: emina.user.id,
      name: "Soy-Garlic Salmon Bowl",
      description: "Other household private recipe.",
      ingredients: ["private ingredient"],
      steps: ["Do not leak."],
      source: "cli",
    });

    await expect(
      findRecipeForHouseholdByName(db, brendan.household.id, "  Soy-Garlic   Salmon Bowl  "),
    ).resolves.toMatchObject({
      id: brendanRecipe.id,
      householdId: brendan.household.id,
      name: "Soy-Garlic Salmon Bowl",
      ingredients: ["salmon fillet", "cooked rice", "soy sauce"],
      steps: ["Season salmon.", "Cook salmon and serve over rice."],
    });
    await expect(
      findRecipeForHouseholdByName(db, brendan.household.id, "Salmon"),
    ).resolves.toBeNull();
  });

  test("finds one household recipe plus only active pantry rows for that household", async () => {
    if (!testDatabase) throw new Error("Test database was not initialized.");
    const db = drizzle(testDatabase.sql, { schema });
    const brendan = await bootstrapLocalSetup(db, {
      userEmail: "brendan@eggers.dev",
      userName: "Brendan Eggers",
      householdName: "Eggers Household",
      pantryName: "Home Pantry",
    });
    const emina = await bootstrapLocalSetup(db, {
      userEmail: "emina@example.com",
      userName: "Emina Zahirovic",
      householdName: "Emina Household",
      pantryName: "Other Pantry",
    });

    const brendanRecipe = await createRecipe(db, {
      householdId: brendan.household.id,
      createdByUserId: brendan.user.id,
      actorId: brendan.user.id,
      name: "Soy-Garlic Salmon Bowl",
      description: "Simple weeknight bowl for salmon, rice, and vegetables.",
      ingredients: ["salmon fillet", "cooked rice", "soy sauce"],
      steps: ["Season salmon.", "Cook salmon and serve over rice."],
      source: "cli",
    });
    await createRecipe(db, {
      householdId: emina.household.id,
      createdByUserId: emina.user.id,
      actorId: emina.user.id,
      name: "Soy-Garlic Salmon Bowl",
      description: "Other household private recipe.",
      ingredients: ["private ingredient"],
      steps: ["Do not leak."],
      source: "cli",
    });

    await createPantryItem(db, {
      householdId: brendan.household.id,
      name: "Cooked Rice",
      normalizedName: "cooked rice",
      quantityEstimate: "some",
      confidence: 1,
      source: "test",
      eventTime: new Date("2026-05-07T12:00:00.000Z"),
      correlationId: "corr-rice",
    });
    await createPantryItem(db, {
      householdId: brendan.household.id,
      name: "Salmon Fillet",
      normalizedName: "salmon fillet",
      quantityEstimate: "2 fillets",
      confidence: 0.9,
      source: "test",
      eventTime: new Date("2026-05-07T12:01:00.000Z"),
      estimatedExpirationAt: new Date("2026-05-09T00:00:00.000Z"),
      correlationId: "corr-salmon",
    });
    await createPantryItem(db, {
      householdId: brendan.household.id,
      name: "Soy Sauce",
      normalizedName: "soy sauce",
      quantityEstimate: "removed bottle",
      confidence: 1,
      source: "test",
      eventTime: new Date("2026-05-07T12:02:00.000Z"),
      correlationId: "corr-soy-removed",
    });
    await createPantryItem(db, {
      householdId: emina.household.id,
      name: "Soy Sauce",
      normalizedName: "soy sauce",
      quantityEstimate: "other household bottle",
      confidence: 1,
      source: "test",
      eventTime: new Date("2026-05-07T12:03:00.000Z"),
      correlationId: "corr-soy-other",
    });
    await removePantryItemByName(db, {
      householdId: brendan.household.id,
      normalizedName: "soy sauce",
      source: "test",
      eventTime: new Date("2026-05-07T12:04:00.000Z"),
      correlationId: "corr-remove-soy",
    });

    const result = await findRecipeAndActivePantryForHouseholdByName(
      db,
      brendan.household.id,
      "  Soy-Garlic   Salmon Bowl  ",
    );

    expect(result.recipe).toMatchObject({
      id: brendanRecipe.id,
      householdId: brendan.household.id,
      name: "Soy-Garlic Salmon Bowl",
      ingredients: ["salmon fillet", "cooked rice", "soy sauce"],
    });
    expect(result.pantry).toEqual([
      expect.objectContaining({
        householdId: brendan.household.id,
        name: "Cooked Rice",
        normalizedName: "cooked rice",
        quantityEstimate: "some",
      }),
      expect.objectContaining({
        householdId: brendan.household.id,
        name: "Salmon Fillet",
        normalizedName: "salmon fillet",
        quantityEstimate: "2 fillets",
        confidence: 0.9,
        estimatedExpirationAt: new Date("2026-05-09T00:00:00.000Z"),
      }),
    ]);
    expect(result.pantry.map((row) => row.normalizedName)).not.toContain("soy sauce");

    await expect(
      findRecipeAndActivePantryForHouseholdByName(db, brendan.household.id, "Salmon"),
    ).resolves.toEqual({ recipe: null, pantry: [] });
  });
});
