import { Config, Context, Effect, Layer } from "effect";

import { isModelProvenance } from "./contracts.js";
import { StartupError } from "./errors.js";
import type { NodeAppAttestConfiguration } from "./appAttest.js";
import type { VllmClientConfiguration } from "./vllmClient.js";
import type { BarcodeResolverConfiguration } from "./barcodeResolver.js";

const DEFAULT_MODEL_REPOSITORY =
  "nvidia/Nemotron-3-Nano-Omni-30B-A3B-Reasoning-NVFP4";
const DEFAULT_MODEL_REVISION = "dc5f0b0bfddf8b6e0f5891475be9af05b80126fe";
const DEFAULT_MODEL_QUANTIZATION = "nvfp4";

export interface GatewayConfiguration {
  readonly host: "127.0.0.1";
  readonly port: 8787;
  readonly databasePath: string;
  readonly appAttest: NodeAppAttestConfiguration;
  readonly vllm: VllmClientConfiguration;
  readonly barcodeResolver: BarcodeResolverConfiguration;
}

export class GatewayConfig extends Context.Tag("fond/GatewayConfig")<
  GatewayConfig,
  GatewayConfiguration
>() {}

const RawConfig = Config.all({
  host: Config.string("FOND_GATEWAY_HOST").pipe(Config.withDefault("127.0.0.1")),
  port: Config.integer("FOND_GATEWAY_PORT").pipe(Config.withDefault(8787)),
  databasePath: Config.string("FOND_SECURITY_DATABASE_PATH").pipe(
    Config.withDefault("/var/lib/fond/security.sqlite"),
  ),
  bundleIdentifier: Config.string("FOND_APPLE_BUNDLE_ID").pipe(
    Config.withDefault("com.blockmengroup.fond"),
  ),
  teamIdentifier: Config.string("FOND_APPLE_TEAM_ID"),
  appAttestEnvironment: Config.literal("development", "production")(
    "FOND_APP_ATTEST_ENVIRONMENT",
  ).pipe(Config.withDefault("production" as const)),
  vllmBaseUrl: Config.string("FOND_VLLM_BASE_URL").pipe(
    Config.withDefault("http://vllm:8000"),
  ),
  servedModelName: Config.string("FOND_VLLM_SERVED_MODEL_NAME").pipe(
    Config.withDefault("fond-calorie-analyzer"),
  ),
  modelRepository: Config.string("FOND_MODEL_REPOSITORY").pipe(
    Config.withDefault(DEFAULT_MODEL_REPOSITORY),
  ),
  modelRevision: Config.string("FOND_MODEL_REVISION").pipe(
    Config.withDefault(DEFAULT_MODEL_REVISION),
  ),
  modelQuantization: Config.string("FOND_MODEL_QUANTIZATION").pipe(
    Config.withDefault(DEFAULT_MODEL_QUANTIZATION),
  ),
  modelTimeoutMilliseconds: Config.integer("FOND_MODEL_TIMEOUT_MILLISECONDS").pipe(
    Config.withDefault(60_000),
  ),
  openFoodFactsBaseUrl: Config.string("FOND_OPEN_FOOD_FACTS_BASE_URL").pipe(
    Config.withDefault("https://world.openfoodfacts.org"),
  ),
  openFoodFactsUserAgent: Config.string("FOND_OPEN_FOOD_FACTS_USER_AGENT").pipe(
    Config.withDefault(
      "FondGateway/1.0 (private nutrition barcode lookup; contact: fond@blockmengroup.com)",
    ),
  ),
  usdaBaseUrl: Config.string("FOND_USDA_BASE_URL").pipe(
    Config.withDefault("https://api.nal.usda.gov"),
  ),
  usdaApiKey: Config.string("FOND_USDA_API_KEY").pipe(Config.withDefault("")),
  foodProviderTimeoutMilliseconds: Config.integer(
    "FOND_FOOD_PROVIDER_TIMEOUT_MILLISECONDS",
  ).pipe(Config.withDefault(10_000)),
});

export const loadGatewayConfig: Effect.Effect<GatewayConfiguration, StartupError> = RawConfig.pipe(
  Effect.mapError(() => new StartupError("INVALID_CONFIGURATION")),
  Effect.flatMap((raw) =>
    Effect.try({
      try: (): GatewayConfiguration => {
        if (raw.host !== "127.0.0.1" || raw.port !== 8787) {
          throw new Error("gateway must remain loopback-only");
        }
        if (raw.databasePath.length === 0 || raw.databasePath.includes("\u0000")) {
          throw new Error("invalid database path");
        }
        if (
          raw.bundleIdentifier.length === 0 ||
          !/^[A-Z0-9]{10}$/.test(raw.teamIdentifier)
        ) {
          throw new Error("invalid App Attest identity");
        }
        if (
          raw.servedModelName.length === 0 ||
          raw.modelRepository.length === 0 ||
          !/^[0-9a-f]{40}$/.test(raw.modelRevision) ||
          !/^[a-z0-9][a-z0-9._-]{0,31}$/.test(raw.modelQuantization) ||
          raw.modelTimeoutMilliseconds < 1_000 ||
          raw.modelTimeoutMilliseconds > 120_000
        ) {
          throw new Error("invalid model configuration");
        }

        const baseUrl = new URL(raw.vllmBaseUrl);
        if (
          baseUrl.protocol !== "http:" ||
          baseUrl.username.length > 0 ||
          baseUrl.password.length > 0 ||
          baseUrl.pathname !== "/" ||
          baseUrl.search.length > 0 ||
          baseUrl.hash.length > 0 ||
          !["vllm", "127.0.0.1", "localhost"].includes(baseUrl.hostname)
        ) {
          throw new Error("vLLM must remain on an internal or loopback address");
        }

        const openFoodFactsBaseUrl = new URL(raw.openFoodFactsBaseUrl);
        const usdaBaseUrl = new URL(raw.usdaBaseUrl);
        const hasSafeProviderOrigin = (
          url: URL,
          expectedHostname: string,
        ): boolean =>
          url.protocol === "https:" &&
          url.hostname === expectedHostname &&
          url.username.length === 0 &&
          url.password.length === 0 &&
          url.pathname === "/" &&
          url.search.length === 0 &&
          url.hash.length === 0;
        if (
          !hasSafeProviderOrigin(
            openFoodFactsBaseUrl,
            "world.openfoodfacts.org",
          ) ||
          !hasSafeProviderOrigin(usdaBaseUrl, "api.nal.usda.gov") ||
          raw.openFoodFactsUserAgent.length < 20 ||
          raw.openFoodFactsUserAgent.length > 256 ||
          !raw.openFoodFactsUserAgent.includes("/") ||
          !raw.openFoodFactsUserAgent.includes("(") ||
          /[\r\n]/.test(raw.openFoodFactsUserAgent) ||
          raw.usdaApiKey.length > 256 ||
          /\s/.test(raw.usdaApiKey) ||
          raw.foodProviderTimeoutMilliseconds < 500 ||
          raw.foodProviderTimeoutMilliseconds > 30_000
        ) {
          throw new Error("invalid food provider configuration");
        }

        const provenance =
          `${raw.modelRepository}@${raw.modelRevision}#${raw.modelQuantization}`;
        if (!isModelProvenance(provenance)) {
          throw new Error("invalid model provenance");
        }

        return GatewayConfig.of({
          host: raw.host,
          port: raw.port,
          databasePath: raw.databasePath,
          appAttest: {
            bundleIdentifier: raw.bundleIdentifier,
            teamIdentifier: raw.teamIdentifier,
            environment: raw.appAttestEnvironment,
          },
          vllm: {
            baseUrl,
            servedModelName: raw.servedModelName,
            provenance,
            timeoutMilliseconds: raw.modelTimeoutMilliseconds,
          },
          barcodeResolver: {
            openFoodFactsBaseUrl,
            openFoodFactsUserAgent: raw.openFoodFactsUserAgent,
            usdaBaseUrl,
            usdaApiKey: raw.usdaApiKey.length === 0 ? null : raw.usdaApiKey,
            timeoutMilliseconds: raw.foodProviderTimeoutMilliseconds,
            cacheDatabasePath: `${raw.databasePath}.barcode-cache`,
          },
        });
      },
      catch: () => new StartupError("INVALID_CONFIGURATION"),
    }),
  ),
);

export const GatewayConfigLive = Layer.effect(GatewayConfig, loadGatewayConfig);
