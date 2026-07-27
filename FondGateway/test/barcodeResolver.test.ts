import { Effect } from "effect";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { describe, expect, it, vi } from "vitest";

import {
  makeBarcodeResolver,
  type BarcodeResolverConfiguration,
  type Fetch,
} from "../src/barcodeResolver.js";

const configuration: BarcodeResolverConfiguration = {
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

function openFoodFactsProduct(overrides: Record<string, unknown> = {}) {
  return {
    status: 1,
    code: "3017620422003",
    product: {
      code: "3017620422003",
      product_name: "Hazelnut spread",
      serving_size: "2 tbsp (37 g)",
      serving_quantity: 37,
      nutriments: {
        "energy-kcal_serving": 200,
        proteins_serving: 2,
        carbohydrates_serving: 22,
        fat_serving: 11,
      },
      ...overrides,
    },
  };
}

function usdaFood(overrides: Record<string, unknown> = {}) {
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

describe("barcode nutrition resolver", () => {
  it("returns the exact Open Food Facts serving candidate with provenance", async () => {
    const fetchImplementation = vi.fn<Fetch>().mockResolvedValue(
      json(openFoodFactsProduct()),
    );
    const resolver = makeBarcodeResolver(
      { ...configuration, usdaApiKey: null },
      fetchImplementation,
      () => retrievedAt,
    );

    await expect(
      Effect.runPromise(resolver.resolve("3017620422003")),
    ).resolves.toEqual([
      {
        name: "Hazelnut spread",
        calories: 200,
        proteinGrams: 2,
        carbohydrateGrams: 22,
        fatGrams: 11,
        provider: "open_food_facts",
        externalFoodID: "3017620422003",
        retrievedAt: "2026-07-24T12:00:00.000Z",
        nutrientBasis: "per_serving",
        servingMassGrams: 37,
        servingVolumeMilliliters: null,
        attribution: "Open Food Facts contributors",
        license: "Open Database License (ODbL) v1.0",
        licenseURL: "https://opendatacommons.org/licenses/odbl/1-0/",
        servingDescription: "2 tbsp (37 g)",
      },
    ]);
    expect(fetchImplementation).toHaveBeenCalledTimes(1);
    const [url, init] = fetchImplementation.mock.calls[0]!;
    expect(String(url)).toContain("/api/v3/product/3017620422003.json");
    expect(String(url)).toContain("fields=");
    expect(init?.method).toBe("GET");
    expect(new Headers(init?.headers).get("user-agent")).toBe(
      configuration.openFoodFactsUserAgent,
    );
  });

  it("accepts normalized Open Food Facts success responses and preserves licensing", async () => {
    const fetchImplementation = vi.fn<Fetch>().mockResolvedValue(
      json({
        ...openFoodFactsProduct(),
        status: "success_with_warnings",
        code: "03017620422003",
        product: {
          ...(openFoodFactsProduct().product as Record<string, unknown>),
          code: "03017620422003",
        },
      }),
    );
    const resolver = makeBarcodeResolver(
      { ...configuration, usdaApiKey: null },
      fetchImplementation,
      () => retrievedAt,
    );

    await expect(
      Effect.runPromise(resolver.resolve("3017620422003")),
    ).resolves.toMatchObject([
      {
        provider: "open_food_facts",
        attribution: "Open Food Facts contributors",
        license: "Open Database License (ODbL) v1.0",
        licenseURL: "https://opendatacommons.org/licenses/odbl/1-0/",
      },
    ]);
  });

  it("preserves volume-based Open Food Facts servings without relabeling them as grams", async () => {
    const fetchImplementation = vi.fn<Fetch>().mockResolvedValue(
      json(openFoodFactsProduct({
        serving_size: "1 can (330 ml)",
        serving_quantity: 330,
        serving_quantity_unit: "ml",
      })),
    );
    const resolver = makeBarcodeResolver(
      { ...configuration, usdaApiKey: null },
      fetchImplementation,
      () => retrievedAt,
    );

    await expect(
      Effect.runPromise(resolver.resolve("3017620422003")),
    ).resolves.toMatchObject([
      {
        nutrientBasis: "per_serving",
        servingMassGrams: null,
        servingVolumeMilliliters: 330,
        servingDescription: "1 can (330 ml)",
      },
    ]);
  });

  it("caches validated candidates by normalized GTIN", async () => {
    const fetchImplementation = vi.fn<Fetch>().mockResolvedValue(
      json(openFoodFactsProduct()),
    );
    const resolver = makeBarcodeResolver(
      { ...configuration, usdaApiKey: null },
      fetchImplementation,
      () => retrievedAt,
    );

    const first = await Effect.runPromise(resolver.resolve("3017620422003"));
    const second = await Effect.runPromise(resolver.resolve("3017620422003"));

    expect(second).toEqual(first);
    expect(fetchImplementation).toHaveBeenCalledTimes(1);
  });

  it("uses one coherent per-100-gram basis when serving nutrients are unavailable", async () => {
    const fetchImplementation = vi.fn<Fetch>().mockResolvedValue(
      json(openFoodFactsProduct({
        serving_size: "30 g",
        serving_quantity: 30,
        nutriments: {
          "energy-kcal_100g": 500,
          proteins_100g: 10,
          carbohydrates_100g: 55,
        },
      })),
    );
    const resolver = makeBarcodeResolver(configuration, fetchImplementation, () => retrievedAt);

    await expect(
      Effect.runPromise(resolver.resolve("3017620422003")),
    ).resolves.toMatchObject([
      {
        calories: 500,
        proteinGrams: 10,
        carbohydrateGrams: 55,
        fatGrams: null,
        nutrientBasis: "per_100_grams",
        servingMassGrams: 100,
        servingDescription: "100 g",
      },
    ]);
  });

  it("falls back to USDA and accepts only exact normalized branded GTIN matches", async () => {
    const fetchImplementation = vi.fn<Fetch>()
      .mockResolvedValueOnce(json({ status: 0, code: "036000291452" }))
      .mockResolvedValueOnce(json({
        foods: [
          usdaFood({ fdcId: 1, gtinUpc: "036000291469" }),
          usdaFood(),
          usdaFood({ fdcId: 2, dataType: "Foundation" }),
        ],
      }));
    const resolver = makeBarcodeResolver(configuration, fetchImplementation, () => retrievedAt);

    await expect(
      Effect.runPromise(resolver.resolve("036000291452")),
    ).resolves.toEqual([
      {
        name: "CANNED SOUP",
        calories: 98,
        proteinGrams: 2.94,
        carbohydrateGrams: 18.375,
        fatGrams: 1.225,
        provider: "usda_fooddata_central",
        externalFoodID: "123456",
        retrievedAt: "2026-07-24T12:00:00.000Z",
        nutrientBasis: "per_serving",
        servingMassGrams: 245,
        servingVolumeMilliliters: null,
        attribution: "U.S. Department of Agriculture, Agricultural Research Service",
        license: "CC0 1.0 Universal",
        licenseURL: "https://creativecommons.org/publicdomain/zero/1.0/",
        servingDescription: "1 cup (245 g)",
      },
    ]);
    const [url, init] = fetchImplementation.mock.calls[1]!;
    expect(String(url)).toBe(
      "https://api.nal.usda.gov/fdc/v1/foods/search?api_key=test-usda-key",
    );
    expect(init?.method).toBe("POST");
    expect(JSON.parse(String(init?.body))).toEqual({
      query: "036000291452",
      dataType: ["Branded"],
      pageSize: 50,
      pageNumber: 1,
    });
  });

  it("paginates USDA branded search until it finds an exact GTIN", async () => {
    const fetchImplementation = vi.fn<Fetch>()
      .mockResolvedValueOnce(json({ status: 0, code: "036000291452" }))
      .mockResolvedValueOnce(json({
        totalPages: 2,
        foods: [usdaFood({ gtinUpc: "036000291469" })],
      }))
      .mockResolvedValueOnce(json({
        totalPages: 2,
        foods: [usdaFood()],
      }));
    const resolver = makeBarcodeResolver(configuration, fetchImplementation, () => retrievedAt);

    const candidates = await Effect.runPromise(resolver.resolve("036000291452"));

    expect(candidates).toHaveLength(1);
    expect(candidates[0]?.externalFoodID).toBe("123456");
    expect(fetchImplementation).toHaveBeenCalledTimes(3);
    expect(JSON.parse(String(fetchImplementation.mock.calls[1]?.[1]?.body)))
      .toMatchObject({ pageNumber: 1, pageSize: 50 });
    expect(JSON.parse(String(fetchImplementation.mock.calls[2]?.[1]?.body)))
      .toMatchObject({ pageNumber: 2, pageSize: 50 });
  });

  it("reuses validated persistent cache entries across resolver instances", async () => {
    const directory = mkdtempSync(join(tmpdir(), "fond-barcode-cache-"));
    const cacheDatabasePath = join(directory, "cache.sqlite");
    try {
      const firstFetch = vi.fn<Fetch>().mockResolvedValue(json(openFoodFactsProduct()));
      const first = makeBarcodeResolver(
        { ...configuration, usdaApiKey: null, cacheDatabasePath },
        firstFetch,
        () => retrievedAt,
      );
      const expected = await Effect.runPromise(first.resolve("3017620422003"));

      const secondFetch = vi.fn<Fetch>().mockRejectedValue(new Error("must not fetch"));
      const second = makeBarcodeResolver(
        { ...configuration, usdaApiKey: null, cacheDatabasePath },
        secondFetch,
        () => retrievedAt,
      );

      await expect(
        Effect.runPromise(second.resolve("3017620422003")),
      ).resolves.toEqual(expected);
      expect(secondFetch).not.toHaveBeenCalled();
    } finally {
      rmSync(directory, { recursive: true, force: true });
    }
  });

  it("returns conflicting exact provider records as separate review candidates", async () => {
    const openFoodFacts = openFoodFactsProduct();
    const fetchImplementation = vi.fn<Fetch>()
      .mockResolvedValueOnce(json({
        ...openFoodFacts,
        code: "036000291452",
        product: {
          ...(openFoodFacts.product as Record<string, unknown>),
          code: "036000291452",
        },
      }))
      .mockResolvedValueOnce(json({ foods: [usdaFood()] }));
    const resolver = makeBarcodeResolver(configuration, fetchImplementation, () => retrievedAt);

    const candidates = await Effect.runPromise(resolver.resolve("036000291452"));

    expect(candidates).toHaveLength(2);
    expect(candidates.map(({ provider }) => provider)).toEqual([
      "open_food_facts",
      "usda_fooddata_central",
    ]);
    expect(candidates[0]?.calories).not.toBe(candidates[1]?.calories);
  });

  it("returns every exact USDA record as an explicit candidate without blending", async () => {
    const fetchImplementation = vi.fn<Fetch>()
      .mockResolvedValueOnce(json({ status: 0 }))
      .mockResolvedValueOnce(json({
        foods: [
          usdaFood(),
          usdaFood({ fdcId: 654321, description: "CANNED SOUP UPDATED", servingSize: 100 }),
        ],
      }));
    const resolver = makeBarcodeResolver(configuration, fetchImplementation, () => retrievedAt);

    const candidates = await Effect.runPromise(resolver.resolve("036000291452"));
    expect(candidates).toHaveLength(2);
    expect(candidates.map((candidate) => candidate.externalFoodID)).toEqual([
      "123456",
      "654321",
    ]);
  });

  it("returns typed not-found when neither source has an exact product", async () => {
    const fetchImplementation = vi.fn<Fetch>()
      .mockResolvedValueOnce(json({ status: 0 }))
      .mockResolvedValueOnce(json({ foods: [usdaFood({ gtinUpc: "036000291469" })] }));
    const resolver = makeBarcodeResolver(configuration, fetchImplementation, () => retrievedAt);

    await expect(
      Effect.runPromise(Effect.flip(resolver.resolve("036000291452"))),
    ).resolves.toMatchObject({ code: "BARCODE_NOT_FOUND", status: 404 });
  });

  it("does not call USDA when it is unconfigured", async () => {
    const fetchImplementation = vi.fn<Fetch>().mockResolvedValue(json({ status: 0 }));
    const resolver = makeBarcodeResolver(
      { ...configuration, usdaApiKey: null },
      fetchImplementation,
      () => retrievedAt,
    );

    await expect(
      Effect.runPromise(Effect.flip(resolver.resolve("036000291452"))),
    ).resolves.toMatchObject({ code: "BARCODE_NOT_FOUND" });
    expect(fetchImplementation).toHaveBeenCalledTimes(1);
  });

  it("returns a typed timeout when a provider exceeds its deadline", async () => {
    const fetchImplementation: Fetch = (_input, init) =>
      delay(60_000, new Response(), { signal: init?.signal ?? undefined });
    const resolver = makeBarcodeResolver(
      { ...configuration, timeoutMilliseconds: 1 },
      fetchImplementation,
      () => retrievedAt,
    );

    const failure = await Effect.runPromise(
      Effect.flip(resolver.resolve("3017620422003")),
    );
    expect(failure).toMatchObject({ code: "FOOD_PROVIDER_TIMEOUT", status: 504 });
    expect(JSON.stringify(failure)).not.toContain("vendor-secret");
  });

  it.each([
    ["upstream status", async () => json({ private: "vendor-secret" }, 429), "FOOD_PROVIDER_UPSTREAM_ERROR"],
    ["malformed JSON", async () => new Response("vendor-secret", { status: 200 }), "FOOD_PROVIDER_INVALID_RESPONSE"],
    [
      "invalid negative nutrient",
      async () => json(openFoodFactsProduct({
        nutriments: {
          "energy-kcal_serving": 200,
          proteins_serving: -1,
        },
      })),
      "FOOD_PROVIDER_INVALID_RESPONSE",
    ],
    ["network failure", async () => Promise.reject(new Error("vendor-secret")), "FOOD_PROVIDER_NETWORK_ERROR"],
  ] as const)("maps %s without retaining provider response bodies", async (_name, response, code) => {
    const fetchImplementation: Fetch = response;
    const resolver = makeBarcodeResolver(configuration, fetchImplementation, () => retrievedAt);

    const failure = await Effect.runPromise(
      Effect.flip(resolver.resolve("3017620422003")),
    );
    expect(failure).toMatchObject({ code });
    expect(JSON.stringify(failure)).not.toContain("vendor-secret");
  });
});
