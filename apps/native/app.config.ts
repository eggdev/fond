import type { ConfigContext, ExpoConfig } from 'expo/config';

const defaultApiOrigin = 'https://dev-hub.taild8ff28.ts.net:8450';

/**
 * Expo configuration for Fond (`dev.eggdev.fond`).
 *
 * app.json lets the iOS app load plain HTTP from `localhost` and its
 * subdomains only. The dev servers have names such as
 * `api.<project>.localhost`, which a device resolves to itself, so the
 * exception reaches no other host.
 */
export default function appConfig({ config }: ConfigContext): ExpoConfig {
  const development = process.env['APP_VARIANT'] === 'development';

  return {
    ...config,
    name: development ? 'Fond Dev' : 'Fond',
    slug: 'fond',
    owner: 'beggers23',
    scheme: development ? 'fond-dev' : 'fond',
    icon: './assets/icon.png',
    backgroundColor: '#08090a',
    userInterfaceStyle: 'dark',
    extra: {
      ...config.extra,
      apiOrigin:
        process.env['FOND_API_ORIGIN'] ?? process.env['EXPO_PUBLIC_API_ORIGIN'] ?? defaultApiOrigin,
    },
    ios: {
      ...config.ios,
      bundleIdentifier: development ? 'dev.eggdev.fond.dev' : 'dev.eggdev.fond',
      buildNumber: config.ios?.buildNumber ?? '10',
      usesAppleSignIn: true,
      infoPlist: {
        ...config.ios?.infoPlist,
        ITSAppUsesNonExemptEncryption: false,
        NSCameraUsageDescription:
          'Allow Fond to photograph meals and grocery receipts for automatic tracking.',
        NSPhotoLibraryUsageDescription:
          'Allow Fond to pick meal and grocery receipt photos from your library.',
      },
    },
    android: {
      ...config.android,
      package: development ? 'dev.eggdev.fond.dev' : 'dev.eggdev.fond',
    },
  };
}
