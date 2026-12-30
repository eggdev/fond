import type { ConfigContext, ExpoConfig } from 'expo/config';

const defaultApiOrigin = 'https://fond.eggdev.workers.dev';

const devAppTransportSecurity = {
  NSAllowsLocalNetworking: true,
  NSExceptionDomains: {
    localhost: {
      NSIncludesSubdomains: true,
      NSExceptionAllowsInsecureHTTPLoads: true,
    },
  },
};

/**
 * Expo configuration for Fond (`dev.eggdev.fond`, version `2.0.0`, build `14`).
 *
 * Development builds allow local networking and plain HTTP to `localhost`
 * subdomains (`api.<project>.localhost`); production builds strip ATS
 * exceptions so TestFlight and App Store submissions enforce HTTPS-only transport.
 */
const localhostOrigin = /^https?:\/\/(?:[^/]+\.)?localhost(?::\d+)?(?:\/|$)/u;

/**
 * Whether `Info.plist` keeps local networking and `localhost` HTTP exceptions.
 *
 * Simulator Debug builds and local Release simulator builds targeting a
 * `localhost` / `*.localhost` dev origin need ATS exceptions so React Native's
 * `RCTBundleURLProvider` and local sync sockets can reach Metro and the local
 * API over HTTP. Production App Store / TestFlight builds strip ATS exceptions
 * so distributed binaries enforce HTTPS-only transport.
 */
function allowsLocalTransport(apiOrigin: string): boolean {
  if (process.env['EAS_BUILD_PROFILE'] === 'production') {
    return false;
  }
  if (process.env['APP_VARIANT'] === 'development') {
    return true;
  }
  if (process.env['NODE_ENV'] === 'production') {
    return localhostOrigin.test(apiOrigin);
  }
  return true;
}

export default function appConfig({ config }: ConfigContext): ExpoConfig {
  const development = process.env['APP_VARIANT'] === 'development';
  const { NSAppTransportSecurity: _ignoredAts, ...baseInfoPlist } = config.ios?.infoPlist ?? {};
  const apiOrigin =
    process.env['FOND_API_ORIGIN'] ?? process.env['EXPO_PUBLIC_API_ORIGIN'] ?? defaultApiOrigin;
  const localTransport = allowsLocalTransport(apiOrigin);

  return {
    ...config,
    name: development ? 'Fond Dev' : 'Fond',
    slug: 'fond',
    owner: 'beggers23',
    scheme: development ? 'fond-dev' : 'fond',
    icon: './assets/icon.png',
    backgroundColor: '#f6f4ef',
    userInterfaceStyle: 'automatic',
    extra: { ...config.extra, apiOrigin },
    ios: {
      ...config.ios,
      bundleIdentifier: development ? 'dev.eggdev.fond.dev' : 'dev.eggdev.fond',
      buildNumber: config.ios?.buildNumber ?? '14',
      supportsTablet: true,
      usesAppleSignIn: true,
      entitlements: {
        ...config.ios?.entitlements,
        'com.apple.developer.healthkit': true,
      },
      infoPlist: {
        ...baseInfoPlist,
        ITSAppUsesNonExemptEncryption: false,
        ...(localTransport ? { NSAppTransportSecurity: devAppTransportSecurity } : {}),
      },
    },
    android: {
      ...config.android,
      package: development ? 'dev.eggdev.fond.dev' : 'dev.eggdev.fond',
      versionCode: config.android?.versionCode ?? 14,
      adaptiveIcon: {
        foregroundImage: './assets/adaptive-icon.png',
        backgroundColor: '#f6f4ef',
      },
    },
  };
}
