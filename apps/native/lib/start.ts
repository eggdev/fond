import * as Native from '@effect/ui-native/Native';
import * as Client from '@repo/application/ui/client';
import { ClientConfigurationError } from '@repo/application/ui/client-error';
import * as FondApiOrigin from '@repo/fond/ui/api-origin';
import * as Pool from '@repo/sync/runtime/pool';
import { Effect, Layer } from 'effect';
import { KeyValueStore } from 'effect/persistence';
import Constants from 'expo-constants';
import { randomUUID } from 'expo-crypto';

import { packages } from '@/lib/packages';
import * as Server from '@/lib/server';

const isDev = typeof __DEV__ !== 'undefined' && __DEV__;

const connectionReady = Effect.callback<null>((resume) => {
  let task: ReturnType<typeof setTimeout> | undefined;
  const frame = requestAnimationFrame(() => {
    task = setTimeout(() => resume(Effect.succeed(null)), 0);
  });
  return Effect.sync(() => {
    cancelAnimationFrame(frame);
    clearTimeout(task);
  });
}).pipe(Effect.asVoid, Effect.raceFirst(Effect.sleep(500)));

/**
 * A dev build reads its run settings from the launch arguments, which iOS
 * keeps in the device settings. `devOrganization` names its organization, and
 * goes out as a header. In a dev build only, `devApiOrigin` names the API, as
 * a native journey on a pool device reaches it at the device port of the build
 * machine. See docs/contributing/setup/native.md#the-dev-server-link.
 */
const devSettings = Native.Device.useSync((device) => {
  const settings = device.module('SettingsManager')?.getConstants?.().settings;
  const text = (name: string): string | undefined => {
    const value: unknown = settings?.[name];
    return typeof value === 'string' && value ? value : undefined;
  };
  const organization = isDev ? text('devOrganization') : undefined;
  return {
    organization,
    headers: organization ? { 'x-dev-organization-id': organization } : {},
    origin: isDev ? text('devApiOrigin') : undefined,
  };
});

/** Resolves the API origin from `__DEV__` launch arguments or Expo runtime config. */
export const resolveApiOrigin: Effect.Effect<string, ClientConfigurationError> = devSettings.pipe(
  Effect.flatMap(({ origin: override }) =>
    Effect.try({
      try: () => {
        const origin: unknown = override ?? Constants.expoConfig?.extra?.['apiOrigin'];
        return Server.apiOrigin(typeof origin === 'string' ? origin : undefined);
      },
      catch: (cause) => new ClientConfigurationError({ cause }),
    }),
  ),
);

/** True when a `__DEV__` launch supplies a `devOrganization` override for native journeys. */
export const hasDevOrganization: Effect.Effect<boolean> = devSettings.pipe(
  Effect.map(({ organization }) => isDev && organization !== undefined),
);

/** Builds the sync client application Layer for the given BetterAuth Bearer token. */
export function applicationFor(token: string | null) {
  return Layer.unwrap(
    devSettings.pipe(
      Effect.flatMap(({ headers: devHeaders, origin: override }) =>
        Effect.try({
          try: () => {
            const origin: unknown = override ?? Constants.expoConfig?.extra?.['apiOrigin'];
            const resolvedOrigin = Server.apiOrigin(
              typeof origin === 'string' ? origin : undefined,
            );
            const trimmed = token?.trim() ?? '';
            const authToken = trimmed.length > 0 ? trimmed : null;
            FondApiOrigin.setApiOrigin(resolvedOrigin);
            FondApiOrigin.setAuthToken(authToken);
            const headers: globalThis.Record<string, string> = {
              ...devHeaders,
              ...(authToken ? { authorization: `Bearer ${authToken}` } : {}),
            };
            return Client.ClientApplication.layer(packages, {
              url: Server.syncUrl(resolvedOrigin),
              headers,
              connectionReady,
              stamps: { newId: randomUUID, now: Pool.deviceStamps.now },
            }).pipe(Layer.provide(KeyValueStore.layerMemory));
          },
          catch: (cause) => new ClientConfigurationError({ cause }),
        }),
      ),
    ),
  );
}

/** Native supplies its endpoint, actor headers, entropy and KeyValueStore cache. */
export const application = applicationFor(null);
