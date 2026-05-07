import { describe, expect, test } from "bun:test";
import { Cause, Effect, Option } from "effect";

import { createActionIntent } from "@repo/action-intent/contracts/create-action-intent";
import type { Actor } from "@repo/auth/contracts/actor";
import type { AuthContext } from "@repo/auth/contracts/auth-context";
import { createActionContext } from "@repo/runtime/actions/create-action-context";
import { provideActionContext } from "@repo/runtime/actions/get-action-context";
import { invokeAction } from "@repo/runtime/actions/invoke-action";
import { createActionEmitter } from "@repo/runtime/services/create-action-emitter";
import { createActionLogger } from "@repo/runtime/services/create-action-logger";
import { createActionRequest } from "@repo/runtime/services/create-action-request";
import { createActionTracer } from "@repo/runtime/services/create-action-tracer";
import { createPantryItemCreateAction } from "@repo/pantry/actions/pantry-item-create";

import type { PantryItemCreateInput } from "@repo/pantry/contracts/pantry-item-create-input";

const defaultInput: PantryItemCreateInput = {
  name: "Milk",
  confidence: 1,
  source: "manual",
};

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

const createInvocation = (
  auth: AuthContext,
  actor: Actor = userActor,
  idempotencyKey = "idem-create",
  input: PantryItemCreateInput = defaultInput,
) => {
  const action = createPantryItemCreateAction({
    store: {
      createIdempotent: async (input) => ({
        row: {
          id: "item-1",
          householdId: input.householdId,
          name: input.name,
          normalizedName: input.normalizedName,
          category: input.category ?? null,
          quantityEstimate: input.quantityEstimate ?? null,
          confidence: input.confidence,
          source: input.source,
          eventTime: input.eventTime,
          insertedAt: new Date("2026-05-05T12:00:00.000Z"),
          correlationId: input.correlationId,
          interactionId: input.interactionId ?? null,
          estimatedExpirationAt: input.estimatedExpirationAt ?? null,
          removedAt: null,
          removedSource: null,
          removedCorrelationId: null,
          removedInteractionId: null,
        },
        replayed: false,
      }),
    },
  });
  const intent = createActionIntent({
    name: "pantry.item.create",
    input,
    mode: "invoke",
    surface: "test",
    source: "packages/pantry/tests/pantry-item-create.test.ts",
    idempotencyKey,
    correlationId: "corr-create",
    requestedAt: "2026-05-05T12:00:00.000Z",
  });
  const { emit } = createActionEmitter();
  const { logger } = createActionLogger();
  const { tracer } = createActionTracer();
  const context = createActionContext({
    actor,
    auth,
    clock: {
      now: () => new Date("2026-05-05T12:00:00.000Z"),
    },
    emit,
    intent,
    logger,
    request: createActionRequest(intent, {
      receivedAt: "2026-05-05T12:00:00.000Z",
    }),
    tracer,
  });

  return provideActionContext(invokeAction(action, intent), context);
};

const invokeCreateExit = (auth: AuthContext, actor?: Actor) =>
  Effect.runPromiseExit(createInvocation(auth, actor));

const invokeCreate = (auth: AuthContext, idempotencyKey?: string) =>
  Effect.runPromise(createInvocation(auth, userActor, idempotencyKey));

const invokeCreateWithInputExit = (input: PantryItemCreateInput) =>
  Effect.runPromiseExit(createInvocation(authenticatedAuth(), userActor, "idem-invalid", input));

const expectInputProblemIssues = (
  exit: Awaited<ReturnType<typeof invokeCreateWithInputExit>>,
  issues: readonly unknown[],
) => {
  expect(exit._tag).toBe("Failure");

  if (exit._tag === "Failure") {
    expect(Option.getOrUndefined(Cause.failureOption(exit.cause))).toMatchObject({
      problem: {
        category: "input",
        code: "pantry.item_create.invalid_input",
        issues,
      },
    });
  }
};

describe("pantry.item.create authorization", () => {
  test("allows owner and member household roles", async () => {
    for (const role of ["owner", "member"]) {
      const result = await invokeCreate(
        authenticatedAuth({
          household: {
            householdId: `hh-${role}`,
            role,
          },
        }),
      );

      expect(result.item.householdId).toBe(`hh-${role}`);
      expect(result.provenance.householdId).toBe(`hh-${role}`);
    }
  });

  test("fails closed when household context is absent", async () => {
    const exit = await invokeCreateExit(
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

  test("fails closed when the household role is unknown", async () => {
    const exit = await invokeCreateExit(
      authenticatedAuth({
        household: {
          householdId: "hh-1",
          role: "admin",
        },
      }),
    );

    expect(exit._tag).toBe("Failure");

    if (exit._tag === "Failure") {
      expect(Option.getOrUndefined(Cause.failureOption(exit.cause))).toMatchObject({
        problem: {
          code: "pantry.item_create.unauthorized_role",
        },
      });
    }
  });

  test("requires an authenticated actor", async () => {
    const exit = await invokeCreateExit(
      authenticatedAuth({
        authenticated: false,
      }),
      {
        id: "anonymous",
        kind: "anonymous",
      },
    );

    expect(exit._tag).toBe("Failure");

    if (exit._tag === "Failure") {
      expect(Option.getOrUndefined(Cause.failureOption(exit.cause))).toMatchObject({
        problem: {
          code: "auth.unauthenticated",
        },
      });
    }
  });

  test("reports the runtime-local scoped idempotency boundary", async () => {
    const result = await invokeCreate(authenticatedAuth(), "idem-scoped");

    expect(result.provenance.idempotency).toEqual({
      key: "idem-scoped",
      replayed: false,
      persistence: "runtime-local",
      scope: {
        actionName: "pantry.item.create",
        actorId: "user-1",
        householdId: "hh-1",
      },
    });
  });

  test("fails with a typed input problem when required fields are missing", async () => {
    const exit = await invokeCreateWithInputExit({
      confidence: 1,
      source: "manual",
    } as PantryItemCreateInput);

    expect(exit._tag).toBe("Failure");

    if (exit._tag === "Failure") {
      expect(Option.getOrUndefined(Cause.failureOption(exit.cause))).toMatchObject({
        problem: {
          category: "input",
          code: "pantry.item_create.invalid_input",
          issues: [
            {
              code: "missing_required_field",
              path: ["name"],
              source: "body",
            },
          ],
        },
      });
    }
  });
});

describe("pantry.item.create input validation", () => {
  test("derives category shelf-life freshness from a purchase event date", async () => {
    const result = await Effect.runPromise(
      createInvocation(authenticatedAuth(), userActor, "idem-freshness", {
        name: "Spinach",
        category: "produce.leafy",
        quantityEstimate: "1 bag",
        confidence: 1,
        source: "cli",
        eventTime: "2026-05-01T00:00:00.000Z",
      }),
    );

    expect(result.item.category).toBe("produce.leafy");
    expect(result.item.quantityEstimate).toBe("1 bag");
    expect(result.item.estimatedExpirationAt).toBe("2026-05-06T00:00:00.000Z");
  });

  test("leaves freshness unknown when category/date are insufficient", async () => {
    const result = await Effect.runPromise(
      createInvocation(authenticatedAuth(), userActor, "idem-unknown-freshness", {
        name: "Soy sauce",
        confidence: 1,
        source: "cli",
      }),
    );

    expect(result.item.estimatedExpirationAt).toBeNull();
  });

  test("fails with a typed input problem when confidence is outside the valid range", async () => {
    const exit = await invokeCreateWithInputExit({
      ...defaultInput,
      confidence: 1.1,
    });

    expectInputProblemIssues(exit, [
      {
        code: "out_of_range",
        expected: "0 <= confidence <= 1",
        path: ["confidence"],
        received: "1.1",
        source: "body",
      },
    ]);
  });

  test("fails with typed input problems when source is missing or blank", async () => {
    const cases = [
      {
        input: {
          name: "Milk",
          confidence: 1,
        } as unknown as PantryItemCreateInput,
        issue: {
          code: "missing_required_field",
          expected: "string",
          path: ["source"],
          source: "body",
        },
      },
      {
        input: {
          ...defaultInput,
          source: " \t ",
        },
        issue: {
          code: "blank",
          expected: "non-empty string",
          path: ["source"],
          source: "body",
        },
      },
    ];

    for (const { input, issue } of cases) {
      const exit = await invokeCreateWithInputExit(input);

      expectInputProblemIssues(exit, [issue]);
    }
  });

  test("fails with typed input problems when optional text fields are not strings", async () => {
    const exit = await invokeCreateWithInputExit({
      ...defaultInput,
      category: 42,
      quantityEstimate: false,
    } as unknown as PantryItemCreateInput);

    expectInputProblemIssues(exit, [
      {
        code: "invalid_type",
        expected: "string",
        path: ["category"],
        received: "number",
        source: "body",
      },
      {
        code: "invalid_type",
        expected: "string",
        path: ["quantityEstimate"],
        received: "boolean",
        source: "body",
      },
    ]);
  });
});
