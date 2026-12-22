import '@/lib/hermes-polyfills';
import '@effect/ui-native/networking';
import * as NativeApp from '@effect/ui-native/NativeApp';
import * as Client from '@repo/application/ui/client';
import * as NativeBootstrap from '@repo/application/ui/native';
import { AppRoute } from '@repo/application/ui/routes';
import * as CopyState from '@repo/design-system/ui/copy-state';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer } from 'effect';
import { constUndefined } from 'effect/Function';
import { RouterStack } from 'effect/ui';

import { appearanceStorage } from '@/lib/appearance';
import { application, nativeHttpServices } from '@/lib/start';
import * as App from '@/src/app';

const schemeStorage = Layer.effect(
  Theme.SchemeStorage,
  Effect.try(() => appearanceStorage(globalThis.expo?.modules?.['FileSystem'])).pipe(
    Effect.orElseSucceed(constUndefined),
  ),
);

NativeApp.register(
  Layer.effectDiscard(
    Theme.restoreAppearance.pipe(
      Effect.andThen(
        Client.clientLifetime(
          application,
          App.routed(NativeApp.mountEffect(App.App, RouterStack.props(AppRoute))).pipe(
            Effect.provide(nativeHttpServices),
          ),
          NativeBootstrap.showStartFailure,
        ).pipe(Effect.forever),
      ),
    ),
  ).pipe(
    Layer.provide(schemeStorage),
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
