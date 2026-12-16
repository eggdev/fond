import '@/lib/hermes-polyfills';
import '@effect/ui-native/networking';
import * as NativeApp from '@effect/ui-native/NativeApp';
import * as Client from '@repo/application/ui/client';
import { showStartFailure } from '@repo/application/ui/native';
import { AppRoute } from '@repo/application/ui/routes';
import * as CopyState from '@repo/design-system/ui/copy-state';
import { Effect, Layer } from 'effect';
import { RouterStack } from 'effect/ui';

import { application, nativeHttpServices } from '@/lib/start';
import { App, routed } from '@/src/app';

NativeApp.register(
  Layer.effectDiscard(
    Client.clientLifetime(
      application,
      routed(NativeApp.mountEffect(App, RouterStack.props(AppRoute))).pipe(
        Effect.provide(nativeHttpServices),
      ),
      showStartFailure,
    ).pipe(Effect.forever),
  ).pipe(
    Layer.provide(
      Layer.succeed(CopyState.DeviceClipboard, async (value: string) => {
        const { setStringAsync } = await import('expo-clipboard');
        if (!(await setStringAsync(value))) {
          throw new Error('The clipboard rejected the write');
        }
      }),
    ),
  ),
);
