import type { ConfigContext, ExpoConfig } from "expo/config";

const DEFAULT_API_ORIGIN = "https://dev-hub.taild8ff28.ts.net:8449";

export default function appConfig({ config }: ConfigContext): ExpoConfig {
  const isDev = process.env.APP_VARIANT === "development";
  const baseBundleId = config.ios?.bundleIdentifier ?? "dev.eggdev.fond";
  const basePackage = config.android?.package ?? "dev.eggdev.fond";
  const apiOrigin = process.env.EXPO_PUBLIC_API_ORIGIN?.trim() || DEFAULT_API_ORIGIN;

  const atsConfig = isDev
    ? {
        NSAllowsLocalNetworking: true,
        NSExceptionDomains: {
          localhost: {
            NSIncludesSubdomains: true,
            NSExceptionAllowsInsecureHTTPLoads: true,
          },
          "127.0.0.1": {
            NSIncludesSubdomains: false,
            NSExceptionAllowsInsecureHTTPLoads: true,
          },
        },
      }
    : {
        NSAllowsLocalNetworking: true,
      };

  return {
    ...config,
    name: isDev ? "Fond Dev" : (config.name ?? "Fond"),
    slug: config.slug ?? "fond",
    owner: config.owner ?? "beggers23",
    scheme: isDev ? "fond-dev" : (config.scheme ?? "fond"),
    ios: {
      ...config.ios,
      supportsTablet: true,
      bundleIdentifier: isDev ? `${baseBundleId}.dev` : baseBundleId,
      config: {
        ...config.ios?.config,
        usesNonExemptEncryption: false,
      },
      infoPlist: {
        ...config.ios?.infoPlist,
        ITSAppUsesNonExemptEncryption: false,
        NSAppTransportSecurity: atsConfig,
      },
    },
    android: {
      ...config.android,
      package: isDev ? `${basePackage}.dev` : basePackage,
    },
    extra: {
      ...config.extra,
      apiOrigin,
      appVariant: isDev ? "development" : "production",
    },
  };
}
