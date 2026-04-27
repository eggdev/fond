import { describe, expect, test } from "bun:test";

import { createTransportRequest } from "@repo/transport/contracts/create-transport-request";
import { TransportInputError } from "@repo/transport/errors/transport-input-error";
import { createTransportBodyLoader } from "@repo/transport/services/transport-body";
import {
  parseTransportBoolean,
  parseTransportString,
} from "@repo/transport/services/transport-typed-parser";

describe("transport body", () => {
  test("loads parsed bodies through a consistent fallback seam", () => {
    const loadBody = createTransportBodyLoader(
      (body) => {
        if (typeof body !== "object" || body === null || !("name" in body)) {
          throw new Error("Invalid body.");
        }

        return {
          name: String(body.name),
        };
      },
      {
        fallback: {
          name: "anonymous",
        },
      },
    );

    const request = createTransportRequest({
      method: "POST",
      path: "/projects",
      body: {
        name: "Ada",
      },
      context: {
        source: "packages/transport/tests/transport-body.test.ts",
        surface: "test",
      },
    });

    expect(loadBody(request)).toEqual({
      name: "Ada",
    });
  });

  test("uses the fallback for missing or invalid bodies unless strict", () => {
    const loadBody = createTransportBodyLoader(
      (body) => {
        if (typeof body !== "string") {
          throw new Error("Invalid body.");
        }

        return body;
      },
      {
        fallback: "fallback",
      },
    );

    const request = createTransportRequest({
      method: "POST",
      path: "/projects",
      context: {
        source: "packages/transport/tests/transport-body.test.ts",
        surface: "test",
      },
    });

    expect(loadBody(request)).toBe("fallback");
    expect(() => loadBody(request, { strict: true })).toThrow(TransportInputError);
  });

  test("supports parser-map bodies with typed defaults", () => {
    const loadBody = createTransportBodyLoader({
      active: parseTransportBoolean.withDefault(false),
      name: parseTransportString.withDefault("anonymous"),
    });

    const request = createTransportRequest({
      method: "POST",
      path: "/projects",
      body: {
        active: "true",
      },
      context: {
        source: "packages/transport/tests/transport-body.test.ts",
        surface: "test",
      },
    });

    expect(loadBody(request)).toEqual({
      active: true,
      name: "anonymous",
    });
  });

  test("strict parser-map failures include source and field issue metadata", () => {
    const loadBody = createTransportBodyLoader({
      active: parseTransportBoolean,
    });

    const request = createTransportRequest({
      method: "POST",
      path: "/projects",
      body: {
        active: "not-bool",
      },
      context: {
        source: "packages/transport/tests/transport-body.test.ts",
        surface: "test",
      },
    });

    expect(() => loadBody(request, { strict: true })).toThrow(TransportInputError);

    try {
      loadBody(request, { strict: true });
    } catch (error) {
      expect(error).toBeInstanceOf(TransportInputError);

      if (error instanceof TransportInputError) {
        expect(error.problem).toMatchObject({
          category: "input",
          code: "transport.input.invalid_value",
          title: "Invalid request input.",
        });
        expect(error.issues).toEqual([
          {
            code: "invalid_value",
            expected: "boolean",
            message: "Expected boolean.",
            path: ["active"],
            received: "string",
            source: "body",
          },
        ]);
      }
    }
  });
});
