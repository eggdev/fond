import * as Client from '@repo/application/ui/client';
import { ClientConfigurationError } from '@repo/application/ui/client-error';
import * as ProfileStore from '@repo/identity/runtime/profile-store';
import * as Cache from '@repo/sync/runtime/cache';
import { Effect, Layer } from 'effect';

import { connectionReady } from '@/lib/connection-schedule';
import { packages } from '@/lib/packages';
import { syncUrl } from '@/lib/server';

/** The browser contributes Web Storage KeyValueStore and endpoint configuration. */
export const application = Layer.unwrap(
  Effect.try({
    try: () =>
      Client.ClientApplication.layer(packages, {
        url: syncUrl(),
        connectionReady,
        sessionReset: ProfileStore.subscribeSessionReset,
      }).pipe(Layer.provide(Cache.webCacheLayer)),
    catch: (cause) => new ClientConfigurationError({ cause }),
  }),
);
