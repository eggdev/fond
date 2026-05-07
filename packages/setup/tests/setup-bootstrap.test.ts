import { describe, expect, test } from "bun:test";
import { Effect } from "effect";

import { createSetupBootstrapAction } from "@repo/setup/actions/setup-bootstrap";
import { createActionContext } from "@repo/runtime/actions/create-action-context";
import { provideActionContext } from "@repo/runtime/actions/get-action-context";
import { invokeAction } from "@repo/runtime/actions/invoke-action";
import { createActionIntent } from "@repo/action-intent/contracts/create-action-intent";

describe("setup.bootstrap", () => {
  test("creates compact local bootstrap result without requiring hosted auth", async () => {
    const action = createSetupBootstrapAction({
      bootstrap: async () => ({
        user: { id: "user-1", email: "brendan@eggers.dev", displayName: "Brendan Eggers" },
        household: { id: "household-1", name: "Eggers Household", role: "owner" },
        pantry: { id: "pantry-1", name: "Home Pantry" },
        localSession: { id: "session-1", active: true },
      }),
    });
    const intent = createActionIntent({
      name: action.name,
      input: {
        userEmail: "brendan@eggers.dev",
        userName: "Brendan Eggers",
        householdName: "Eggers Household",
        pantryName: "Home Pantry",
      },
      mode: "invoke",
      surface: "cli",
      source: "test",
      idempotencyKey: "setup-test",
      correlationId: "corr",
      requestedAt: new Date().toISOString(),
    });
    const context = createActionContext({
      actor: { id: "anonymous", kind: "anonymous" },
      auth: { authenticated: false, claims: {}, provider: "test" },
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

    const result = await Effect.runPromise(
      provideActionContext(invokeAction(action, intent), context),
    );

    expect(result.user.email).toBe("brendan@eggers.dev");
    expect(result.household.name).toBe("Eggers Household");
    expect(result.pantry.name).toBe("Home Pantry");
    expect(result.localSession.active).toBe(true);
  });
});
