import { describe, expect, test } from "bun:test";
import { Effect } from "effect";

import type { ApiAdapterOptions } from "@/contracts/api-adapter-options";
import { createHonoApiApp } from "@/http/create-hono-api-app";
import { createMemoryStructuredLogger } from "@repo/observability/services/create-memory-structured-logger";
import { createApplicationProblemError } from "@repo/runtime/errors/application-problem-error";
import { createTransportResponse } from "@repo/transport/contracts/create-transport-response";
import { createTransportPathParamsLoader } from "@repo/transport/services/transport-path-params";
import { parseTransportString } from "@repo/transport/services/transport-typed-parser";

const requestApi = (path: string, init?: RequestInit, options?: ApiAdapterOptions) =>
  createHonoApiApp({ allowDevAuth: true, ...options }).request(path, init);

describe("hono api adapter", () => {
  test("maps GET /session/whoami to the session action for anonymous requests", async () => {
    const response = await requestApi("/session/whoami", {
      headers: {
        "x-request-id": "request-anon-1",
      },
    });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      authenticated: false,
      actor: {
        id: "anonymous",
        kind: "anonymous",
      },
      claims: {},
    });
  });

  test("serves through the Hono fetch surface", async () => {
    const app = createHonoApiApp({ allowDevAuth: true });
    const response = await app.fetch(
      new Request("http://localhost/session/whoami", {
        headers: {
          "x-request-id": "request-hono-fetch-1",
        },
      }),
    );

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      authenticated: false,
      actor: {
        id: "anonymous",
        kind: "anonymous",
      },
      claims: {},
    });
  });

  test("passes Hono path params into route input loading", async () => {
    const loadProjectParams = createTransportPathParamsLoader({
      projectId: parseTransportString,
    });
    const app = createHonoApiApp({
      allowDevAuth: true,
      routes: [
        {
          method: "GET",
          path: "/projects/:projectId",
          handle: async (_request, options) =>
            createTransportResponse({
              status: 200,
              body: loadProjectParams(options.pathParams),
            }),
        },
      ],
    });

    const response = await app.request("/projects/project-123");

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      projectId: "project-123",
    });
  });

  test("maps GET /session/whoami to the session action for authenticated requests", async () => {
    const response = await requestApi("/session/whoami", {
      headers: {
        "x-request-id": "request-user-1",
        "x-fond-user-id": "user-55",
        "x-fond-session-id": "session-55",
        "x-fond-auth-claims": '{"role":"member"}',
        "x-received-at": "2026-04-23T00:00:00.000Z",
      },
    });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      authenticated: true,
      actor: {
        id: "user-55",
        kind: "user",
        subject: {
          id: "user-55",
          kind: "user",
        },
      },
      claims: {
        role: "member",
      },
      session: {
        id: "session-55",
        issuedAt: "2026-04-23T00:00:00.000Z",
      },
      subject: {
        id: "user-55",
        kind: "user",
      },
    });
  });

  test("returns 404 for unknown routes", async () => {
    const response = await requestApi("/unknown");

    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({
      type: "urn:fond:problem:api.route_not_found",
      title: "Route not found.",
      status: 404,
      category: "input",
      code: "api.route_not_found",
      detail: "No API route matches GET /unknown.",
      requestId: expect.any(String),
      correlationId: expect.any(String),
      instance: expect.any(String),
      retryable: false,
    });
  });

  test("does not parse request bodies before Hono finds a route", async () => {
    const { entries, logger } = createMemoryStructuredLogger({
      now: () => new Date("2026-04-24T00:00:00.000Z"),
    });

    const response = await requestApi(
      "/unknown",
      {
        body: "{",
        headers: {
          "content-type": "application/json",
        },
        method: "POST",
      },
      { logger },
    );

    expect(response.status).toBe(404);
    expect(await response.json()).toMatchObject({
      type: "urn:fond:problem:api.route_not_found",
      code: "api.route_not_found",
      detail: "No API route matches POST /unknown.",
    });
    expect(entries.map((entry) => entry.message)).toEqual([
      "api.request.started",
      "api.request.not_found",
    ]);
  });

  test("returns a problem response for malformed JSON before route execution", async () => {
    const { entries, logger } = createMemoryStructuredLogger({
      now: () => new Date("2026-04-24T00:00:00.000Z"),
    });
    const app = createHonoApiApp({
      allowDevAuth: true,
      logger,
      routes: [
        {
          method: "POST",
          path: "/json-test",
          handle: async () =>
            createTransportResponse({
              status: 200,
              body: {
                ok: true,
              },
            }),
        },
      ],
    });

    const response = await app.request("/json-test", {
      body: "{",
      headers: {
        "content-type": "application/json",
      },
      method: "POST",
    });

    expect(response.status).toBe(400);
    expect(response.headers.get("content-type")).toBe("application/problem+json");
    expect(await response.json()).toMatchObject({
      type: "urn:fond:problem:transport.body.malformed_json",
      title: "Malformed JSON request body.",
      status: 400,
      category: "input",
      code: "transport.body.malformed_json",
      retryable: false,
      issues: [
        {
          code: "malformed_json",
          message: "Request body is not valid JSON.",
          source: "body",
        },
      ],
    });
    expect(entries.map((entry) => entry.message)).toEqual(["api.request.failed"]);
  });

  test("maps typed auth failures to problem responses and structured logs", async () => {
    const { entries, logger } = createMemoryStructuredLogger({
      now: () => new Date("2026-04-24T00:00:00.000Z"),
    });

    const response = await requestApi(
      "/session/whoami",
      {
        headers: {
          "x-request-id": "request-auth-failure",
        },
      },
      {
        logger,
        resolveAuth: {
          resolve: () =>
            Effect.fail(
              createApplicationProblemError({
                category: "auth",
                code: "auth.unauthenticated",
                title: "Authentication required.",
              }),
            ),
        },
      },
    );

    expect(response.status).toBe(401);
    expect(await response.json()).toMatchObject({
      type: "urn:fond:problem:auth.unauthenticated",
      title: "Authentication required.",
      status: 401,
      category: "auth",
      code: "auth.unauthenticated",
      requestId: "request-auth-failure",
      retryable: false,
    });
    expect(entries.map((entry) => entry.message)).toEqual([
      "api.request.started",
      "api.request.failed",
    ]);
    expect(entries.at(-1)?.details).toMatchObject({
      code: "auth.unauthenticated",
      requestId: "request-auth-failure",
      status: 401,
    });
  });
});
