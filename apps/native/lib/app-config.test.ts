import { expect, test } from 'bun:test';

import appConfig from '@/app.config';

type EnvSnapshot = {
  readonly APP_VARIANT?: string | undefined;
  readonly EAS_BUILD_PROFILE?: string | undefined;
  readonly FOND_API_ORIGIN?: string | undefined;
  readonly EXPO_PUBLIC_API_ORIGIN?: string | undefined;
  readonly NODE_ENV: 'development' | 'production' | 'test';
};

function applyEnv(values: EnvSnapshot): void {
  if (values.APP_VARIANT === undefined) {
    delete process.env['APP_VARIANT'];
  } else {
    process.env['APP_VARIANT'] = values.APP_VARIANT;
  }
  if (values.EAS_BUILD_PROFILE === undefined) {
    delete process.env['EAS_BUILD_PROFILE'];
  } else {
    process.env['EAS_BUILD_PROFILE'] = values.EAS_BUILD_PROFILE;
  }
  if (values.FOND_API_ORIGIN === undefined) {
    delete process.env['FOND_API_ORIGIN'];
  } else {
    process.env['FOND_API_ORIGIN'] = values.FOND_API_ORIGIN;
  }
  if (values.EXPO_PUBLIC_API_ORIGIN === undefined) {
    delete process.env['EXPO_PUBLIC_API_ORIGIN'];
  } else {
    process.env['EXPO_PUBLIC_API_ORIGIN'] = values.EXPO_PUBLIC_API_ORIGIN;
  }
  process.env.NODE_ENV = values.NODE_ENV;
}

function withEnv<T>(overrides: EnvSnapshot, run: () => T): T {
  const currentNodeEnv = process.env.NODE_ENV;
  const savedNodeEnv: EnvSnapshot['NODE_ENV'] =
    currentNodeEnv === 'development' || currentNodeEnv === 'production' ? currentNodeEnv : 'test';
  const saved: EnvSnapshot = {
    APP_VARIANT: process.env['APP_VARIANT'],
    EAS_BUILD_PROFILE: process.env['EAS_BUILD_PROFILE'],
    FOND_API_ORIGIN: process.env['FOND_API_ORIGIN'],
    EXPO_PUBLIC_API_ORIGIN: process.env['EXPO_PUBLIC_API_ORIGIN'],
    NODE_ENV: savedNodeEnv,
  };
  applyEnv(overrides);
  try {
    return run();
  } finally {
    applyEnv(saved);
  }
}

test('Expo runtime configuration embeds the explicit API origin and preserves project extras', () => {
  withEnv(
    {
      APP_VARIANT: undefined,
      EAS_BUILD_PROFILE: undefined,
      FOND_API_ORIGIN: undefined,
      EXPO_PUBLIC_API_ORIGIN: 'https://api.example.com',
      NODE_ENV: 'production',
    },
    () => {
      const config = appConfig({
        projectRoot: '/project',
        staticConfigPath: null,
        packageJsonPath: null,
        config: { name: 'Clutch', slug: 'clutch', extra: { projectSetting: true } },
      });
      expect(config.extra).toEqual({ apiOrigin: 'https://api.example.com', projectSetting: true });
      expect(config.ios?.infoPlist?.['NSAppTransportSecurity']).toBeUndefined();
    },
  );
});

test('simulator Debug and localhost Release builds preserve localhost ATS exceptions while production strips them', () => {
  const expectedAts = {
    NSAllowsLocalNetworking: true,
    NSExceptionDomains: {
      localhost: {
        NSIncludesSubdomains: true,
        NSExceptionAllowsInsecureHTTPLoads: true,
      },
    },
  };

  withEnv(
    {
      APP_VARIANT: undefined,
      EAS_BUILD_PROFILE: undefined,
      FOND_API_ORIGIN: undefined,
      EXPO_PUBLIC_API_ORIGIN: undefined,
      NODE_ENV: 'development',
    },
    () => {
      const debugConfig = appConfig({
        projectRoot: '/project',
        staticConfigPath: null,
        packageJsonPath: null,
        config: { name: 'Fond', slug: 'fond' },
      });
      expect(debugConfig.ios?.bundleIdentifier).toBe('dev.eggdev.fond');
      expect(debugConfig.scheme).toBe('fond');
      expect(debugConfig.ios?.infoPlist?.['NSAppTransportSecurity']).toEqual(expectedAts);
    },
  );

  withEnv(
    {
      APP_VARIANT: undefined,
      EAS_BUILD_PROFILE: undefined,
      FOND_API_ORIGIN: undefined,
      EXPO_PUBLIC_API_ORIGIN: 'http://api.fond.localhost:11355',
      NODE_ENV: 'production',
    },
    () => {
      const localRelease = appConfig({
        projectRoot: '/project',
        staticConfigPath: null,
        packageJsonPath: null,
        config: { name: 'Fond', slug: 'fond' },
      });
      expect(localRelease.ios?.infoPlist?.['NSAppTransportSecurity']).toEqual(expectedAts);
    },
  );

  withEnv(
    {
      APP_VARIANT: undefined,
      EAS_BUILD_PROFILE: 'production',
      FOND_API_ORIGIN: undefined,
      EXPO_PUBLIC_API_ORIGIN: 'http://api.fond.localhost:11355',
      NODE_ENV: 'development',
    },
    () => {
      const prodProfile = appConfig({
        projectRoot: '/project',
        staticConfigPath: null,
        packageJsonPath: null,
        config: { name: 'Fond', slug: 'fond' },
      });
      expect(prodProfile.ios?.infoPlist?.['NSAppTransportSecurity']).toBeUndefined();
    },
  );
});
