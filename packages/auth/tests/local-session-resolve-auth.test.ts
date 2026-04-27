import { describe, expect, test } from "bun:test";
import { Effect } from "effect";

import { createLocalSessionResolveAuth } from "@repo/auth/adapters/create-local-session-resolve-auth";
import { createTransportRequest } from "@repo/transport/contracts/create-transport-request";

import type { LocalSessionRow } from "@repo/auth/adapters/create-local-session-resolve-auth";

const makeRequest = () =>
  createTransportRequest({
    method: "GET",
    path: "/session/whoami",
    context: { source: "apps/cli", surface: "cli" },
  });

const makeRow = (overrides: Partial<LocalSessionRow> = {}): LocalSessionRow => ({
  sessionId: "ses-1",
  userId: "user-1",
  displayName: "Alice",
  householdId: "hh-1",
  householdName: "The Smiths",
  role: "member",
  activeAt: new Date("2026-04-27T00:00:00Z"),
  ...overrides,
});

describe("local session resolve auth", () => {
  test("resolves authenticated user with household context from active session", async () => {
    const row = makeRow();
    const resolver = createLocalSessionResolveAuth({
      findActiveSession: () => Effect.succeed(row),
    });

    const result = await Effect.runPromise(resolver.resolve({ request: makeRequest() }));

    expect(result).toEqual({
      actor: {
        id: "user-1",
        kind: "user",
        subject: { id: "user-1", kind: "user" },
      },
      auth: {
        authenticated: true,
        claims: {},
        provider: "local-session",
        session: { id: "ses-1", issuedAt: "2026-04-27T00:00:00.000Z" },
        subject: { id: "user-1", kind: "user" },
        household: { householdId: "hh-1", role: "member" },
      },
    });
  });

  test("resolves anonymous when no active session exists", async () => {
    const resolver = createLocalSessionResolveAuth({
      findActiveSession: () => Effect.succeed(undefined),
    });

    const result = await Effect.runPromise(resolver.resolve({ request: makeRequest() }));

    expect(result).toEqual({
      actor: { id: "anonymous", kind: "anonymous" },
      auth: { authenticated: false, claims: {}, provider: "local-session" },
    });
  });

  test("propagates findActiveSession errors instead of hiding them as anonymous", async () => {
    const resolver = createLocalSessionResolveAuth({
      findActiveSession: () => Effect.fail(new Error("db down")),
    });

    const result = await Effect.runPromiseExit(resolver.resolve({ request: makeRequest() }));

    expect(result._tag).toBe("Failure");
  });
});
