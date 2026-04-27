import { describe, expect, test } from "bun:test";

import { createTransportRequest } from "@repo/transport/contracts/create-transport-request";
import { createTransportResponse } from "@repo/transport/contracts/create-transport-response";

describe("transport contracts", () => {
  test("createTransportRequest applies stable defaults around adapter input", () => {
    const request = createTransportRequest({
      method: "GET",
      path: "/session/whoami",
      context: {
        source: "apps/api/http",
        surface: "api",
        correlationId: "corr-1",
      },
    });

    expect(request).toEqual({
      method: "GET",
      path: "/session/whoami",
      headers: {},
      cookies: {},
      query: {},
      context: {
        source: "apps/api/http",
        surface: "api",
        correlationId: "corr-1",
      },
    });
  });

  test("createTransportResponse applies stable defaults around adapter output", () => {
    const response = createTransportResponse({
      status: 204,
    });

    expect(response).toEqual({
      status: 204,
      headers: {},
      cookies: [],
    });
  });
});
