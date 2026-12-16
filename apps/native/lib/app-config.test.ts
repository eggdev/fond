import { expect, test } from 'bun:test';

import appConfig from '@/app.config';

test('Expo runtime configuration embeds the explicit API origin and preserves project extras', () => {
  const previous = process.env['EXPO_PUBLIC_API_ORIGIN'];
  try {
    process.env['EXPO_PUBLIC_API_ORIGIN'] = 'https://api.example.com';
    const config = appConfig({
      projectRoot: '/project',
      staticConfigPath: null,
      packageJsonPath: null,
      config: { name: 'Clutch', slug: 'clutch', extra: { projectSetting: true } },
    });
    expect(config.extra).toEqual({ apiOrigin: 'https://api.example.com', projectSetting: true });
    expect(config.ios?.usesAppleSignIn).toBe(true);
    expect(config.ios?.buildNumber).toBe('11');
  } finally {
    if (previous === undefined) {
      delete process.env['EXPO_PUBLIC_API_ORIGIN'];
    } else {
      process.env['EXPO_PUBLIC_API_ORIGIN'] = previous;
    }
  }
});
