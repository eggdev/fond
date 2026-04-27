import { describe, expect, test } from "bun:test";

import { createTransportRequest } from "@repo/transport/contracts/create-transport-request";
import { TransportInputError } from "@repo/transport/errors/transport-input-error";
import {
  createTransportQueryLoader,
  createTransportQuerySerializer,
  parseAsBoolean,
  parseAsInteger,
  parseAsNativeArrayOf,
  parseAsString,
} from "@repo/transport/services/transport-query-params";

describe("transport query params", () => {
  test("loads typed query params with defaults from a transport request", () => {
    const loadQuery = createTransportQueryLoader({
      page: parseAsInteger.withDefault(1),
      search: parseAsString.withDefault(""),
      tags: parseAsNativeArrayOf(parseAsString).withDefault([]),
    });

    const request = createTransportRequest({
      method: "GET",
      path: "/projects",
      query: {
        page: "2",
        tags: ["alpha", "beta"],
      },
      context: {
        source: "packages/transport/tests/transport-query.test.ts",
        surface: "test",
      },
    });

    expect(loadQuery(request)).toEqual({
      page: 2,
      search: "",
      tags: ["alpha", "beta"],
    });
  });

  test("supports strict mode for invalid query values", () => {
    const loadQuery = createTransportQueryLoader({
      page: parseAsInteger.withDefault(1),
    });

    expect(() => loadQuery({ page: "banana" }, { strict: true })).toThrow(TransportInputError);
    expect(loadQuery({ page: "banana" })).toEqual({
      page: 1,
    });
  });

  test("serializes typed values back into transport query shape", () => {
    const serializeQuery = createTransportQuerySerializer({
      archived: parseAsBoolean.withDefault(false),
      page: parseAsInteger.withDefault(1),
      tags: parseAsNativeArrayOf(parseAsString).withDefault([]),
    });

    expect(
      serializeQuery({
        archived: true,
        page: 3,
        tags: ["one", "two"],
      }),
    ).toEqual({
      archived: "true",
      page: "3",
      tags: ["one", "two"],
    });
  });
});
