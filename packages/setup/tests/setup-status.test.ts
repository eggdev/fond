import { describe, expect, test } from "bun:test";
import { Effect } from "effect";

import { createSetupStatusAction } from "@repo/setup/actions/setup-status";
import { createActionContext } from "@repo/runtime/actions/create-action-context";
import { provideActionContext } from "@repo/runtime/actions/get-action-context";
import { invokeAction } from "@repo/runtime/actions/invoke-action";
import { createActionIntent } from "@repo/action-intent/contracts/create-action-intent";

const run = async (authenticated: boolean) => {
  const action = createSetupStatusAction({
    loadStatus: async () => ({
      user: { id: "user-1", email: "brendan@eggers.dev", displayName: "Brendan Eggers" },
      pantries: [{ id: "pantry-1", name: "Home Pantry" }],
      recipes: [{ id: "recipe-1", name: "Soy-Garlic Salmon Bowl" }],
    }),
  });
  const intent = createActionIntent({
    name: action.name,
    input: {},
    mode: "invoke",
    surface: "cli",
    source: "test",
    idempotencyKey: "status-test",
    correlationId: "corr",
    requestedAt: new Date().toISOString(),
  });
  const context = createActionContext({
    actor: authenticated ? { id: "user-1", kind: "user" } : { id: "anonymous", kind: "anonymous" },
    auth: authenticated
      ? {
          authenticated: true,
          claims: {},
          provider: "test",
          household: { householdId: "household-1", role: "owner" },
        }
      : { authenticated: false, claims: {}, provider: "test" },
    clock: { now: () => new Date("2026-05-07T00:00:00.000Z") },
    emit: () => Effect.void,
    intent,
    logger: { debug: () => {}, info: () => {}, warn: () => {}, error: () => {} },
    request: {
      id: "req",
      correlationId: "corr",
      surface: "cli",
      source: "test",
      receivedAt: intent.requestedAt,
    },
    tracer: { span: (_name, effect) => effect },
  });
  return Effect.runPromise(provideActionContext(invokeAction(action, intent), context));
};

describe("setup.status", () => {
  test("returns not bootstrapped instead of anonymous success without a local session", async () => {
    await expect(run(false)).resolves.toMatchObject({ bootstrapped: false });
  });
  test("shows selected household pantries and recipes for active local session", async () => {
    await expect(run(true)).resolves.toMatchObject({
      bootstrapped: true,
      pantries: [{ name: "Home Pantry" }],
      recipes: [{ name: "Soy-Garlic Salmon Bowl" }],
    });
  });
});
