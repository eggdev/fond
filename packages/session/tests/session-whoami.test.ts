import { describe, expect, test } from "bun:test";
import { Effect } from "effect";

import { createActionIntent } from "@repo/action-intent/contracts/create-action-intent";
import { createActionContext } from "@repo/runtime/actions/create-action-context";
import { provideActionContext } from "@repo/runtime/actions/get-action-context";
import { invokeAction } from "@repo/runtime/actions/invoke-action";
import { createActionEmitter } from "@repo/runtime/services/create-action-emitter";
import { createActionLogger } from "@repo/runtime/services/create-action-logger";
import { createActionRequest } from "@repo/runtime/services/create-action-request";
import { createActionTracer } from "@repo/runtime/services/create-action-tracer";
import { sessionWhoami } from "@repo/session/actions/session-whoami";

describe("session.whoami", () => {
  test("returns the current authenticated actor and auth view", async () => {
    const intent = createActionIntent({
      name: "session.whoami",
      input: {},
      mode: "invoke",
      surface: "api",
      source: "packages/session/tests/session-whoami.test",
      idempotencyKey: "idem-session-user",
    });
    const { emit } = createActionEmitter();
    const { logger } = createActionLogger();
    const { tracer } = createActionTracer();

    const context = createActionContext({
      actor: {
        id: "user-42",
        kind: "user",
        subject: {
          id: "user-42",
          kind: "user",
        },
      },
      auth: {
        authenticated: true,
        claims: {
          role: "admin",
        },
        session: {
          id: "session-42",
          issuedAt: "2026-04-23T00:00:00.000Z",
        },
        subject: {
          id: "user-42",
          kind: "user",
        },
      },
      clock: {
        now: () => new Date("2026-04-23T00:00:00.000Z"),
      },
      emit,
      intent,
      logger,
      request: createActionRequest(intent, {
        receivedAt: "2026-04-23T00:00:00.000Z",
      }),
      tracer,
    });

    const result = await Effect.runPromise(
      provideActionContext(invokeAction(sessionWhoami, intent), context),
    );

    expect(result).toEqual({
      authenticated: true,
      actor: {
        id: "user-42",
        kind: "user",
        subject: {
          id: "user-42",
          kind: "user",
        },
      },
      claims: {
        role: "admin",
      },
      session: {
        id: "session-42",
        issuedAt: "2026-04-23T00:00:00.000Z",
      },
      subject: {
        id: "user-42",
        kind: "user",
      },
    });
  });

  test("returns household context when present", async () => {
    const intent = createActionIntent({
      name: "session.whoami",
      input: {},
      mode: "invoke",
      surface: "api",
      source: "packages/session/tests/session-whoami.test",
      idempotencyKey: "idem-session-household",
    });
    const { emit } = createActionEmitter();
    const { logger } = createActionLogger();
    const { tracer } = createActionTracer();

    const context = createActionContext({
      actor: {
        id: "user-42",
        kind: "user",
        subject: {
          id: "user-42",
          kind: "user",
        },
      },
      auth: {
        authenticated: true,
        claims: {},
        household: {
          householdId: "hh-99",
          role: "admin",
        },
        session: {
          id: "session-42",
          issuedAt: "2026-04-23T00:00:00.000Z",
        },
        subject: {
          id: "user-42",
          kind: "user",
        },
      },
      clock: {
        now: () => new Date("2026-04-23T00:00:00.000Z"),
      },
      emit,
      intent,
      logger,
      request: createActionRequest(intent, {
        receivedAt: "2026-04-23T00:00:00.000Z",
      }),
      tracer,
    });

    const result = await Effect.runPromise(
      provideActionContext(invokeAction(sessionWhoami, intent), context),
    );

    expect(result).toEqual({
      authenticated: true,
      actor: {
        id: "user-42",
        kind: "user",
        subject: {
          id: "user-42",
          kind: "user",
        },
      },
      claims: {},
      household: {
        householdId: "hh-99",
        role: "admin",
      },
      session: {
        id: "session-42",
        issuedAt: "2026-04-23T00:00:00.000Z",
      },
      subject: {
        id: "user-42",
        kind: "user",
      },
    });
  });

  test("omits household from result when not in auth context", async () => {
    const intent = createActionIntent({
      name: "session.whoami",
      input: {},
      mode: "invoke",
      surface: "api",
      source: "packages/session/tests/session-whoami.test",
      idempotencyKey: "idem-session-no-household",
    });
    const { emit } = createActionEmitter();
    const { logger } = createActionLogger();
    const { tracer } = createActionTracer();

    const context = createActionContext({
      actor: {
        id: "user-42",
        kind: "user",
        subject: {
          id: "user-42",
          kind: "user",
        },
      },
      auth: {
        authenticated: true,
        claims: {},
        subject: {
          id: "user-42",
          kind: "user",
        },
      },
      clock: {
        now: () => new Date("2026-04-23T00:00:00.000Z"),
      },
      emit,
      intent,
      logger,
      request: createActionRequest(intent, {
        receivedAt: "2026-04-23T00:00:00.000Z",
      }),
      tracer,
    });

    const result = await Effect.runPromise(
      provideActionContext(invokeAction(sessionWhoami, intent), context),
    );

    expect(result).not.toHaveProperty("household");
    expect(result).toEqual({
      authenticated: true,
      actor: {
        id: "user-42",
        kind: "user",
        subject: {
          id: "user-42",
          kind: "user",
        },
      },
      claims: {},
      subject: {
        id: "user-42",
        kind: "user",
      },
    });
  });

  test("returns anonymous state without inventing a session", async () => {
    const intent = createActionIntent({
      name: "session.whoami",
      input: {},
      mode: "invoke",
      surface: "api",
      source: "packages/session/tests/session-whoami.test",
      idempotencyKey: "idem-session-anon",
    });
    const { emit } = createActionEmitter();
    const { logger } = createActionLogger();
    const { tracer } = createActionTracer();

    const context = createActionContext({
      actor: {
        id: "anonymous",
        kind: "anonymous",
      },
      auth: {
        authenticated: false,
        claims: {},
      },
      clock: {
        now: () => new Date("2026-04-23T00:00:00.000Z"),
      },
      emit,
      intent,
      logger,
      request: createActionRequest(intent, {
        receivedAt: "2026-04-23T00:00:00.000Z",
      }),
      tracer,
    });

    const result = await Effect.runPromise(
      provideActionContext(invokeAction(sessionWhoami, intent), context),
    );

    expect(result).toEqual({
      authenticated: false,
      actor: {
        id: "anonymous",
        kind: "anonymous",
      },
      claims: {},
    });
  });
});
