import { describe, expect, test } from "bun:test";
import { Cause, Effect, Option } from "effect";

import { createActionIntent } from "@repo/action-intent/contracts/create-action-intent";
import type { Actor } from "@repo/auth/contracts/actor";
import type { AuthContext } from "@repo/auth/contracts/auth-context";
import { createPantryItemConsumeAction } from "@repo/pantry/actions/pantry-item-consume";
import type { PantryItemConsumeInput } from "@repo/pantry/contracts/pantry-item-consume-input";
import type {
  ConsumePantryItemByNameInput,
  ConsumePantryItemByNameResult,
} from "@repo/pantry/persistence/pantry-item-consume-store";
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
  household: { householdId: "hh-1", role: "member" },
  subject: { id: "user-1", kind: "user" },
  ...overrides,
});

const userActor: Actor = {
  id: "user-1",
  kind: "user",
  subject: { id: "user-1", kind: "user" },
};

const anonymousActor: Actor = {
  id: "anonymous",
  kind: "anonymous",
};

const defaultInput: PantryItemConsumeInput = { name: "Milk", reason: "used", source: "cli" };

interface InvokeConsumeExitOptions {
  readonly actor?: Actor;
  readonly auth?: AuthContext;
}

const invokeConsumeExit = (
  input: PantryItemConsumeInput,
  consumeItem: (
    input: ConsumePantryItemByNameInput,
  ) => Promise<ConsumePantryItemByNameResult> = async (persistenceInput) => ({
    consumed: true,
    item: {
      id: "item-1",
      householdId: persistenceInput.householdId,
      name: "Milk",
      normalizedName: persistenceInput.normalizedName,
      category: null,
      quantityEstimate: null,
      confidence: 1,
      source: "manual",
      eventTime: new Date("2026-05-05T12:00:00.000Z"),
      insertedAt: new Date("2026-05-05T12:00:01.000Z"),
      correlationId: "corr-create",
      interactionId: null,
      estimatedExpirationAt: null,
      removedAt: persistenceInput.eventTime,
      removedSource: persistenceInput.source,
      removedCorrelationId: persistenceInput.correlationId,
      removedInteractionId: persistenceInput.interactionId ?? null,
    },
  }),
  options: InvokeConsumeExitOptions = {},
) => {
  const action = createPantryItemConsumeAction({ consumeItem });
  const intent = createActionIntent({
    name: "pantry.item.consume",
    input,
    mode: "invoke",
    surface: "test",
    source: "packages/pantry/tests/pantry-item-consume.test.ts",
    idempotencyKey: "idem-consume",
    correlationId: "corr-consume",
    requestedAt: "2026-05-06T12:00:00.000Z",
  });
  const { emit } = createActionEmitter();
  const { logger } = createActionLogger();
  const { tracer } = createActionTracer();
  const context = createActionContext({
    actor: options.actor ?? userActor,
    auth: options.auth ?? authenticatedAuth(),
    clock: { now: () => new Date("2026-05-06T12:00:00.000Z") },
    emit,
    intent,
    logger,
    request: createActionRequest(intent, { receivedAt: "2026-05-06T12:00:00.000Z" }),
    tracer,
  });

  return Effect.runPromiseExit(provideActionContext(invokeAction(action, intent), context));
};

describe("pantry.item.consume", () => {
  test("uses semantic consumed or discarded reason while preserving normalized household scope", async () => {
    let persisted: ConsumePantryItemByNameInput | undefined;
    const exit = await invokeConsumeExit(
      { name: "  Whole   Milk  ", reason: "used", source: "cli", interactionId: "interaction-use" },
      async (input) => {
        persisted = input;
        return {
          consumed: true,
          item: {
            id: "item-1",
            householdId: input.householdId,
            name: "Whole Milk",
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
        };
      },
    );

    expect(exit._tag).toBe("Success");
    expect(persisted).toMatchObject({
      householdId: "hh-1",
      normalizedName: "whole milk",
      reason: "used",
      source: "cli",
      correlationId: "corr-consume",
      interactionId: "interaction-use",
    });
    if (exit._tag === "Success") {
      expect(exit.value).toMatchObject({
        consumed: true,
        item: { name: "Whole Milk", normalizedName: "whole milk" },
        provenance: { actionName: "pantry.item.consume", householdId: "hh-1" },
      });
    }
  });

  test("reports no matching item without pretending success", async () => {
    const exit = await invokeConsumeExit(
      { name: "mystery sauce", reason: "discarded", source: "cli" },
      async () => ({ consumed: false, item: null }),
    );

    expect(exit._tag).toBe("Success");
    if (exit._tag === "Success") {
      expect(exit.value).toMatchObject({ consumed: false, item: null });
    }
  });

  test("fails closed for anonymous actors before persistence", async () => {
    let called = false;
    const exit = await invokeConsumeExit(
      defaultInput,
      async () => {
        called = true;
        return { consumed: false, item: null };
      },
      {
        actor: anonymousActor,
        auth: { authenticated: false, claims: {} },
      },
    );

    expect(called).toBe(false);
    expect(exit._tag).toBe("Failure");
    if (exit._tag === "Failure") {
      expect(Option.getOrUndefined(Cause.failureOption(exit.cause))).toMatchObject({
        problem: {
          category: "auth",
          code: "auth.unauthenticated",
        },
      });
    }
  });

  test("fails closed when household context is absent before persistence", async () => {
    let called = false;
    const exit = await invokeConsumeExit(
      defaultInput,
      async () => {
        called = true;
        return { consumed: false, item: null };
      },
      {
        auth: authenticatedAuth({ household: undefined }),
      },
    );

    expect(called).toBe(false);
    expect(exit._tag).toBe("Failure");
    if (exit._tag === "Failure") {
      expect(Option.getOrUndefined(Cause.failureOption(exit.cause))).toMatchObject({
        problem: {
          code: "auth.missing_household_context",
        },
      });
    }
  });

  test("fails unauthorized household roles before persistence", async () => {
    let called = false;
    const exit = await invokeConsumeExit(
      defaultInput,
      async () => {
        called = true;
        return { consumed: false, item: null };
      },
      {
        auth: authenticatedAuth({ household: { householdId: "hh-1", role: "viewer" } }),
      },
    );

    expect(called).toBe(false);
    expect(exit._tag).toBe("Failure");
    if (exit._tag === "Failure") {
      expect(Option.getOrUndefined(Cause.failureOption(exit.cause))).toMatchObject({
        problem: {
          category: "authorization",
          code: "pantry.item_consume.unauthorized_role",
          metadata: { role: "viewer" },
        },
      });
    }
  });

  test("rejects invalid reason with the repo problem style before persistence", async () => {
    let called = false;
    const exit = await invokeConsumeExit(
      { name: "Milk", reason: "removed" as never, source: "cli" },
      async () => {
        called = true;
        return { consumed: false, item: null };
      },
    );

    expect(called).toBe(false);
    expect(exit._tag).toBe("Failure");
    if (exit._tag === "Failure") {
      expect(Option.getOrUndefined(Cause.failureOption(exit.cause))).toMatchObject({
        problem: {
          category: "input",
          code: "pantry.item_consume.invalid_input",
          issues: [{ code: "invalid_value", path: ["reason"], source: "body" }],
        },
      });
    }
  });
});
