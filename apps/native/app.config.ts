import type { ConfigContext, ExpoConfig } from 'expo/config';

/**
 * kickoff: a project sets its own name, slug, scheme and identifiers here,
 * and in app.json, when it starts. The values below are placeholders.
 *
 * app.json lets the iOS app load plain HTTP from `localhost` and its
 * subdomains only. The dev servers have names such as
 * `api.<project>.localhost`, which a device resolves to itself, so the
 * exception reaches no other host.
 *
 * Android has an app ID too, so the native tools can target it. Android is not
 * proven yet: see docs/contributing/setup/native.md#android.
 */
export default function appConfig({ config }: ConfigContext): ExpoConfig {
  const development = process.env['APP_VARIANT'] === 'development';

  return {
    ...config,
    name: development ? 'Clutch Dev' : 'Clutch',
    slug: 'clutch',
    extra: { ...config.extra, apiOrigin: process.env['EXPO_PUBLIC_API_ORIGIN'] },
    ...(development ? { scheme: 'clutch-dev' } : {}),
    ios: {
      ...config.ios,
      bundleIdentifier: development ? 'dev.clutch.app.dev' : 'dev.clutch.app',
    },
    android: {
      ...config.android,
      package: development ? 'dev.clutch.app.dev' : 'dev.clutch.app',
    },
  };
}
