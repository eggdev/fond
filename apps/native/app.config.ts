import type { ConfigContext, ExpoConfig } from 'expo/config';

const defaultApiOrigin = 'https://dev-hub.taild8ff28.ts.net:8450';

const devAppTransportSecurity = {
  NSAllowsLocalNetworking: true,
  NSExceptionDomains: {
    localhost: {
      NSIncludesSubdomains: true,
      NSExceptionAllowsInsecureHTTPLoads: true,
    },
  },
};

type SplashConfig = {
  readonly image: string;
  readonly resizeMode: 'contain' | 'cover';
  readonly backgroundColor: string;
};

type FondExpoConfig = ExpoConfig & {
  readonly splash: SplashConfig;
};

/**
 * Expo configuration for Fond (`dev.eggdev.fond`).
 *
 * Development builds allow local networking and plain HTTP to `localhost`
 * subdomains (`api.<project>.localhost`); production builds strip ATS
 * exceptions so App Store submissions enforce HTTPS-only transport.
 */
export default function appConfig({ config }: ConfigContext): FondExpoConfig {
  const development = process.env['APP_VARIANT'] === 'development';
  const { NSAppTransportSecurity: _ignoredAts, ...baseInfoPlist } = config.ios?.infoPlist ?? {};

  return {
    ...config,
    name: development ? 'Fond Dev' : 'Fond',
    slug: 'fond',
    owner: 'beggers23',
    scheme: development ? 'fond-dev' : 'fond',
    icon: './assets/icon.png',
    splash: {
      image: './assets/splash-icon.png',
      resizeMode: 'contain',
      backgroundColor: '#f6f4ef',
    },
    backgroundColor: '#f6f4ef',
    userInterfaceStyle: 'automatic',
    extra: {
      ...config.extra,
      apiOrigin:
        process.env['FOND_API_ORIGIN'] ?? process.env['EXPO_PUBLIC_API_ORIGIN'] ?? defaultApiOrigin,
    },
    ios: {
      ...config.ios,
      bundleIdentifier: development ? 'dev.eggdev.fond.dev' : 'dev.eggdev.fond',
      buildNumber: config.ios?.buildNumber ?? '13',
      usesAppleSignIn: true,
      entitlements: {
        ...config.ios?.entitlements,
        'com.apple.developer.healthkit': true,
      },
      infoPlist: {
        ...baseInfoPlist,
        ITSAppUsesNonExemptEncryption: false,
        NSCameraUsageDescription:
          'Allow Fond to photograph meals and grocery receipts for automatic tracking.',
        NSPhotoLibraryUsageDescription:
          'Allow Fond to pick meal and grocery receipt photos from your library.',
        NSHealthShareUsageDescription:
          'Allow Fond to read your private body weight, steps, sleep, hydration, and activity so your daily targets stay current.',
        NSHealthUpdateUsageDescription:
          'Allow Fond to save your private logged nutrition, hydration, weigh-ins, and workouts to Apple Health.',
        ...(development ? { NSAppTransportSecurity: devAppTransportSecurity } : {}),
      },
    },
    android: {
      ...config.android,
      package: development ? 'dev.eggdev.fond.dev' : 'dev.eggdev.fond',
    },
  };
}
