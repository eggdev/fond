import { describe, expect, test } from "bun:test";
import { Effect } from "effect";

import { createActionIntent } from "@repo/action-intent/contracts/create-action-intent";
import type { ActionContext } from "@repo/runtime/contracts/action-context";
import { createActionContext } from "@repo/runtime/actions/create-action-context";
import { defineAction } from "@repo/runtime/actions/define-action";
import { getActionContext, provideActionContext } from "@repo/runtime/actions/get-action-context";
import { invokeAction } from "@repo/runtime/actions/invoke-action";
import { ActionKernelError } from "@repo/runtime/errors/action-kernel-error";
import { createActionEmitter } from "@repo/runtime/services/create-action-emitter";
import { createActionLogger } from "@repo/runtime/services/create-action-logger";
import { createActionRequest } from "@repo/runtime/services/create-action-request";
import { createActionTracer } from "@repo/runtime/services/create-action-tracer";

const makeBaseContext = <
  CapabilityNames extends string = never,
  Transactional extends boolean = false,
  Tx = never,
>(
  overrides: Partial<ActionContext<CapabilityNames, Transactional, Tx>> = {},
): ActionContext<CapabilityNames, Transactional, Tx> =>
  ({
    actor: {
      id: "actor-1",
      kind: "user",
      subject: {
        id: "user-1",
        kind: "user",
      },
    },
    auth: {
      authenticated: true,
      claims: {},
      session: {
        id: "session-1",
        issuedAt: "2026-04-22T00:00:00.000Z",
      },
      subject: {
        id: "user-1",
        kind: "user",
      },
    },
    request: {
      id: "request-1",
      correlationId: "correlation-1",
      surface: "test",
      source: "runtime-kernel.test",
      receivedAt: "2026-04-22T00:00:00.000Z",
    },
    logger: {
      debug: () => undefined,
      error: () => undefined,
      info: () => undefined,
      warn: () => undefined,
    },
    tracer: {
      span: (_name, effect) => effect,
    },
    clock: {
      now: () => new Date("2026-04-22T00:00:00.000Z"),
    },
    idempotency: {
      key: "idem-1",
      replayed: false,
    },
    emit: () => Effect.void,
    capabilities: {},
    ...overrides,
  }) as ActionContext<CapabilityNames, Transactional, Tx>;

describe("runtime kernel", () => {
  test("defineAction preserves metadata", () => {
    const action = defineAction({
      name: "projects.rename",
      kind: "atomic",
      visibility: "public",
      transactional: false,
      capabilities: [],
      input: {
        projectId: "project-1",
      },
      output: {
        ok: true,
      },
      handler: (_input: { readonly projectId: string }) => Effect.succeed({ ok: true }),
    });

    expect(action.name).toBe("projects.rename");
    expect(action.kind).toBe("atomic");
    expect(action.visibility).toBe("public");
    expect(action.transactional).toBe(false);
  });

  test("invokeAction allows handlers to read ActionContext from the Effect environment", async () => {
    const { emit, events } = createActionEmitter();
    const { entries, logger } = createActionLogger();
    const { spans, tracer } = createActionTracer();

    const action = defineAction({
      name: "projects.rename",
      kind: "atomic",
      visibility: "public",
      transactional: false,
      capabilities: ["audit"] as const,
      input: {
        projectId: "project-1",
      },
      output: {
        actorId: "actor-1",
        projectId: "project-1",
        surface: "test",
      },
      handler: (input: { readonly projectId: string }) =>
        Effect.gen(function* () {
          const context = yield* getActionContext<"audit", false>();

          yield* context.emit({
            name: "projects.renamed",
            occurredAt: context.clock.now().toISOString(),
            payload: {
              projectId: input.projectId,
            },
          });

          return {
            actorId: context.actor.id,
            projectId: input.projectId,
            surface: context.request.surface,
          };
        }),
    });

    const intent = createActionIntent({
      name: "projects.rename",
      input: {
        projectId: "project-9",
      },
      mode: "invoke",
      surface: "test",
      source: "runtime-kernel.test",
      idempotencyKey: "idem-1",
    });

    const context = createActionContext<"audit">({
      actor: {
        id: "actor-1",
        kind: "user",
        subject: {
          id: "user-1",
          kind: "user",
        },
      },
      auth: {
        authenticated: true,
        claims: {},
        session: {
          id: "session-1",
          issuedAt: "2026-04-22T00:00:00.000Z",
        },
        subject: {
          id: "user-1",
          kind: "user",
        },
      },
      capabilities: {
        audit: {
          sink: "memory",
        },
      },
      clock: {
        now: () => new Date("2026-04-22T00:00:00.000Z"),
      },
      emit,
      intent,
      logger,
      request: createActionRequest(intent, {
        receivedAt: "2026-04-22T00:00:00.000Z",
      }),
      tracer,
    });

    const result = await Effect.runPromise(
      provideActionContext(invokeAction(action, intent), context),
    );

    expect(result).toEqual({
      actorId: "actor-1",
      projectId: "project-9",
      surface: "test",
    });
    expect(context.request.id).toBe("projects.rename:idem-1");
    expect(context.request.correlationId).toBe("idem-1");
    expect(events).toEqual([
      {
        name: "projects.renamed",
        occurredAt: "2026-04-22T00:00:00.000Z",
        payload: {
          projectId: "project-9",
        },
      },
    ]);
    expect(spans).toHaveLength(1);
    expect(spans[0]).toMatchObject({
      name: "projects.rename",
      attributes: {
        "action.kind": "atomic",
        "action.visibility": "public",
        "request.correlation_id": "idem-1",
        "request.id": "projects.rename:idem-1",
        "request.surface": "test",
      },
      status: "succeeded",
    });
    expect(spans[0]?.durationMs).toBeGreaterThanOrEqual(0);
    expect(spans[0]?.startedAt).toEqual(expect.any(String));
    expect(spans[0]?.endedAt).toEqual(expect.any(String));
    expect(entries.map((entry) => entry.message)).toEqual([
      "action.invoke.started",
      "action.invoke.succeeded",
    ]);
  });

  test("invokeAction does not write raw idempotency keys to structured logs", async () => {
    const { entries, logger } = createActionLogger();
    const action = defineAction({
      name: "projects.rename",
      kind: "atomic",
      visibility: "public",
      transactional: false,
      capabilities: [] as const,
      input: { projectId: "project-1" },
      output: { ok: true },
      handler: (_input: { readonly projectId: string }) => Effect.succeed({ ok: true }),
    });
    const intent = createActionIntent({
      name: "projects.rename",
      input: { projectId: "project-1" },
      mode: "invoke",
      surface: "test",
      source: "runtime-kernel.test",
      idempotencyKey: "raw-secret-idempotency-key",
    });

    await Effect.runPromise(
      provideActionContext(
        invokeAction(action, intent),
        makeBaseContext({
          idempotency: {
            key: "raw-secret-idempotency-key",
            replayed: false,
          },
          logger,
        }),
      ),
    );

    expect(JSON.stringify(entries)).not.toContain("raw-secret-idempotency-key");
  });

  test("invokeAction fails when a transactional action has no tx in context", async () => {
    const action = defineAction({
      name: "billing.charge",
      kind: "atomic",
      visibility: "internal",
      transactional: true as const,
      capabilities: [] as const,
      input: {
        invoiceId: "invoice-1",
      },
      output: {
        ok: true,
      },
      handler: (_input: { readonly invoiceId: string }) => Effect.succeed({ ok: true }),
    });

    const intent = createActionIntent({
      name: "billing.charge",
      input: {
        invoiceId: "invoice-2",
      },
      mode: "invoke",
      surface: "test",
      source: "runtime-kernel.test",
      idempotencyKey: "idem-2",
    });

    const exit = await Effect.runPromiseExit(
      provideActionContext(
        invokeAction(action, intent),
        makeBaseContext({
          idempotency: {
            key: "idem-2",
            replayed: false,
          },
        }) as ActionContext<never, true, unknown>,
      ),
    );

    expect(exit._tag).toBe("Failure");

    if (exit._tag === "Failure") {
      const failure = Effect.runSync(
        Effect.flip(Effect.failCause(exit.cause)),
      ) as ActionKernelError;
      expect(failure).toBeInstanceOf(ActionKernelError);
      expect(failure.reason).toBe("missing-transaction");
    }
  });

  test("invokeAction fails when a declared capability is missing from context", async () => {
    const action = defineAction({
      name: "projects.archive",
      kind: "atomic",
      visibility: "public",
      transactional: false,
      capabilities: ["notifications"] as const,
      input: {
        projectId: "project-1",
      },
      output: {
        ok: true,
      },
      handler: (_input: { readonly projectId: string }) => Effect.succeed({ ok: true }),
    });

    const intent = createActionIntent({
      name: "projects.archive",
      input: {
        projectId: "project-1",
      },
      mode: "invoke",
      surface: "test",
      source: "runtime-kernel.test",
      idempotencyKey: "idem-3",
    });

    const exit = await Effect.runPromiseExit(
      provideActionContext(
        invokeAction(action, intent),
        makeBaseContext({
          idempotency: {
            key: "idem-3",
            replayed: false,
          },
        }),
      ),
    );

    expect(exit._tag).toBe("Failure");

    if (exit._tag === "Failure") {
      const failure = Effect.runSync(
        Effect.flip(Effect.failCause(exit.cause)),
      ) as ActionKernelError;
      expect(failure).toBeInstanceOf(ActionKernelError);
      expect(failure.reason).toBe("missing-capability");
    }
  });

  test("invokeAction fails when the provided context idempotency key drifts from the intent", async () => {
    const action = defineAction({
      name: "projects.rename",
      kind: "atomic",
      visibility: "public",
      transactional: false,
      capabilities: [] as const,
      input: {
        projectId: "project-1",
      },
      output: {
        ok: true,
      },
      handler: (_input: { readonly projectId: string }) => Effect.succeed({ ok: true }),
    });

    const intent = createActionIntent({
      name: "projects.rename",
      input: {
        projectId: "project-1",
      },
      mode: "invoke",
      surface: "test",
      source: "runtime-kernel.test",
      idempotencyKey: "idem-4",
    });

    const exit = await Effect.runPromiseExit(
      provideActionContext(
        invokeAction(action, intent),
        makeBaseContext({
          idempotency: {
            key: "wrong-key",
            replayed: false,
          },
        }),
      ),
    );

    expect(exit._tag).toBe("Failure");

    if (exit._tag === "Failure") {
      const failure = Effect.runSync(
        Effect.flip(Effect.failCause(exit.cause)),
      ) as ActionKernelError;
      expect(failure).toBeInstanceOf(ActionKernelError);
      expect(failure.reason).toBe("idempotency-mismatch");
    }
  });
});
