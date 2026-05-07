import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { drizzle } from "drizzle-orm/postgres-js";

import { bootstrapLocalSetup } from "@repo/database/queries/bootstrap-local-setup";
import {
  createRecipe,
  findRecipeForHouseholdByName,
  listRecipesForHousehold,
} from "@repo/database/queries/create-recipe";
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
});
