import { describe, expect, test } from "bun:test";

import {
  createTransportObjectParser,
  parseTransportBoolean,
  parseTransportInteger,
  parseTransportString,
  parseTransportStringEnum,
} from "@repo/transport/services/transport-typed-parser";
import { TransportInputError } from "@repo/transport/errors/transport-input-error";

describe("transport typed parser", () => {
  test("parses typed object shapes with defaults", () => {
    const parse = createTransportObjectParser({
      archived: parseTransportBoolean.withDefault(false),
      page: parseTransportInteger.withDefault(1),
      status: parseTransportStringEnum(["open", "closed"] as const).withDefault("open"),
      search: parseTransportString.withDefault(""),
    });

    expect(
      parse({
        archived: "true",
        page: "2",
      }),
    ).toEqual({
      archived: true,
      page: 2,
      search: "",
      status: "open",
    });
  });

  test("throws for missing required fields without defaults", () => {
    const parse = createTransportObjectParser({
      projectId: parseTransportString,
    });

    expect(() => parse({})).toThrow(TransportInputError);
  });
});
