import { HttpApp, HttpRouter } from "@effect/platform";
import { Buffer } from "node:buffer";
import { Effect, Layer } from "effect";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";

import {
  makeBarcodeResolver,
  BarcodeResolver,
  type BarcodeResolverConfiguration,
  type BarcodeResolverService,
  type Fetch,
} from "../src/barcodeResolver.js";
import {
  AuthorizationRejected,
  FoodLookupFailure,
  ModelFailure,
} from "../src/errors.js";
import {
  InstallationSecurityCore,
  type InstallationSecurityCoreService,
} from "../src/securityCore.js";
import { makeGatewayRouter } from "../src/router.js";
import { VllmClient } from "../src/vllmClient.js";

const keyId = Buffer.alloc(32, 0x41).toString("base64");
const assertion = Buffer.from("assertion").toString("base64");
const requestId = "123e4567-e89b-42d3-a456-426614174000";
const calls: string[] = [];

const chickenThigh = {
  name: "Chicken, thigh, cooked, roasted",
  calories: 209,
  proteinGrams: 26,
  carbohydrateGrams: 0,
  fatGrams: 10.9,
  provider: "usda_fooddata_central",
  externalFoodID: "171477",
  retrievedAt: "2026-07-24T12:00:00.000Z",
  nutrientBasis: "per_100_grams",
  servingMassGrams: 100,
  servingVolumeMilliliters: null,
  attribution: "U.S. Department of Agriculture, Agricultural Research Service",
  license: "CC0 1.0 Universal",
  licenseURL: "https://creativecommons.org/publicdomain/zero/1.0/",
  servingDescription: "100 g",
} as const;

function makeSecurityLayer(
  authorizeFoodSearch: InstallationSecurityCoreService["authorizeFoodSearch"] = (input) => {
    calls.push(`authorize-search:${input.keyId}:${input.request.query}`);
    return Effect.void;
  },
) {
  return Layer.succeed(
    InstallationSecurityCore,
    InstallationSecurityCore.of({
      enforceRateLimit: Effect.sync(() => {
        calls.push("rate-limit");
      }),
      checkHealth: Effect.void,
      performMaintenance: Effect.void,
      issueChallenge: () =>
        Effect.succeed({ challenge: "issued-challenge", expiresAt: 1_890_000_000_000 }),
      attest: () => Effect.void,
      authorizeAnalyze: () => Effect.void,
      authorizeBarcode: () => Effect.void,
      authorizeFoodSearch,
    }),
  );
}

const VllmLayer = Layer.succeed(
  VllmClient,
  VllmClient.of({
    checkHealth: Effect.void,
    analyze: () => Effect.fail(new ModelFailure("MODEL_UNAVAILABLE")),
  }),
);

function makeResolverLayer(searchByName: BarcodeResolverService["searchByName"]) {
  return Layer.succeed(
    BarcodeResolver,
    BarcodeResolver.of({
      resolve: () => Effect.fail(new FoodLookupFailure("BARCODE_NOT_FOUND")),
      searchByName,
    }),
  );
}

const app = Effect.runSync(HttpRouter.toHttpApp(makeGatewayRouter()));

function makeGateway(
  resolver: Layer.Layer<BarcodeResolver>,
  security: Layer.Layer<InstallationSecurityCore> = makeSecurityLayer(),
) {
  return HttpApp.toWebHandlerLayer(
    app,
    Layer.merge(Layer.merge(security, VllmLayer), resolver),
  );
}

const web = makeGateway(
  makeResolverLayer((query) => {
    calls.push(`search:${query}`);
    return Effect.succeed([chickenThigh]);
  }),
);
afterAll(() => web.dispose());

function searchRequest(
  body: unknown,
  headers: HeadersInit = {
    "x-app-attest-key-id": keyId,
    "x-app-attest-assertion": assertion,
  },
): Request {
  return new Request("http://127.0.0.1/v1/foods/search", {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: JSON.stringify(body),
  });
}

function searchBody() {
  return {
    schemaVersion: 1,
    requestId,
    query: "chicken thigh",
    challenge: "issued-challenge",
  };
}

const resolverConfiguration: BarcodeResolverConfiguration = {
  openFoodFactsBaseUrl: new URL("https://world.openfoodfacts.org"),
  openFoodFactsUserAgent:
    "FondGateway/1.0 (private nutrition barcode lookup; contact: fond@blockmengroup.com)",
  usdaBaseUrl: new URL("https://api.nal.usda.gov"),
  usdaApiKey: "test-usda-key",
  timeoutMilliseconds: 5_000,
};
const retrievedAt = new Date("2026-07-24T12:00:00.000Z");

function json(value: unknown, status = 200): Response {
  return new Response(JSON.stringify(value), {
    status,
    headers: { "content-type": "application/json" },
  });
}

function foundationFood(overrides: Record<string, unknown> = {}) {
  return {
    fdcId: 171477,
    dataType: "Foundation",
    description: "Chicken, thigh, cooked, roasted",
    foodNutrients: [
      { nutrientId: 1008, unitName: "KCAL", value: 209 },
      { nutrientId: 1003, unitName: "G", value: 26 },
      { nutrientId: 1005, unitName: "G", value: 0 },
      { nutrientId: 1004, unitName: "G", value: 10.9 },
    ],
    ...overrides,
  };
}

function brandedFood(overrides: Record<string, unknown> = {}) {
  return {
    fdcId: 123456,
    dataType: "Branded",
    gtinUpc: "036000291452",
    description: "CANNED SOUP",
    servingSize: 245,
    servingSizeUnit: "g",
    householdServingFullText: "1 cup (245 g)",
    foodNutrients: [
      { nutrientId: 1008, unitName: "KCAL", value: 40 },
      { nutrientId: 1003, unitName: "G", value: 1.2 },
      { nutrientId: 1005, unitName: "G", value: 7.5 },
      { nutrientId: 1004, unitName: "G", value: 0.5 },
    ],
    ...overrides,
  };
}

beforeEach(() => {
  calls.length = 0;
});

describe("POST /v1/foods/search", () => {
  it("returns candidates in the barcode candidate shape", async () => {
    const response = await web.handler(searchRequest(searchBody()));

    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(await response.json()).toEqual({
      schemaVersion: 1,
      query: "chicken thigh",
      candidates: [chickenThigh],
    });
    expect(calls).toEqual([
      "rate-limit",
      `authorize-search:${keyId}:chicken thigh`,
      "search:chicken thigh",
    ]);
  });

  it("maps an empty result set to a typed not-found", async () => {
    const emptyWeb = makeGateway(makeResolverLayer(() => Effect.succeed([])));
    try {
      const response = await emptyWeb.handler(searchRequest(searchBody()));

      expect(response.status).toBe(404);
      expect(await response.json()).toEqual({
        schemaVersion: 1,
        error: { code: "FOOD_NOT_FOUND", requestId },
      });
    } finally {
      await emptyWeb.dispose();
    }
  });

  it.each([
    ["a missing assertion header", { "x-app-attest-key-id": keyId }, "key_invalid"],
    ["a missing key header", { "x-app-attest-assertion": assertion }, "key_invalid"],
    [
      "an unparseable assertion",
      { "x-app-attest-key-id": keyId, "x-app-attest-assertion": "not base64!!" },
      "assertion_invalid",
    ],
  ])("rejects %s before searching", async (_name, headers, code) => {
    const response = await web.handler(searchRequest(searchBody(), headers));

    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({
      schemaVersion: 1,
      error: { code, requestId },
    });
    expect(calls.some((call) => call.startsWith("search:"))).toBe(false);
  });

  it("rejects an assertion the security core refuses", async () => {
    const refusingWeb = makeGateway(
      makeResolverLayer((query) => {
        calls.push(`search:${query}`);
        return Effect.succeed([chickenThigh]);
      }),
      makeSecurityLayer(() => Effect.fail(new AuthorizationRejected("assertion_invalid"))),
    );
    try {
      const response = await refusingWeb.handler(searchRequest(searchBody()));

      expect(response.status).toBe(401);
      expect(await response.json()).toEqual({
        schemaVersion: 1,
        error: { code: "assertion_invalid", requestId },
      });
      expect(calls.some((call) => call.startsWith("search:"))).toBe(false);
    } finally {
      await refusingWeb.dispose();
    }
  });

  it("rejects a replayed challenge on the second use", async () => {
    const consumed = new Set<string>();
    const replayWeb = makeGateway(
      makeResolverLayer((query) => {
        calls.push(`search:${query}`);
        return Effect.succeed([chickenThigh]);
      }),
      makeSecurityLayer((input) => {
        if (consumed.has(input.request.challenge)) {
          return Effect.fail(new AuthorizationRejected("challenge_invalid"));
        }
        consumed.add(input.request.challenge);
        return Effect.void;
      }),
    );
    try {
      const first = await replayWeb.handler(searchRequest(searchBody()));
      expect(first.status).toBe(200);

      const replayed = await replayWeb.handler(searchRequest(searchBody()));
      expect(replayed.status).toBe(401);
      expect(await replayed.json()).toEqual({
        schemaVersion: 1,
        error: { code: "challenge_invalid", requestId },
      });
      expect(calls.filter((call) => call.startsWith("search:"))).toHaveLength(1);
    } finally {
      await replayWeb.dispose();
    }
  });

  it.each([
    ["a missing query", { ...searchBody(), query: undefined }, 400, "INVALID_REQUEST"],
    ["a blank query", { ...searchBody(), query: "   " }, 400, "INVALID_REQUEST"],
    ["an overlong query", { ...searchBody(), query: "x".repeat(201) }, 400, "INVALID_REQUEST"],
    ["a missing challenge", { schemaVersion: 1, requestId, query: "beans" }, 400, "INVALID_REQUEST"],
    ["an unknown schema version", { ...searchBody(), schemaVersion: 2 }, 400, "INVALID_REQUEST"],
    ["an excess property", { ...searchBody(), userID: "private" }, 400, "INVALID_REQUEST"],
    [
      "an oversized body",
      { ...searchBody(), extra: "x".repeat(17_000) },
      413,
      "REQUEST_TOO_LARGE",
    ],
  ])("rejects %s before authorization or searching", async (_name, body, status, code) => {
    const response = await web.handler(searchRequest(body));

    expect(response.status).toBe(status);
    expect(await response.json()).toEqual({
      schemaVersion: 1,
      error: { code, requestId: null },
    });
    expect(calls.some((call) => call.startsWith("authorize-search:"))).toBe(false);
    expect(calls.some((call) => call.startsWith("search:"))).toBe(false);
  });

  it("reports unconfigured, not not-found, when the USDA key is absent", async () => {
    const fetchImplementation = vi.fn<Fetch>();
    const keylessWeb = makeGateway(
      Layer.succeed(
        BarcodeResolver,
        makeBarcodeResolver(
          { ...resolverConfiguration, usdaApiKey: null },
          fetchImplementation,
          () => retrievedAt,
        ),
      ),
    );
    try {
      const response = await keylessWeb.handler(searchRequest(searchBody()));

      // 503, not 404: the catalogue was never consulted, so the client must
      // treat this as retryable rather than telling the user the food does
      // not exist.
      expect(response.status).toBe(503);
      expect(await response.json()).toEqual({
        schemaVersion: 1,
        error: { code: "FOOD_SEARCH_UNCONFIGURED", requestId },
      });
      expect(fetchImplementation).not.toHaveBeenCalled();
    } finally {
      await keylessWeb.dispose();
    }
  });

  it("maps a USDA upstream failure without leaking provider detail", async () => {
    const failingWeb = makeGateway(
      Layer.succeed(
        BarcodeResolver,
        makeBarcodeResolver(
          resolverConfiguration,
          async () => json({ private: "vendor-secret" }, 503),
          () => retrievedAt,
        ),
      ),
    );
    try {
      const response = await failingWeb.handler(searchRequest(searchBody()));

      expect(response.status).toBe(502);
      expect(await response.json()).toEqual({
        schemaVersion: 1,
        error: { code: "FOOD_PROVIDER_UPSTREAM_ERROR", requestId },
      });
    } finally {
      await failingWeb.dispose();
    }
  });

  it("returns method-not-allowed for a GET on the search route", async () => {
    const response = await web.handler(
      new Request("http://127.0.0.1/v1/foods/search", { method: "GET" }),
    );

    expect(response.status).toBe(405);
    expect(await response.json()).toEqual({
      schemaVersion: 1,
      error: { code: "METHOD_NOT_ALLOWED", requestId: null },
    });
  });
});

describe("USDA name search", () => {
  it("searches branded and whole-food data types without a GTIN filter", async () => {
    const fetchImplementation = vi.fn<Fetch>().mockResolvedValue(json({
      foods: [
        foundationFood(),
        brandedFood(),
        foundationFood({ fdcId: 5646, dataType: "SR Legacy", description: "Chicken thigh, raw" }),
      ],
    }));
    const resolver = makeBarcodeResolver(
      resolverConfiguration,
      fetchImplementation,
      () => retrievedAt,
    );

    const candidates = await Effect.runPromise(resolver.searchByName("chicken thigh"));

    expect(candidates).toHaveLength(3);
    expect(candidates[0]).toEqual(chickenThigh);
    expect(candidates.map((candidate) => candidate.externalFoodID)).toEqual([
      "171477",
      "123456",
      "5646",
    ]);
    expect(fetchImplementation).toHaveBeenCalledTimes(1);
    const [url, init] = fetchImplementation.mock.calls[0]!;
    expect(String(url)).toBe(
      "https://api.nal.usda.gov/fdc/v1/foods/search?api_key=test-usda-key",
    );
    expect(init?.method).toBe("POST");
    expect(JSON.parse(String(init?.body))).toEqual({
      query: "chicken thigh",
      dataType: ["Branded", "Foundation", "SR Legacy"],
      pageSize: 50,
      pageNumber: 1,
    });
  });

  it("drops records outside the requested data types", async () => {
    const fetchImplementation = vi.fn<Fetch>().mockResolvedValue(json({
      foods: [
        foundationFood({ fdcId: 999, dataType: "Survey (FNDDS)" }),
        foundationFood(),
      ],
    }));
    const resolver = makeBarcodeResolver(
      resolverConfiguration,
      fetchImplementation,
      () => retrievedAt,
    );

    const candidates = await Effect.runPromise(resolver.searchByName("chicken thigh"));

    expect(candidates.map((candidate) => candidate.externalFoodID)).toEqual(["171477"]);
  });

  it("returns an empty array for a query nothing matches", async () => {
    const fetchImplementation = vi.fn<Fetch>().mockResolvedValue(json({ foods: [] }));
    const resolver = makeBarcodeResolver(
      resolverConfiguration,
      fetchImplementation,
      () => retrievedAt,
    );

    await expect(
      Effect.runPromise(resolver.searchByName("zzzznotafood")),
    ).resolves.toEqual([]);
    expect(fetchImplementation).toHaveBeenCalledTimes(1);
  });

  it("fails as unconfigured without calling USDA when it has no key", async () => {
    const fetchImplementation = vi.fn<Fetch>();
    const resolver = makeBarcodeResolver(
      { ...resolverConfiguration, usdaApiKey: null },
      fetchImplementation,
      () => retrievedAt,
    );

    const failure = await Effect.runPromise(
      Effect.flip(resolver.searchByName("chicken thigh")),
    );

    expect(failure.code).toBe("FOOD_SEARCH_UNCONFIGURED");
    expect(fetchImplementation).not.toHaveBeenCalled();
  });

  it("maps a USDA upstream failure to a typed provider error", async () => {
    const resolver = makeBarcodeResolver(
      resolverConfiguration,
      async () => json({ private: "vendor-secret" }, 500),
      () => retrievedAt,
    );

    const failure = await Effect.runPromise(
      Effect.flip(resolver.searchByName("chicken thigh")),
    );
    expect(failure).toMatchObject({ code: "FOOD_PROVIDER_UPSTREAM_ERROR", status: 502 });
    expect(JSON.stringify(failure)).not.toContain("vendor-secret");
  });

  it("caches name results in their own namespace", async () => {
    const fetchImplementation = vi.fn<Fetch>()
      .mockResolvedValueOnce(json({ foods: [brandedFood()] }))
      .mockResolvedValueOnce(json({ status: 0, code: "3017620422003" }))
      .mockResolvedValueOnce(json({ foods: [] }));
    const resolver = makeBarcodeResolver(
      resolverConfiguration,
      fetchImplementation,
      () => retrievedAt,
    );

    const first = await Effect.runPromise(resolver.searchByName("3017620422003"));
    const repeated = await Effect.runPromise(resolver.searchByName("  3017620422003  "));
    expect(repeated).toEqual(first);
    expect(fetchImplementation).toHaveBeenCalledTimes(1);

    // The GTIN-keyed lookup must not read the name-keyed entry.
    await expect(
      Effect.runPromise(Effect.flip(resolver.resolve("3017620422003"))),
    ).resolves.toMatchObject({ code: "BARCODE_NOT_FOUND" });
    expect(fetchImplementation).toHaveBeenCalledTimes(3);
  });

  it("keeps barcode lookup branded-only and GTIN-verified", async () => {
    const fetchImplementation = vi.fn<Fetch>()
      .mockResolvedValueOnce(json({ status: 0, code: "036000291452" }))
      .mockResolvedValueOnce(json({
        foods: [
          foundationFood({ fdcId: 4242 }),
          brandedFood({ fdcId: 7, gtinUpc: "036000291469" }),
          brandedFood(),
        ],
      }));
    const resolver = makeBarcodeResolver(
      resolverConfiguration,
      fetchImplementation,
      () => retrievedAt,
    );

    const candidates = await Effect.runPromise(resolver.resolve("036000291452"));

    expect(candidates.map((candidate) => candidate.externalFoodID)).toEqual(["123456"]);
    expect(JSON.parse(String(fetchImplementation.mock.calls[1]?.[1]?.body))).toEqual({
      query: "036000291452",
      dataType: ["Branded"],
      pageSize: 50,
      pageNumber: 1,
    });
  });
});
