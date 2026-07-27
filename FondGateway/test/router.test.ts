import { HttpApp, HttpRouter } from "@effect/platform";
import { Effect, Layer } from "effect";
import { afterAll, beforeEach, describe, expect, it } from "vitest";

import { BarcodeResolver } from "../src/barcodeResolver.js";
import { FoodLookupFailure, ModelFailure, SecurityStateError } from "../src/errors.js";
import { InstallationSecurityCore } from "../src/securityCore.js";
import { makeGatewayRouter } from "../src/router.js";
import { VllmClient } from "../src/vllmClient.js";

const keyId = Buffer.alloc(32, 0x41).toString("base64");
const assertion = Buffer.from("assertion").toString("base64");
const requestId = "123e4567-e89b-42d3-a456-426614174000";
const calls: string[] = [];

const SecurityLayer = Layer.succeed(
  InstallationSecurityCore,
  InstallationSecurityCore.of({
    enforceRateLimit: Effect.sync(() => {
      calls.push("rate-limit");
    }),
    checkHealth: Effect.sync(() => {
      calls.push("security-health");
    }),
    performMaintenance: Effect.void,
    issueChallenge: (receivedKeyId) => {
      calls.push(`challenge:${receivedKeyId}`);
      return Effect.succeed({ challenge: "issued-challenge", expiresAt: 1_890_000_000_000 });
    },
    attest: (input) => {
      calls.push(`attest:${input.keyId}:${new TextDecoder().decode(input.attestation)}`);
      return Effect.void;
    },
    authorizeAnalyze: (input) => {
      calls.push(`analyze:${input.keyId}:${new TextDecoder().decode(input.assertion)}`);
      return Effect.void;
    },
    authorizeBarcode: (input) => {
      calls.push(`authorize-barcode:${input.keyId}:${new TextDecoder().decode(input.assertion)}`);
      return Effect.void;
    },
    authorizeFoodSearch: (input) => {
      calls.push(
        `authorize-search:${input.keyId}:${new TextDecoder().decode(input.assertion)}`,
      );
      return Effect.void;
    },
  }),
);

const VllmLayer = Layer.succeed(
  VllmClient,
  VllmClient.of({
    checkHealth: Effect.void,
    analyze: () =>
      Effect.succeed({
        schemaVersion: 3,
        model:
          "nvidia/Nemotron-3-Nano-Omni-30B-A3B-Reasoning-NVFP4@dc5f0b0bfddf8b6e0f5891475be9af05b80126fe#nvfp4",
        items: [
          {
            name: "Toast",
            amount: 1,
            unit: "slice",
            calories: 100,
            proteinGrams: 3,
            carbohydrateGrams: 18,
            fatGrams: 2,
            confidence: "medium",
            sourceKind: "model_estimated",
          },
        ],
        nutritionLabel: null,
        calorieRange: { lower: 90, upper: 120 },
        clarificationPrompts: [],
      }),
  }),
);

const BarcodeLayer = Layer.succeed(
  BarcodeResolver,
  BarcodeResolver.of({
    resolve: (barcode) => {
      calls.push(`barcode:${barcode}`);
      return Effect.succeed([{
        name: "Hazelnut spread",
        calories: 200,
        proteinGrams: 2,
        carbohydrateGrams: 22,
        fatGrams: 11,
        provider: "open_food_facts",
        externalFoodID: barcode,
        retrievedAt: "2026-07-24T12:00:00.000Z",
        nutrientBasis: "per_serving",
        servingMassGrams: 37,
        servingVolumeMilliliters: null,
        attribution: "Open Food Facts contributors",
        license: "Open Database License (ODbL) v1.0",
        licenseURL: "https://opendatacommons.org/licenses/odbl/1-0/",
        servingDescription: "2 tbsp (37 g)",
      }]);
    },
    searchByName: (query) => {
      calls.push(`search:${query}`);
      return Effect.succeed([{
        name: "Chicken thigh, cooked, roasted",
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
      }]);
    },
  }),
);

const app = Effect.runSync(HttpRouter.toHttpApp(makeGatewayRouter()));
const web = HttpApp.toWebHandlerLayer(
  app,
  Layer.merge(Layer.merge(SecurityLayer, VllmLayer), BarcodeLayer),
);
afterAll(() => web.dispose());

function post(path: string, body: unknown, headers: HeadersInit = {}): Promise<Response> {
  return web.handler(
    new Request(`http://127.0.0.1${path}`, {
      method: "POST",
      headers: { "content-type": "application/json", ...headers },
      body: JSON.stringify(body),
    }),
  );
}

function analyzeBody() {
  return {
    schemaVersion: 3,
    requestId,
    mode: "meal",
    imageBase64: "/9j/2Q==",
    mimeType: "image/jpeg",
    imageSHA256: "32461d5bd1773012acef0ba15636752949bd7c2ce50f9172159d9f56cf0dd9af",
    hints: null,
    challenge: "issued-challenge",
  };
}

function barcodeBody() {
  return {
    schemaVersion: 1,
    requestId,
    barcode: "3017620422003",
    challenge: "issued-challenge",
  };
}

beforeEach(() => {
  calls.length = 0;
});

describe("FondGateway router", () => {
  it("preserves challenge and attestation contracts", async () => {
    const challengeResponse = await post("/v1/attest/challenge", { keyId });
    expect(challengeResponse.status).toBe(200);
    expect(await challengeResponse.json()).toEqual({
      schemaVersion: 1,
      challenge: "issued-challenge",
      expiresAt: 1_890_000_000_000,
    });
    expect(calls.filter((call) => call === "rate-limit")).toHaveLength(1);

    const attestResponse = await post("/v1/attest", {
      keyId,
      challenge: "issued-challenge",
      attestation: Buffer.from("attestation").toString("base64"),
    });
    expect(attestResponse.status).toBe(204);
    expect(calls.filter((call) => call === "rate-limit")).toHaveLength(2);
    expect(calls).toContain(`attest:${keyId}:attestation`);
  });

  it("authorizes once and returns the strict model response", async () => {
    const response = await post("/v1/analyze", analyzeBody(), {
      "x-app-attest-key-id": keyId,
      "x-app-attest-assertion": assertion,
    });

    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(await response.json()).toMatchObject({
      schemaVersion: 3,
      items: [{ name: "Toast" }],
    });
    expect(calls).toContain(`analyze:${keyId}:assertion`);
    expect(calls.filter((call) => call === "rate-limit")).toHaveLength(1);
  });

  it("accepts a signed text-only meal request", async () => {
    const response = await post("/v1/analyze", {
      ...analyzeBody(),
      imageBase64: null,
      mimeType: null,
      imageSHA256: null,
      hints: "Lunch: turkey sandwich and an apple",
    }, {
      "x-app-attest-key-id": keyId,
      "x-app-attest-assertion": assertion,
    });

    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      schemaVersion: 3,
      items: [{ name: "Toast" }],
    });
  });

  it("authorizes and returns a strict normalized barcode candidate", async () => {
    const response = await post("/v1/barcode", barcodeBody(), {
      "x-app-attest-key-id": keyId,
      "x-app-attest-assertion": assertion,
    });

    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(await response.json()).toEqual({
      schemaVersion: 1,
      barcode: "3017620422003",
      candidates: [{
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
      }],
    });
    expect(calls).toContain(`authorize-barcode:${keyId}:assertion`);
    expect(calls).toContain("barcode:3017620422003");
  });

  it.each([
    ["bad checksum", { ...barcodeBody(), barcode: "3017620422004" }, 400, "INVALID_BARCODE"],
    ["excess property", { ...barcodeBody(), userID: "private" }, 400, "INVALID_BARCODE"],
    ["oversized body", { ...barcodeBody(), extra: "x".repeat(17_000) }, 413, "REQUEST_TOO_LARGE"],
  ])("rejects %s before authorization or provider calls", async (_name, body, status, code) => {
    const response = await post("/v1/barcode", body, {
      "x-app-attest-key-id": keyId,
      "x-app-attest-assertion": assertion,
    });

    expect(response.status).toBe(status);
    expect(await response.json()).toEqual({
      schemaVersion: 1,
      error: { code, requestId: null },
    });
    expect(calls.some((call) => call.startsWith("authorize-barcode:"))).toBe(false);
    expect(calls.some((call) => call.startsWith("barcode:"))).toBe(false);
  });

  it("requires App Attest authorization before provider resolution", async () => {
    const response = await post("/v1/barcode", barcodeBody());

    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({
      schemaVersion: 1,
      error: { code: "key_invalid", requestId },
    });
    expect(calls.some((call) => call.startsWith("barcode:"))).toBe(false);
  });

  it("returns a typed not-found response without provider details", async () => {
    const missingBarcode = Layer.succeed(
      BarcodeResolver,
      BarcodeResolver.of({
        resolve: () => Effect.fail(new FoodLookupFailure("BARCODE_NOT_FOUND")),
        searchByName: () => Effect.succeed([]),
      }),
    );
    const missingWeb = HttpApp.toWebHandlerLayer(
      app,
      Layer.merge(Layer.merge(SecurityLayer, VllmLayer), missingBarcode),
    );
    try {
      const response = await missingWeb.handler(
        new Request("http://127.0.0.1/v1/barcode", {
          method: "POST",
          headers: {
            "content-type": "application/json",
            "x-app-attest-key-id": keyId,
            "x-app-attest-assertion": assertion,
          },
          body: JSON.stringify(barcodeBody()),
        }),
      );
      expect(response.status).toBe(404);
      expect(await response.json()).toEqual({
        schemaVersion: 1,
        error: { code: "BARCODE_NOT_FOUND", requestId },
      });
    } finally {
      await missingWeb.dispose();
    }
  });

  it.each([
    ["unknown path", new Request("http://127.0.0.1/nope"), 404, "NOT_FOUND"],
    [
      "wrong method",
      new Request("http://127.0.0.1/v1/analyze", { method: "GET" }),
      405,
      "METHOD_NOT_ALLOWED",
    ],
    [
      "wrong content type",
      new Request("http://127.0.0.1/v1/analyze", {
        method: "POST",
        headers: { "content-type": "text/plain" },
        body: "{}",
      }),
      415,
      "INVALID_CONTENT_TYPE",
    ],
  ])("returns the stable privacy-safe response for %s", async (_name, request, status, code) => {
    const response = await web.handler(request);
    expect(response.status).toBe(status);
    expect(await response.json()).toEqual({
      schemaVersion: 1,
      error: { code, requestId: null },
    });
  });

  it("preserves the request ID on model errors", async () => {
    const failingModel = Layer.succeed(
      VllmClient,
      VllmClient.of({
        checkHealth: Effect.void,
        analyze: () => Effect.fail(new ModelFailure("MODEL_TIMEOUT")),
      }),
    );
    const failingWeb = HttpApp.toWebHandlerLayer(
      app,
      Layer.merge(Layer.merge(SecurityLayer, failingModel), BarcodeLayer),
    );

    try {
      const response = await failingWeb.handler(
        new Request("http://127.0.0.1/v1/analyze", {
          method: "POST",
          headers: {
            "content-type": "application/json",
            "x-app-attest-key-id": keyId,
            "x-app-attest-assertion": assertion,
          },
          body: JSON.stringify(analyzeBody()),
        }),
      );
      expect(response.status).toBe(504);
      expect(await response.json()).toEqual({
        schemaVersion: 1,
        error: { code: "MODEL_TIMEOUT", requestId },
      });
    } finally {
      await failingWeb.dispose();
    }
  });

  it("reports liveness separately and requires model plus security readiness", async () => {
    await expect(web.handler(new Request("http://127.0.0.1/health"))).resolves.toMatchObject({
      status: 200,
    });
    await expect(web.handler(new Request("http://127.0.0.1/ready"))).resolves.toMatchObject({
      status: 200,
    });
    expect(calls).toContain("security-health");

    const unavailableSecurity = Layer.succeed(
      InstallationSecurityCore,
      InstallationSecurityCore.of({
        enforceRateLimit: Effect.void,
        checkHealth: Effect.fail(
          new SecurityStateError("SECURITY_STORAGE_UNAVAILABLE"),
        ),
        performMaintenance: Effect.void,
        issueChallenge: () =>
          Effect.succeed({ challenge: "unused", expiresAt: 0 }),
        attest: () => Effect.void,
        authorizeAnalyze: () => Effect.void,
        authorizeBarcode: () => Effect.void,
        authorizeFoodSearch: () => Effect.void,
      }),
    );
    const unavailableWeb = HttpApp.toWebHandlerLayer(
      app,
      Layer.merge(Layer.merge(unavailableSecurity, VllmLayer), BarcodeLayer),
    );
    try {
      await expect(
        unavailableWeb.handler(new Request("http://127.0.0.1/ready")),
      ).resolves.toMatchObject({ status: 503 });
    } finally {
      await unavailableWeb.dispose();
    }
  });
});
