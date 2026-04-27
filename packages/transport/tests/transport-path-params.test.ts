import { describe, expect, test } from "bun:test";

import { createTransportPathParamsLoader } from "@repo/transport/services/transport-path-params";
import { TransportInputError } from "@repo/transport/errors/transport-input-error";
import { parseTransportInteger } from "@repo/transport/services/transport-typed-parser";

describe("transport path params", () => {
  test("loads path params through a consistent mapping seam", () => {
    const loadParams = createTransportPathParamsLoader((params) => ({
      projectId: params.projectId ?? "missing",
    }));

    expect(
      loadParams({
        projectId: "project-1",
      }),
    ).toEqual({
      projectId: "project-1",
    });
  });

  test("supports typed path param parser maps with field metadata", () => {
    const loadParams = createTransportPathParamsLoader({
      projectId: parseTransportInteger,
    });

    expect(() =>
      loadParams({
        projectId: "not-an-int",
      }),
    ).toThrow(TransportInputError);
  });
});
