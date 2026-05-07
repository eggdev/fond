import { describe, expect, test } from "bun:test";
import { createHonoApiApp } from "@/http/create-hono-api-app";
import { setupStatusRoute } from "@/routes/setup-status-route";

describe("GET /setup/status", () => {
  test("route exists", async () => {
    const app = createHonoApiApp({
      routes: [setupStatusRoute],
      resolveAuth: { resolve: () => ({ pipe: () => {} }) } as never,
    });
    const response = await app.request("/setup/status");
    expect(response.status).not.toBe(404);
  });
});
