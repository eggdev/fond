import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { Effect } from "effect";

import { createActionIntent } from "@repo/action-intent/contracts/create-action-intent";
import type { AuthContext } from "@repo/auth/contracts/auth-context";
import { createIsolatedMigratedTestDatabase } from "@repo/database/testing/create-isolated-test-database";
import { createPantryItemCreateAction } from "@repo/pantry/actions/pantry-item-create";
import { createRecipesCheckAction } from "@repo/recipes/actions/recipes-check";
import { createRecipesCookAction } from "@repo/recipes/actions/recipes-cook";
import { createRecipesCreateAction } from "@repo/recipes/actions/recipes-create";
import { createRecipesListAction } from "@repo/recipes/actions/recipes-list";
import { createRecipesShowAction } from "@repo/recipes/actions/recipes-show";
import { createActionContext } from "@repo/runtime/actions/create-action-context";
import { provideActionContext } from "@repo/runtime/actions/get-action-context";
import { invokeAction } from "@repo/runtime/actions/invoke-action";
import { createActionEmitter } from "@repo/runtime/services/create-action-emitter";
import { createActionLogger } from "@repo/runtime/services/create-action-logger";
import { createActionRequest } from "@repo/runtime/services/create-action-request";
import { createActionTracer } from "@repo/runtime/services/create-action-tracer";

import type { IsolatedMigratedTestDatabase } from "@repo/database/testing/create-isolated-test-database";
import type { ActionDefinition } from "@repo/runtime/contracts/action-definition";

let testDatabase: IsolatedMigratedTestDatabase | undefined;

beforeEach(async () => {
  testDatabase = await createIsolatedMigratedTestDatabase();
});

afterEach(async () => {
  const database = testDatabase;
  testDatabase = undefined;
  await database?.close();
});

const userId = "11111111-1111-4111-8111-111111111111";

const makeAuth = (householdId: string): AuthContext => ({
  authenticated: true,
  claims: {},
  household: { householdId, role: "owner" },
  session: { id: "session-1", issuedAt: "2026-05-07T12:00:00.000Z" },
  subject: { id: userId, kind: "user" },
});

type AnyAction = ActionDefinition<string, unknown, unknown, unknown, string, boolean, unknown>;

const invokeWithAuth = async <Output>(
  action: AnyAction,
  input: unknown,
  auth: AuthContext,
  idempotencyKey: string,
): Promise<Output> => {
  const intent = createActionIntent({
    name: action.name,
    input,
    mode: "invoke",
    surface: "test",
    source: "packages/recipes/tests/recipes-actions.integration.test.ts",
    idempotencyKey,
    correlationId: `${idempotencyKey}-corr`,
    requestedAt: "2026-05-07T12:00:00.000Z",
  });
  const { emit } = createActionEmitter();
  const { logger } = createActionLogger();
  const { tracer } = createActionTracer();
  const context = createActionContext({
    actor: {
      id: userId,
      kind: "user",
      subject: { id: userId, kind: "user" },
    },
    auth,
    clock: { now: () => new Date("2026-05-07T12:00:00.000Z") },
    emit,
    intent,
    logger,
    request: createActionRequest(intent, {
      receivedAt: "2026-05-07T12:00:00.000Z",
    }),
    tracer,
  });

  return Effect.runPromise(
    provideActionContext(invokeAction(action, intent), context),
  ) as Promise<Output>;
};

const requireDatabase = (): IsolatedMigratedTestDatabase => {
  if (!testDatabase) {
    throw new Error("Test database was not initialized.");
  }

  return testDatabase;
};

describe("recipes actions Postgres persistence seam", () => {
  test("BDD: Given a migrated Postgres database with recipe and pantry state, When recipes create/list/show/cook/check run through their actions, Then they preserve household-scoped recipe behavior without direct action database imports", async () => {
    const database = requireDatabase();
    const householdId = await database.insertHousehold("Kitchen");
    await database.insertUser({ id: userId, displayName: "Test User", email: "test@example.com" });
    const auth = makeAuth(householdId);
    const connectionString = database.databaseUrl;

    await invokeWithAuth(
      createPantryItemCreateAction({ connectionString }) as AnyAction,
      {
        name: "salmon fillet",
        category: "protein",
        quantityEstimate: "1 fillet",
        confidence: 1,
        source: "manual",
        eventTime: "2026-05-07T12:00:00.000Z",
      },
      auth,
      "pantry-salmon",
    );
    await invokeWithAuth(
      createPantryItemCreateAction({ connectionString }) as AnyAction,
      {
        name: "cooked rice",
        category: "grain",
        quantityEstimate: "2 cups",
        confidence: 1,
        source: "manual",
        eventTime: "2026-05-07T12:00:00.000Z",
      },
      auth,
      "pantry-rice",
    );

    const createResult = await invokeWithAuth<{
      readonly recipe: {
        readonly name: string;
        readonly ingredientCount: number;
        readonly stepCount: number;
      };
    }>(
      createRecipesCreateAction({ connectionString }) as AnyAction,
      {
        name: "  Soy-Garlic   Salmon Bowl  ",
        description: "Simple weeknight bowl",
        ingredients: ["salmon fillet", "cooked rice", "soy sauce"],
        steps: ["Season salmon.", "Cook salmon and serve over rice."],
      },
      auth,
      "recipe-create",
    );

    expect(createResult.recipe).toMatchObject({
      name: "Soy-Garlic Salmon Bowl",
      ingredientCount: 3,
      stepCount: 2,
    });

    const listResult = await invokeWithAuth<{
      readonly recipes: readonly { readonly name: string }[];
    }>(createRecipesListAction({ connectionString }) as AnyAction, {}, auth, "recipe-list");
    expect(listResult.recipes.map((recipe) => recipe.name)).toEqual(["Soy-Garlic Salmon Bowl"]);

    const showResult = await invokeWithAuth<{
      readonly recipe: {
        readonly ingredients: readonly string[];
        readonly steps: readonly string[];
      };
    }>(
      createRecipesShowAction({ connectionString }) as AnyAction,
      { name: "Soy-Garlic Salmon Bowl" },
      auth,
      "recipe-show",
    );
    expect(showResult.recipe.ingredients).toEqual(["salmon fillet", "cooked rice", "soy sauce"]);
    expect(showResult.recipe.steps).toEqual(["Season salmon.", "Cook salmon and serve over rice."]);

    const cookResult = await invokeWithAuth<{
      readonly prepChecklist: readonly { readonly text: string }[];
      readonly cookSteps: readonly { readonly text: string }[];
      readonly summary: string;
    }>(
      createRecipesCookAction({ connectionString }) as AnyAction,
      { name: "Soy-Garlic Salmon Bowl" },
      auth,
      "recipe-cook",
    );
    expect(cookResult.summary).toBe("3 prep items, 2 cooking steps");
    expect(cookResult.prepChecklist.map((item) => item.text)).toEqual([
      "salmon fillet",
      "cooked rice",
      "soy sauce",
    ]);
    expect(cookResult.cookSteps.map((item) => item.text)).toEqual([
      "Season salmon.",
      "Cook salmon and serve over rice.",
    ]);

    const checkResult = await invokeWithAuth<{
      readonly ingredients: readonly { readonly text: string; readonly status: string }[];
      readonly summary: string;
      readonly coverage: {
        readonly ingredientCount: number;
        readonly inPantryCount: number;
        readonly missingCount: number;
      };
    }>(
      createRecipesCheckAction({ connectionString }) as AnyAction,
      { name: "Soy-Garlic Salmon Bowl" },
      auth,
      "recipe-check",
    );

    expect(checkResult.ingredients.map((item) => [item.text, item.status])).toEqual([
      ["salmon fillet", "in_pantry"],
      ["cooked rice", "in_pantry"],
      ["soy sauce", "missing"],
    ]);
    expect(checkResult.summary).toBe("2 in pantry, 1 missing");
    expect(checkResult.coverage).toEqual({
      ingredientCount: 3,
      inPantryCount: 2,
      missingCount: 1,
    });
  });
});
