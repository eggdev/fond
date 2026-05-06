import { describe, expect, test } from "bun:test";
import { Effect } from "effect";

import { createDevResolveAuth } from "@repo/auth/adapters/create-dev-resolve-auth";
import { createTransportRequest } from "@repo/transport/contracts/create-transport-request";

describe("dev auth adapter", () => {
  test("resolves anonymous requests when no identity headers are present", async () => {
    const resolver = createDevResolveAuth();
    const request = createTransportRequest({
      method: "GET",
      path: "/session/whoami",
      context: {
        source: "apps/api/http",
        surface: "api",
      },
    });

    const result = await Effect.runPromise(
      resolver.resolve({
        request,
      }),
    );

    expect(result).toEqual({
      actor: {
        id: "anonymous",
        kind: "anonymous",
      },
      auth: {
        authenticated: false,
        claims: {},
        provider: "dev",
      },
    });
  });

  test("resolves authenticated user requests from dev headers", async () => {
    const resolver = createDevResolveAuth();
    const request = createTransportRequest({
      method: "GET",
      path: "/session/whoami",
      headers: {
        "x-fond-user-id": "user-42",
        "x-fond-session-id": "session-42",
        "x-fond-auth-provider": "dev-header",
        "x-fond-auth-claims": '{"role":"admin"}',
      },
      context: {
        source: "apps/api/http",
        surface: "api",
        receivedAt: "2026-04-23T00:00:00.000Z",
      },
    });

    const result = await Effect.runPromise(
      resolver.resolve({
        request,
      }),
    );

    expect(result).toEqual({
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
        provider: "dev-header",
        session: {
          id: "session-42",
          issuedAt: "2026-04-23T00:00:00.000Z",
        },
        subject: {
          id: "user-42",
          kind: "user",
        },
      },
    });
  });

  test("resolves household context from dev headers", async () => {
    const resolver = createDevResolveAuth();
    const request = createTransportRequest({
      method: "POST",
      path: "/pantry/items",
      headers: {
        "x-fond-user-id": "user-42",
        "x-fond-household-id": "hh-42",
        "x-fond-household-role": "member",
      },
      context: {
        source: "apps/api/http",
        surface: "api",
      },
    });

    const result = await Effect.runPromise(
      resolver.resolve({
        request,
      }),
    );

    expect(result.auth.household).toEqual({
      householdId: "hh-42",
      role: "member",
    });
  });

  test("resolves service actors and on-behalf-of metadata from dev headers", async () => {
    const resolver = createDevResolveAuth();
    const request = createTransportRequest({
      method: "POST",
      path: "/session/whoami",
      headers: {
        "x-fond-service-id": "svc-bot",
        "x-fond-on-behalf-of-subject-id": "user-7",
        "x-fond-on-behalf-of-subject-kind": "user",
      },
      context: {
        source: "apps/api/http",
        surface: "api",
      },
    });

    const result = await Effect.runPromise(
      resolver.resolve({
        request,
      }),
    );

    expect(result).toEqual({
      actor: {
        id: "svc-bot",
        kind: "service",
        subject: {
          id: "svc-bot",
          kind: "service",
        },
      },
      auth: {
        authenticated: true,
        claims: {},
        onBehalfOf: {
          id: "user-7",
          kind: "user",
        },
        provider: "dev",
        subject: {
          id: "svc-bot",
          kind: "service",
        },
      },
    });
  });
});
