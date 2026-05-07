import { describe, expect, test } from "bun:test";
import { Effect } from "effect";

import { createHonoApiApp } from "@/http/create-hono-api-app";
import { createSetupBootstrapRoute } from "@/routes/setup-bootstrap-route";

const anonymousResolveAuth = {
  resolve: () =>
    Effect.succeed({
      actor: { id: "anonymous", kind: "anonymous" as const },
      auth: { authenticated: false, claims: {}, provider: "test" },
    }),
};

describe("POST /setup/bootstrap", () => {
  test("maps body to setup.bootstrap action", async () => {
    const app = createHonoApiApp({
      routes: [
        createSetupBootstrapRoute({
          action: {
            name: "setup.bootstrap",
            handler: () =>
              Effect.succeed({
                user: { id: "user-1", email: "brendan@eggers.dev", displayName: "Brendan Eggers" },
                household: { id: "household-1", name: "Eggers Household", role: "owner" },
                pantry: { id: "pantry-1", name: "Home Pantry" },
                localSession: { id: "session-1", active: true },
                provenance: { actionName: "setup.bootstrap", mode: "local-dev" },
              }),
            kind: "atomic",
            visibility: "public",
            transactional: false,
            capabilities: [],
            input: {},
            output: {},
          } as never,
        }),
      ],
      resolveAuth: anonymousResolveAuth,
    });

    const response = await app.request("/setup/bootstrap", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        userEmail: "brendan@eggers.dev",
        userName: "Brendan Eggers",
        householdName: "Eggers Household",
        pantryName: "Home Pantry",
      }),
    });

    expect(response.status).toBe(201);
  });
});
