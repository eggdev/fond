import { ConfigProvider, Effect } from "effect";
import { describe, expect, it } from "vitest";

import { GatewayConfig, loadGatewayConfig } from "../src/config.js";

const base = new Map([
  ["FOND_APPLE_TEAM_ID", "ABC123DEF4"],
]);

async function load(overrides: ReadonlyArray<readonly [string, string]> = []) {
  const provider = ConfigProvider.fromMap(new Map([...base, ...overrides]));
  return Effect.runPromise(loadGatewayConfig.pipe(Effect.withConfigProvider(provider)));
}

describe("Gateway Config", () => {
  it("loads the pinned private defaults through Effect Config", async () => {
    await expect(load()).resolves.toEqual(
      GatewayConfig.of({
        host: "127.0.0.1",
        port: 8787,
        databasePath: "/var/lib/fond/security.sqlite",
        appAttest: {
          bundleIdentifier: "com.blockmengroup.fond",
          teamIdentifier: "ABC123DEF4",
          environment: "production",
        },
        vllm: {
          baseUrl: new URL("http://vllm:8000"),
          servedModelName: "fond-calorie-analyzer",
          provenance:
            "nvidia/Nemotron-3-Nano-Omni-30B-A3B-Reasoning-NVFP4@dc5f0b0bfddf8b6e0f5891475be9af05b80126fe#nvfp4",
          timeoutMilliseconds: 60_000,
        },
        barcodeResolver: {
          openFoodFactsBaseUrl: new URL("https://world.openfoodfacts.org"),
          openFoodFactsUserAgent:
            "FondGateway/1.0 (private nutrition barcode lookup; contact: fond@blockmengroup.com)",
          usdaBaseUrl: new URL("https://api.nal.usda.gov"),
          usdaApiKey: null,
          timeoutMilliseconds: 10_000,
          cacheDatabasePath: "/var/lib/fond/security.sqlite.barcode-cache",
        },
      }),
    );
  });

  it.each([
    ["LAN gateway bind", [["FOND_GATEWAY_HOST", "0.0.0.0"]]],
    ["wrong gateway port", [["FOND_GATEWAY_PORT", "8080"]]],
    ["LAN vLLM URL", [["FOND_VLLM_BASE_URL", "http://192.168.1.2:8000"]]],
    ["credentialed vLLM URL", [["FOND_VLLM_BASE_URL", "http://user:pass@vllm:8000"]]],
    ["invalid model revision", [["FOND_MODEL_REVISION", "main"]]],
    ["missing Apple team ID", [["FOND_APPLE_TEAM_ID", ""]]],
    ["non-TLS Open Food Facts URL", [["FOND_OPEN_FOOD_FACTS_BASE_URL", "http://world.openfoodfacts.org"]]],
    ["lookalike USDA host", [["FOND_USDA_BASE_URL", "https://api.nal.usda.gov.example.com"]]],
    ["unsafe provider User-Agent", [["FOND_OPEN_FOOD_FACTS_USER_AGENT", "Fond\r\nX-Leak: yes"]]],
    ["whitespace USDA key", [["FOND_USDA_API_KEY", "secret key"]]],
    ["provider timeout too high", [["FOND_FOOD_PROVIDER_TIMEOUT_MILLISECONDS", "30001"]]],
  ] as const)("rejects %s", async (_name, overrides) => {
    await expect(
      Effect.runPromise(
        loadGatewayConfig.pipe(
          Effect.withConfigProvider(ConfigProvider.fromMap(new Map([...base, ...overrides]))),
          Effect.flip,
        ),
      ),
    ).resolves.toMatchObject({ code: "INVALID_CONFIGURATION" });
  });

  it("loads an optional server-only USDA key and descriptive User-Agent", async () => {
    const configuration = await load([
      ["FOND_USDA_API_KEY", "server-held-key"],
      [
        "FOND_OPEN_FOOD_FACTS_USER_AGENT",
        "Fond/2.0 (barcode lookup; contact: support@example.com)",
      ],
    ]);

    expect(configuration.barcodeResolver).toMatchObject({
      usdaApiKey: "server-held-key",
      openFoodFactsUserAgent:
        "Fond/2.0 (barcode lookup; contact: support@example.com)",
    });
  });
});
