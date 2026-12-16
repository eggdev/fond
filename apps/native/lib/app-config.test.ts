import { expect, test } from 'bun:test';

import appConfig from '@/app.config';

test('Expo runtime configuration embeds the explicit API origin, strips ATS in production, and sets warm light splash', () => {
  const previousOrigin = process.env['EXPO_PUBLIC_API_ORIGIN'];
  const previousVariant = process.env['APP_VARIANT'];
  try {
    delete process.env['APP_VARIANT'];
    process.env['EXPO_PUBLIC_API_ORIGIN'] = 'https://api.example.com';
    const prodConfig = appConfig({
      projectRoot: '/project',
      staticConfigPath: null,
      packageJsonPath: null,
      config: {
        name: 'Clutch',
        slug: 'clutch',
        extra: { projectSetting: true },
        ios: { infoPlist: { NSAppTransportSecurity: { NSAllowsLocalNetworking: true } } },
      },
    });
    expect(prodConfig.extra).toEqual({
      apiOrigin: 'https://api.example.com',
      projectSetting: true,
    });
    expect(prodConfig.ios?.usesAppleSignIn).toBe(true);
    expect(prodConfig.ios?.buildNumber).toBe('12');
    expect(prodConfig.ios?.entitlements?.['com.apple.developer.healthkit']).toBe(true);
    expect(typeof prodConfig.ios?.infoPlist?.['NSHealthShareUsageDescription']).toBe('string');
    expect(typeof prodConfig.ios?.infoPlist?.['NSHealthUpdateUsageDescription']).toBe('string');
    expect(prodConfig.ios?.infoPlist?.['NSAppTransportSecurity']).toBeUndefined();
    expect(prodConfig.splash).toEqual({
      image: './assets/splash-icon.png',
      resizeMode: 'contain',
      backgroundColor: '#f6f4ef',
    });

    process.env['APP_VARIANT'] = 'development';
    const devConfig = appConfig({
      projectRoot: '/project',
      staticConfigPath: null,
      packageJsonPath: null,
      config: { name: 'Clutch', slug: 'clutch' },
    });
    expect(devConfig.ios?.infoPlist?.['NSAppTransportSecurity']).toEqual({
      NSAllowsLocalNetworking: true,
      NSExceptionDomains: {
        localhost: {
          NSIncludesSubdomains: true,
          NSExceptionAllowsInsecureHTTPLoads: true,
        },
      },
    });
  } finally {
    if (previousOrigin === undefined) {
      delete process.env['EXPO_PUBLIC_API_ORIGIN'];
    } else {
      process.env['EXPO_PUBLIC_API_ORIGIN'] = previousOrigin;
    }
    if (previousVariant === undefined) {
      delete process.env['APP_VARIANT'];
    } else {
      process.env['APP_VARIANT'] = previousVariant;
    }
  }
});
