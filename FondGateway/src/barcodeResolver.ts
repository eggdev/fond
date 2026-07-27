import { DatabaseSync } from "node:sqlite";

import { Context, Effect, Layer } from "effect";

import {
  MAX_BARCODE_CANDIDATES,
  decodeBarcodeLookupResponse,
  decodeFoodSearchResponse,
  normalizeGTIN,
  type BarcodeCandidate,
} from "./contracts.js";
import { FoodLookupFailure } from "./errors.js";

export interface BarcodeResolverConfiguration {
  readonly openFoodFactsBaseUrl: URL;
  readonly openFoodFactsUserAgent: string;
  readonly usdaBaseUrl: URL;
  readonly usdaApiKey: string | null;
  readonly timeoutMilliseconds: number;
  readonly cacheDatabasePath?: string | null;
}

export type Fetch = (
  input: string | URL | Request,
  init?: RequestInit,
) => Promise<Response>;

export interface BarcodeResolverService {
  readonly resolve: (
    barcode: string,
  ) => Effect.Effect<ReadonlyArray<BarcodeCandidate>, FoodLookupFailure>;
  readonly searchByName: (
    query: string,
  ) => Effect.Effect<ReadonlyArray<BarcodeCandidate>, FoodLookupFailure>;
}

export class BarcodeResolver extends Context.Tag("fond/BarcodeResolver")<
  BarcodeResolver,
  BarcodeResolverService
>() {}

type OpenFoodFactsResult =
  | { readonly kind: "found"; readonly candidate: BarcodeCandidate }
  | { readonly kind: "missing" };
interface USDASearchPage {
  readonly candidates: ReadonlyArray<BarcodeCandidate>;
  readonly totalPages: number;
}
const INVALID_NUTRIENT = Symbol("invalid nutrient");
type OptionalNutrient = number | null | typeof INVALID_NUTRIENT;

const OPEN_FOOD_FACTS_PROVENANCE = {
  attribution: "Open Food Facts contributors",
  license: "Open Database License (ODbL) v1.0",
  licenseURL: "https://opendatacommons.org/licenses/odbl/1-0/",
} as const;
const USDA_PROVENANCE = {
  attribution: "U.S. Department of Agriculture, Agricultural Research Service",
  license: "CC0 1.0 Universal",
  licenseURL: "https://creativecommons.org/publicdomain/zero/1.0/",
} as const;
const BARCODE_CACHE_TTL_MILLISECONDS = 24 * 60 * 60 * 1_000;
interface BarcodeCacheEntry {
  readonly expiresAt: number;
  readonly candidates: ReadonlyArray<BarcodeCandidate>;
}

const MAX_BARCODE_CACHE_ENTRIES = 512;
const USDA_PAGE_SIZE = 50;
const MAX_USDA_SEARCH_PAGES = 5;
const BARCODE_DATA_TYPES = ["Branded"] as const;
// Whole foods such as chicken thigh are never Branded records.
const NAME_SEARCH_DATA_TYPES = ["Branded", "Foundation", "SR Legacy"] as const;
const NAME_SEARCH_CACHE_KEY_PREFIX = "name:";

interface PersistentBarcodeCache {
  readonly get: (
    barcode: string,
    currentTime: number,
  ) => BarcodeCacheEntry | null;
  readonly set: (
    barcode: string,
    expiresAt: number,
    candidates: ReadonlyArray<BarcodeCandidate>,
  ) => void;
}

function makePersistentBarcodeCache(
  path: string | null | undefined,
): PersistentBarcodeCache | null {
  if (path === null || path === undefined) {
    return null;
  }
  const database = new DatabaseSync(path);
  database.exec(`
    CREATE TABLE IF NOT EXISTS barcodeCache (
      barcode TEXT PRIMARY KEY NOT NULL,
      expiresAt INTEGER NOT NULL,
      responseJSON TEXT NOT NULL
    ) STRICT;
    CREATE INDEX IF NOT EXISTS barcodeCache_expiresAt
      ON barcodeCache(expiresAt);
  `);
  const read = database.prepare(
    "SELECT expiresAt, responseJSON FROM barcodeCache WHERE barcode = ?",
  );
  const remove = database.prepare("DELETE FROM barcodeCache WHERE barcode = ?");
  const upsert = database.prepare(`
    INSERT INTO barcodeCache (barcode, expiresAt, responseJSON)
    VALUES (?, ?, ?)
    ON CONFLICT(barcode) DO UPDATE SET
      expiresAt = excluded.expiresAt,
      responseJSON = excluded.responseJSON
  `);
  const pruneExpired = database.prepare(
    "DELETE FROM barcodeCache WHERE expiresAt <= ?",
  );
  const pruneOverflow = database.prepare(`
    DELETE FROM barcodeCache
    WHERE barcode NOT IN (
      SELECT barcode FROM barcodeCache
      ORDER BY expiresAt DESC, barcode
      LIMIT ${MAX_BARCODE_CACHE_ENTRIES}
    )
  `);
  return {
    get: (barcode, currentTime) => {
      const row = read.get(barcode);
      if (
        !isRecord(row) ||
        typeof row.expiresAt !== "number" ||
        !Number.isSafeInteger(row.expiresAt) ||
        row.expiresAt <= currentTime ||
        typeof row.responseJSON !== "string"
      ) {
        remove.run(barcode);
        return null;
      }
      try {
        const response = Effect.runSync(
          decodeBarcodeLookupResponse(JSON.parse(row.responseJSON)),
        );
        return response.barcode === barcode
          ? { expiresAt: row.expiresAt, candidates: response.candidates }
          : null;
      } catch {
        remove.run(barcode);
        return null;
      }
    },
    set: (barcode, expiresAt, candidates) => {
      pruneExpired.run(Date.now());
      upsert.run(
        barcode,
        expiresAt,
        JSON.stringify({ schemaVersion: 1, barcode, candidates }),
      );
      pruneOverflow.run();
    },
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function boundedNonnegative(value: unknown): number | null {
  return typeof value === "number" &&
      Number.isFinite(value) &&
      value >= 0 &&
      value <= 100_000
    ? value
    : null;
}

function optionalNutrient(value: unknown): OptionalNutrient {
  if (value === undefined || value === null) {
    return null;
  }
  return boundedNonnegative(value) ?? INVALID_NUTRIENT;
}

function positiveServingMass(value: unknown): number | null {
  const number = boundedNonnegative(value);
  return number !== null && number > 0 ? number : null;
}

function boundedText(value: unknown, maximumLength: number): string | null {
  if (typeof value !== "string") {
    return null;
  }
  const text = value.trim();
  return text.length > 0 && text.length <= maximumLength ? text : null;
}

function roundedNutrient(value: number): number {
  return Math.round(value * 1_000_000) / 1_000_000;
}

function exactBarcodeMatch(candidate: unknown, requested: string): boolean {
  return typeof candidate === "string" &&
    normalizeGTIN(candidate) === normalizeGTIN(requested);
}

function fetchWithTimeout(
  fetchImplementation: Fetch,
  input: string,
  init: RequestInit,
  timeoutMilliseconds: number,
): Effect.Effect<Response, FoodLookupFailure> {
  return Effect.tryPromise({
    try: async () => {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), timeoutMilliseconds);
      try {
        return await fetchImplementation(input, { ...init, signal: controller.signal });
      } finally {
        clearTimeout(timeout);
      }
    },
    catch: (error) =>
      error instanceof Error && error.name === "AbortError"
        ? new FoodLookupFailure("FOOD_PROVIDER_TIMEOUT")
        : new FoodLookupFailure("FOOD_PROVIDER_NETWORK_ERROR"),
  });
}

function responseJSON(response: Response): Effect.Effect<unknown, FoodLookupFailure> {
  return Effect.tryPromise({
    try: () => response.json() as Promise<unknown>,
    catch: () => new FoodLookupFailure("FOOD_PROVIDER_INVALID_RESPONSE"),
  });
}

function decodeOpenFoodFactsProduct(
  value: unknown,
  requestedBarcode: string,
  retrievedAt: string,
): OpenFoodFactsResult | null {
  if (!isRecord(value)) {
    return null;
  }
  if (value.status === 0 || value.status === "product not found") {
    return { kind: "missing" };
  }
  if (
    value.status !== 1 &&
    value.status !== "success" &&
    value.status !== "success_with_warnings"
  ) {
    return null;
  }
  if (!isRecord(value.product)) {
    return null;
  }

  const product = value.product;
  const returnedBarcode = product.code ?? value.code;
  if (!exactBarcodeMatch(returnedBarcode, requestedBarcode)) {
    return null;
  }
  const name = boundedText(product.product_name, 240);
  if (name === null || !isRecord(product.nutriments)) {
    return null;
  }

  const nutriments = product.nutriments;
  const servingDescription = boundedText(product.serving_size, 160);
  const servingQuantity = positiveServingMass(product.serving_quantity);
  const servingUnit =
    boundedText(product.serving_quantity_unit, 24)?.toLowerCase() ?? null;
  const servingMassGrams =
    servingQuantity !== null &&
      (servingUnit === "g" ||
        (servingUnit === null &&
          servingDescription !== null &&
          /(?:^|[ (])\d+(?:\.\d+)?\s*g(?:\)|$)/i.test(servingDescription)))
      ? servingQuantity
      : null;
  const servingVolumeMilliliters =
    servingQuantity !== null &&
      (servingUnit === "ml" ||
        (servingUnit === null &&
          servingDescription !== null &&
          /(?:^|[ (])\d+(?:\.\d+)?\s*ml(?:\)|$)/i.test(servingDescription)))
      ? servingQuantity
      : null;
  const servingCalories = optionalNutrient(nutriments["energy-kcal_serving"]);
  if (servingCalories === INVALID_NUTRIENT) {
    return null;
  }

  if (servingCalories !== null && servingDescription !== null) {
    const proteinGrams = optionalNutrient(nutriments.proteins_serving);
    const carbohydrateGrams = optionalNutrient(nutriments.carbohydrates_serving);
    const fatGrams = optionalNutrient(nutriments.fat_serving);
    if (
      proteinGrams === INVALID_NUTRIENT ||
      carbohydrateGrams === INVALID_NUTRIENT ||
      fatGrams === INVALID_NUTRIENT
    ) {
      return null;
    }
    return {
      kind: "found",
      candidate: {
        name,
        calories: servingCalories,
        proteinGrams,
        carbohydrateGrams,
        fatGrams,
        provider: "open_food_facts",
        externalFoodID: String(returnedBarcode),
        retrievedAt,
        nutrientBasis: "per_serving",
        servingMassGrams,
        servingVolumeMilliliters,
        servingDescription,
        ...OPEN_FOOD_FACTS_PROVENANCE,
      },
    };
  }

  const caloriesPer100 = optionalNutrient(nutriments["energy-kcal_100g"]);
  const proteinGrams = optionalNutrient(nutriments.proteins_100g);
  const carbohydrateGrams = optionalNutrient(nutriments.carbohydrates_100g);
  const fatGrams = optionalNutrient(nutriments.fat_100g);
  if (
    caloriesPer100 === null ||
    caloriesPer100 === INVALID_NUTRIENT ||
    proteinGrams === INVALID_NUTRIENT ||
    carbohydrateGrams === INVALID_NUTRIENT ||
    fatGrams === INVALID_NUTRIENT
  ) {
    return null;
  }
  const isVolumeBasis =
    boundedText(product.nutrition_data_per, 24)?.replaceAll(" ", "").toLowerCase() ===
    "100ml";
  return {
    kind: "found",
    candidate: {
      name,
      calories: caloriesPer100,
      proteinGrams,
      carbohydrateGrams,
      fatGrams,
      provider: "open_food_facts",
      externalFoodID: String(returnedBarcode),
      retrievedAt,
      nutrientBasis: isVolumeBasis ? "per_100_milliliters" : "per_100_grams",
      servingMassGrams: isVolumeBasis ? null : 100,
      servingVolumeMilliliters: isVolumeBasis ? 100 : null,
      servingDescription: isVolumeBasis ? "100 ml" : "100 g",
      ...OPEN_FOOD_FACTS_PROVENANCE,
    },
  };
}

function usdaNutrient(
  nutrients: ReadonlyArray<unknown>,
  nutrientId: number,
  unit: "KCAL" | "G",
): OptionalNutrient {
  for (const nutrient of nutrients) {
    if (
      isRecord(nutrient) &&
      nutrient.nutrientId === nutrientId &&
      typeof nutrient.unitName === "string" &&
      nutrient.unitName.toUpperCase() === unit
    ) {
      return optionalNutrient(nutrient.value);
    }
  }
  return null;
}

interface USDASearch {
  readonly query: string;
  readonly dataTypes: ReadonlyArray<string>;
  // Barcode lookups must prove the returned record carries the requested GTIN.
  // Name searches have no requested barcode, so they never apply that filter.
  readonly requestedBarcode: string | null;
}

function decodeUSDAFood(
  value: Record<string, unknown>,
  retrievedAt: string,
): BarcodeCandidate | null {
  if (
    typeof value.fdcId !== "number" ||
    !Number.isSafeInteger(value.fdcId) ||
    value.fdcId <= 0 ||
    !Array.isArray(value.foodNutrients)
  ) {
    return null;
  }
  const name = boundedText(value.description, 240);
  const caloriesPer100Grams = usdaNutrient(value.foodNutrients, 1008, "KCAL");
  if (
    name === null ||
    caloriesPer100Grams === null ||
    caloriesPer100Grams === INVALID_NUTRIENT
  ) {
    return null;
  }

  const proteinPer100Grams = usdaNutrient(value.foodNutrients, 1003, "G");
  const carbohydratesPer100Grams = usdaNutrient(value.foodNutrients, 1005, "G");
  const fatPer100Grams = usdaNutrient(value.foodNutrients, 1004, "G");
  if (
    proteinPer100Grams === INVALID_NUTRIENT ||
    carbohydratesPer100Grams === INVALID_NUTRIENT ||
    fatPer100Grams === INVALID_NUTRIENT
  ) {
    return null;
  }
  const servingMassGrams =
    typeof value.servingSizeUnit === "string" &&
      value.servingSizeUnit.trim().toLowerCase() === "g"
      ? positiveServingMass(value.servingSize)
      : null;
  const servingDescription = boundedText(value.householdServingFullText, 160);

  if (servingMassGrams !== null && servingDescription !== null) {
    const scale = servingMassGrams / 100;
    return {
      name,
      calories: roundedNutrient(caloriesPer100Grams * scale),
      proteinGrams: proteinPer100Grams === null
        ? null
        : roundedNutrient(proteinPer100Grams * scale),
      carbohydrateGrams: carbohydratesPer100Grams === null
        ? null
        : roundedNutrient(carbohydratesPer100Grams * scale),
      fatGrams: fatPer100Grams === null
        ? null
        : roundedNutrient(fatPer100Grams * scale),
      provider: "usda_fooddata_central",
      externalFoodID: String(value.fdcId),
      retrievedAt,
      nutrientBasis: "per_serving",
      servingMassGrams,
      servingVolumeMilliliters: null,
      servingDescription,
      ...USDA_PROVENANCE,
    };
  }

  return {
    name,
    calories: caloriesPer100Grams,
    proteinGrams: proteinPer100Grams,
    carbohydrateGrams: carbohydratesPer100Grams,
    fatGrams: fatPer100Grams,
    provider: "usda_fooddata_central",
    externalFoodID: String(value.fdcId),
    retrievedAt,
    nutrientBasis: "per_100_grams",
    servingMassGrams: 100,
    servingVolumeMilliliters: null,
    servingDescription: "100 g",
    ...USDA_PROVENANCE,
  };
}

function decodeUSDASearchFood(
  value: Record<string, unknown>,
  search: USDASearch,
  retrievedAt: string,
): BarcodeCandidate | null {
  if (search.requestedBarcode === null) {
    return typeof value.dataType === "string" &&
        search.dataTypes.includes(value.dataType)
      ? decodeUSDAFood(value, retrievedAt)
      : null;
  }
  return value.dataType === "Branded" &&
      exactBarcodeMatch(value.gtinUpc, search.requestedBarcode)
    ? decodeUSDAFood(value, retrievedAt)
    : null;
}

function decodeUSDASearch(
  value: unknown,
  search: USDASearch,
  retrievedAt: string,
): USDASearchPage | null {
  if (!isRecord(value) || !Array.isArray(value.foods)) {
    return null;
  }
  const totalPages = value.totalPages === undefined
    ? 1
    : typeof value.totalPages === "number" &&
        Number.isSafeInteger(value.totalPages) &&
        value.totalPages > 0
      ? value.totalPages
      : null;
  if (totalPages === null) {
    return null;
  }

  let exactMatchFound = false;
  const seenFoodIds = new Set<string>();
  const candidates: BarcodeCandidate[] = [];
  for (const food of value.foods) {
    if (!isRecord(food)) {
      continue;
    }
    if (
      search.requestedBarcode !== null &&
      food.dataType === "Branded" &&
      exactBarcodeMatch(food.gtinUpc, search.requestedBarcode)
    ) {
      exactMatchFound = true;
    }
    const candidate = decodeUSDASearchFood(food, search, retrievedAt);
    if (
      candidate !== null &&
      !seenFoodIds.has(candidate.externalFoodID) &&
      candidates.length < MAX_BARCODE_CANDIDATES
    ) {
      seenFoodIds.add(candidate.externalFoodID);
      candidates.push(candidate);
    }
  }
  return candidates.length > 0 || !exactMatchFound
    ? { candidates, totalPages }
    : null;
}

export function makeBarcodeResolver(
  configuration: BarcodeResolverConfiguration,
  fetchImplementation: Fetch = fetch,
  now: () => Date = () => new Date(),
): BarcodeResolverService {
  const openFoodFactsFields = [
    "code",
    "product_name",
    "serving_size",
    "serving_quantity",
    "serving_quantity_unit",
    "nutrition_data_per",
    "nutriments",
  ].join(",");
  const cache = new Map<
    string,
    { readonly expiresAt: number; readonly candidates: ReadonlyArray<BarcodeCandidate> }
  >();
  const persistentCache = makePersistentBarcodeCache(configuration.cacheDatabasePath);

  const rememberCandidates = (
    cacheKey: string,
    currentTime: number,
    candidates: ReadonlyArray<BarcodeCandidate>,
  ): number => {
    if (cache.size >= MAX_BARCODE_CACHE_ENTRIES) {
      const oldestKey = cache.keys().next().value;
      if (oldestKey !== undefined) {
        cache.delete(oldestKey);
      }
    }
    const expiresAt = currentTime + BARCODE_CACHE_TTL_MILLISECONDS;
    cache.set(cacheKey, { expiresAt, candidates });
    return expiresAt;
  };

  const lookupOpenFoodFacts = (
    barcode: string,
    retrievedAt: string,
  ): Effect.Effect<OpenFoodFactsResult, FoodLookupFailure> => {
    const url = new URL(
      `/api/v3/product/${encodeURIComponent(barcode)}.json`,
      configuration.openFoodFactsBaseUrl,
    );
    url.searchParams.set("fields", openFoodFactsFields);
    return fetchWithTimeout(
      fetchImplementation,
      url.toString(),
      {
        method: "GET",
        headers: {
          accept: "application/json",
          "user-agent": configuration.openFoodFactsUserAgent,
        },
      },
      configuration.timeoutMilliseconds,
    ).pipe(
      Effect.flatMap((response) => {
        if (response.status === 404) {
          return Effect.succeed<OpenFoodFactsResult>({ kind: "missing" });
        }
        if (!response.ok) {
          return Effect.fail(new FoodLookupFailure("FOOD_PROVIDER_UPSTREAM_ERROR"));
        }
        return responseJSON(response).pipe(
          Effect.flatMap((body) => {
            const result = decodeOpenFoodFactsProduct(body, barcode, retrievedAt);
            return result === null
              ? Effect.fail(new FoodLookupFailure("FOOD_PROVIDER_INVALID_RESPONSE"))
              : Effect.succeed(result);
          }),
        );
      }),
    );
  };

  const lookupUSDAPage = (
    search: USDASearch,
    retrievedAt: string,
    pageNumber: number,
  ): Effect.Effect<USDASearchPage, FoodLookupFailure> => {
    const url = new URL("/fdc/v1/foods/search", configuration.usdaBaseUrl);
    url.searchParams.set("api_key", configuration.usdaApiKey ?? "");
    return fetchWithTimeout(
      fetchImplementation,
      url.toString(),
      {
        method: "POST",
        headers: {
          accept: "application/json",
          "content-type": "application/json",
        },
        body: JSON.stringify({
          query: search.query,
          dataType: search.dataTypes,
          pageSize: USDA_PAGE_SIZE,
          pageNumber,
        }),
      },
      configuration.timeoutMilliseconds,
    ).pipe(
      Effect.flatMap((response) =>
        response.ok
          ? responseJSON(response)
          : Effect.fail(new FoodLookupFailure("FOOD_PROVIDER_UPSTREAM_ERROR")),
      ),
      Effect.flatMap((body) => {
        const page = decodeUSDASearch(body, search, retrievedAt);
        return page === null
          ? Effect.fail(new FoodLookupFailure("FOOD_PROVIDER_INVALID_RESPONSE"))
          : Effect.succeed(page);
      }),
    );
  };

  const lookupUSDA = (
    search: USDASearch,
    retrievedAt: string,
  ): Effect.Effect<ReadonlyArray<BarcodeCandidate>, FoodLookupFailure> => {
    if (configuration.usdaApiKey === null) {
      return Effect.succeed([]);
    }
    const collect = (
      pageNumber: number,
      accumulated: ReadonlyArray<BarcodeCandidate>,
    ): Effect.Effect<ReadonlyArray<BarcodeCandidate>, FoodLookupFailure> =>
      lookupUSDAPage(search, retrievedAt, pageNumber).pipe(
        Effect.flatMap((page) => {
          const byID = new Map(
            accumulated.map((candidate) => [candidate.externalFoodID, candidate]),
          );
          for (const candidate of page.candidates) {
            byID.set(candidate.externalFoodID, candidate);
          }
          const candidates = [...byID.values()].slice(0, MAX_BARCODE_CANDIDATES);
          const lastPage = Math.min(page.totalPages, MAX_USDA_SEARCH_PAGES);
          return pageNumber >= lastPage || candidates.length >= MAX_BARCODE_CANDIDATES
            ? Effect.succeed(candidates)
            : collect(pageNumber + 1, candidates);
        }),
      );
    return collect(1, []);
  };

  const resolveUncached = (
    barcode: string,
    retrievedAt: string,
  ): Effect.Effect<ReadonlyArray<BarcodeCandidate>, FoodLookupFailure> =>
    lookupOpenFoodFacts(barcode, retrievedAt).pipe(
      Effect.match({
        onFailure: (error) => ({ error, result: null as OpenFoodFactsResult | null }),
        onSuccess: (result) => ({ error: null as FoodLookupFailure | null, result }),
      }),
      Effect.flatMap(({ error: openFoodFactsError, result: openFoodFacts }) => {
        const openFoodFactsCandidates =
          openFoodFacts?.kind === "found" ? [openFoodFacts.candidate] : [];
        if (configuration.usdaApiKey === null) {
          if (openFoodFactsCandidates.length > 0) {
            return Effect.succeed(openFoodFactsCandidates);
          }
          return openFoodFactsError === null
            ? Effect.fail(new FoodLookupFailure("BARCODE_NOT_FOUND"))
            : Effect.fail(openFoodFactsError);
        }

        return lookupUSDA(
          { query: barcode, dataTypes: BARCODE_DATA_TYPES, requestedBarcode: barcode },
          retrievedAt,
        ).pipe(
          Effect.match({
            onFailure: (usdaError) => ({ candidates: null, usdaError }),
            onSuccess: (candidates) => ({
              candidates,
              usdaError: null as FoodLookupFailure | null,
            }),
          }),
          Effect.flatMap(({ candidates: usdaCandidates, usdaError }) => {
            const candidates = [
              ...openFoodFactsCandidates,
              ...(usdaCandidates ?? []),
            ].slice(0, MAX_BARCODE_CANDIDATES);
            if (candidates.length > 0) {
              return Effect.succeed(candidates);
            }
            if (openFoodFactsError !== null) {
              return Effect.fail(openFoodFactsError);
            }
            if (usdaError !== null) {
              return Effect.fail(usdaError);
            }
            return Effect.fail(new FoodLookupFailure("BARCODE_NOT_FOUND"));
          }),
        );
      }),
      Effect.flatMap((candidates) =>
        decodeBarcodeLookupResponse({
          schemaVersion: 1,
          barcode,
          candidates,
        }).pipe(Effect.map((response) => response.candidates)),
      ),
    );

  const resolve: BarcodeResolverService["resolve"] = (barcode) => {
    const normalizedBarcode = normalizeGTIN(barcode);
    if (normalizedBarcode === null) {
      return Effect.fail(new FoodLookupFailure("FOOD_PROVIDER_INVALID_RESPONSE"));
    }
    const currentDate = now();
    const cached = cache.get(normalizedBarcode);
    if (cached !== undefined && cached.expiresAt > currentDate.getTime()) {
      return Effect.succeed(cached.candidates);
    }
    cache.delete(normalizedBarcode);

    const persisted = persistentCache?.get(normalizedBarcode, currentDate.getTime());
    if (persisted !== undefined && persisted !== null) {
      cache.set(normalizedBarcode, persisted);
      return Effect.succeed(persisted.candidates);
    }

    return resolveUncached(barcode, currentDate.toISOString()).pipe(
      Effect.tap((candidates) =>
        Effect.sync(() => {
          const expiresAt = rememberCandidates(
            normalizedBarcode,
            currentDate.getTime(),
            candidates,
          );
          persistentCache?.set(normalizedBarcode, expiresAt, candidates);
        }),
      ),
    );
  };

  const searchByName: BarcodeResolverService["searchByName"] = (query) => {
    const searchQuery = query.trim();
    // An absent key means the catalogue was never consulted. Reporting that as
    // an empty result would be indistinguishable from a genuine no-match, and
    // the client would tell the user their food does not exist.
    if (configuration.usdaApiKey === null) {
      return Effect.fail(new FoodLookupFailure("FOOD_SEARCH_UNCONFIGURED"));
    }
    if (searchQuery.length === 0) {
      return Effect.succeed([]);
    }
    // Digit-only GTIN keys cannot collide with this namespace.
    const cacheKey = `${NAME_SEARCH_CACHE_KEY_PREFIX}${searchQuery.toLowerCase()}`;
    const currentDate = now();
    const cached = cache.get(cacheKey);
    if (cached !== undefined && cached.expiresAt > currentDate.getTime()) {
      return Effect.succeed(cached.candidates);
    }
    cache.delete(cacheKey);

    return lookupUSDA(
      {
        query: searchQuery,
        dataTypes: NAME_SEARCH_DATA_TYPES,
        requestedBarcode: null,
      },
      currentDate.toISOString(),
    ).pipe(
      Effect.flatMap((candidates) =>
        candidates.length === 0
          ? Effect.succeed<ReadonlyArray<BarcodeCandidate>>([])
          : decodeFoodSearchResponse({
            schemaVersion: 1,
            query: searchQuery,
            candidates,
          }).pipe(Effect.map((response) => response.candidates)),
      ),
      Effect.tap((candidates) =>
        Effect.sync(() => {
          // An empty result is a miss, not a fact worth holding for a day.
          if (candidates.length > 0) {
            rememberCandidates(cacheKey, currentDate.getTime(), candidates);
          }
        }),
      ),
    );
  };

  return BarcodeResolver.of({ resolve, searchByName });
}

export function BarcodeResolverLive(
  configuration: BarcodeResolverConfiguration,
): Layer.Layer<BarcodeResolver> {
  return Layer.succeed(BarcodeResolver, makeBarcodeResolver(configuration));
}
