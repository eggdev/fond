import { describe, expect, test } from "bun:test";
import { Cause, Effect, Option } from "effect";

import { createActionIntent } from "@repo/action-intent/contracts/create-action-intent";
import type { Actor } from "@repo/auth/contracts/actor";
import type { AuthContext } from "@repo/auth/contracts/auth-context";
import { createPantryItemRemoveAction } from "@repo/pantry/actions/pantry-item-remove";
import type { PantryItemRemoveInput } from "@repo/pantry/contracts/pantry-item-remove-input";
import type {
  RemovePantryItemByNameInput,
  RemovePantryItemByNameResult,
} from "@repo/database/queries/remove-pantry-item-by-name";
import { createActionContext } from "@repo/runtime/actions/create-action-context";
import { provideActionContext } from "@repo/runtime/actions/get-action-context";
import { invokeAction } from "@repo/runtime/actions/invoke-action";
import { createActionEmitter } from "@repo/runtime/services/create-action-emitter";
import { createActionLogger } from "@repo/runtime/services/create-action-logger";
import { createActionRequest } from "@repo/runtime/services/create-action-request";
import { createActionTracer } from "@repo/runtime/services/create-action-tracer";

const authenticatedAuth = (overrides: Partial<AuthContext> = {}): AuthContext => ({
  authenticated: true,
  claims: {},
  household: {
    householdId: "hh-1",
    role: "member",
  },
  subject: {
    id: "user-1",
    kind: "user",
  },
  ...overrides,
});

const userActor: Actor = {
  id: "user-1",
  kind: "user",
  subject: { id: "user-1", kind: "user" },
};

const defaultInput: PantryItemRemoveInput = {
  name: "Milk",
  source: "cli",
};

const invokeRemoveExit = (
  auth: AuthContext,
  input: PantryItemRemoveInput = defaultInput,
  removeItem: (
    input: RemovePantryItemByNameInput,
  ) => Promise<RemovePantryItemByNameResult> = async (input) => ({
    removed: true,
    item: {
      id: "item-1",
      householdId: input.householdId,
      name: "Milk",
      normalizedName: input.normalizedName,
      category: null,
      quantityEstimate: null,
      confidence: 1,
      source: "manual",
      eventTime: new Date("2026-05-05T12:00:00.000Z"),
      insertedAt: new Date("2026-05-05T12:00:01.000Z"),
      correlationId: "corr-create",
      interactionId: null,
      estimatedExpirationAt: null,
      removedAt: input.eventTime,
      removedSource: input.source,
      removedCorrelationId: input.correlationId,
      removedInteractionId: input.interactionId ?? null,
    },
  }),
) => {
  const action = createPantryItemRemoveAction({ removeItem });
  const intent = createActionIntent({
    name: "pantry.item.remove",
    input,
    mode: "invoke",
    surface: "test",
    source: "packages/pantry/tests/pantry-item-remove.test.ts",
    idempotencyKey: "idem-remove",
    correlationId: "corr-remove",
    requestedAt: "2026-05-06T12:00:00.000Z",
  });
  const { emit } = createActionEmitter();
  const { logger } = createActionLogger();
  const { tracer } = createActionTracer();
  const context = createActionContext({
    actor: userActor,
    auth,
    clock: {
      now: () => new Date("2026-05-06T12:00:00.000Z"),
    },
    emit,
    intent,
    logger,
    request: createActionRequest(intent, {
      receivedAt: "2026-05-06T12:00:00.000Z",
    }),
    tracer,
  });

  return Effect.runPromiseExit(provideActionContext(invokeAction(action, intent), context));
};

describe("pantry.item.remove", () => {
  test("marks an item out by normalized household-scoped name", async () => {
    const exit = await invokeRemoveExit(authenticatedAuth(), {
      name: "  Whole   Milk  ",
      source: "cli",
    });

    expect(exit._tag).toBe("Success");
    if (exit._tag === "Success") {
      expect(exit.value).toMatchObject({
        item: {
          householdId: "hh-1",
          name: "Milk",
          normalizedName: "whole milk",
          removedAt: "2026-05-06T12:00:00.000Z",
        },
        provenance: {
          actionName: "pantry.item.remove",
          actorId: "user-1",
          householdId: "hh-1",
          correlationId: "corr-remove",
        },
        removed: true,
      });
    }
  });

  test("returns a not-found result instead of pretending removal succeeded", async () => {
    const exit = await invokeRemoveExit(authenticatedAuth(), defaultInput, async () => ({
      removed: false,
      item: null,
    }));

    expect(exit._tag).toBe("Success");
    if (exit._tag === "Success") {
      expect(exit.value).toMatchObject({
        removed: false,
        item: null,
        provenance: {
          actionName: "pantry.item.remove",
          householdId: "hh-1",
        },
      });
    }
  });

  test("fails closed when household context is absent", async () => {
    const exit = await invokeRemoveExit(
      authenticatedAuth({
        household: undefined,
      }),
    );

    expect(exit._tag).toBe("Failure");
    if (exit._tag === "Failure") {
      expect(Option.getOrUndefined(Cause.failureOption(exit.cause))).toMatchObject({
        problem: {
          code: "auth.missing_household_context",
        },
      });
    }
  });

  test("fails with a typed input problem when name is blank", async () => {
    const exit = await invokeRemoveExit(authenticatedAuth(), {
      name: " ",
      source: "cli",
    });

    expect(exit._tag).toBe("Failure");
    if (exit._tag === "Failure") {
      expect(Option.getOrUndefined(Cause.failureOption(exit.cause))).toMatchObject({
        problem: {
          category: "input",
          code: "pantry.item_remove.invalid_input",
          issues: [
            {
              code: "blank",
              path: ["name"],
              source: "body",
            },
          ],
        },
      });
    }
  });
});
