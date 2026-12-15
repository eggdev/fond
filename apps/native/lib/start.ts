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
  const organization = text('devOrganization');
  return {
    headers: organization ? { 'x-dev-organization-id': organization } : {},
    origin: __DEV__ ? text('devApiOrigin') : undefined,
  };
});

/** Native supplies its endpoint, actor headers, entropy and KeyValueStore cache. */
export const application = Layer.unwrap(
  devSettings.pipe(
    Effect.flatMap(({ headers, origin: override }) =>
      Effect.try({
        try: () => {
          const origin: unknown = override ?? Constants.expoConfig?.extra?.['apiOrigin'];
          const resolvedOrigin = typeof origin === 'string' ? origin : undefined;
          FondApiOrigin.setApiOrigin(Server.apiOrigin(resolvedOrigin));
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
