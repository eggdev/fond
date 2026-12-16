import '@/lib/hermes-polyfills';
import '@effect/ui-native/networking';
import * as NativeApp from '@effect/ui-native/NativeApp';
import * as Client from '@repo/application/ui/client';
import { showStartFailure } from '@repo/application/ui/native';
import { AppRoute } from '@repo/application/ui/routes';
import * as CopyState from '@repo/design-system/ui/copy-state';
import * as FondApiOrigin from '@repo/fond/ui/api-origin';
import * as AuthClientRuntime from '@repo/identity/runtime/auth-client';
import { Deferred, Effect, Layer, Result } from 'effect';
import { RouterStack } from 'effect/ui';

import * as AppleAuth from '@/lib/apple-auth';
import * as AuthStore from '@/lib/auth-store';
import * as Start from '@/lib/start';
import { App, routed } from '@/src/app';
import { AuthGate } from '@/src/auth-gate';

const resolveOriginWithRetry = Effect.gen(function* () {
  while (true) {
    const attempt = yield* Start.resolveApiOrigin.pipe(Effect.result);
    if (Result.isSuccess(attempt)) {
      return attempt.success;
    }
    yield* Effect.scoped(
      Effect.gen(function* () {
        const retry = yield* Deferred.make<null>();
        yield* showStartFailure(String(attempt.failure), () =>
          Deferred.doneUnsafe(retry, Effect.succeed(null)),
        );
        yield* Deferred.await(retry);
      }),
    );
  }
});

const nativeAuthLifecycle = Effect.gen(function* () {
  const origin = yield* resolveOriginWithRetry;
  FondApiOrigin.setApiOrigin(origin);

  while (true) {
    const devBypass = yield* Start.hasDevOrganization;
    const storedToken = yield* Effect.promise(() => AuthStore.getAuthToken());

    const signedIn = yield* Deferred.make<string | null>();
    const signedOut = yield* Deferred.make<null>();

    const authClientLayer = AuthClientRuntime.AuthClientNative({
      baseUrl: `${origin}/api/auth`,
      getToken: AuthStore.getAuthToken,
      setToken: AuthStore.setAuthToken,
      isAppleAvailable: AppleAuth.isAppleSignInAvailable,
      requestAppleCredential: AppleAuth.requestAppleCredential,
      onAuthChanged: (user, token) => {
        if (user) {
          Deferred.doneUnsafe(signedIn, Effect.succeed(token));
        } else {
          Deferred.doneUnsafe(signedOut, Effect.succeed(null));
        }
      },
    });

    let authenticated = devBypass;
    let activeToken: string | null = storedToken;

    if (!authenticated && storedToken !== null) {
      const sessionCheck = yield* AuthClientRuntime.checkSessionNative({
        baseUrl: `${origin}/api/auth`,
        getToken: AuthStore.getAuthToken,
      });
      if (sessionCheck.status === 'valid') {
        authenticated = true;
      } else if (sessionCheck.status === 'unauthorized') {
        yield* Effect.promise(() => AuthStore.setAuthToken(null));
        activeToken = null;
        authenticated = false;
      } else {
        // Offline or timed out with a cached token: enter local-first app without booting to AuthGate.
        authenticated = true;
      }
    }

    if (!authenticated) {
      FondApiOrigin.setAuthToken(null);
      activeToken = yield* Effect.scoped(
        NativeApp.mountEffect(AuthGate, {}).pipe(
          Effect.provide(authClientLayer),
          Effect.andThen(Deferred.await(signedIn)),
        ),
      );
    }

    const sessionToken = activeToken ?? (yield* Effect.promise(() => AuthStore.getAuthToken()));
    FondApiOrigin.setAuthToken(sessionToken);

    yield* Client.clientLifetime(
      Start.applicationFor(sessionToken),
      routed(
        NativeApp.mountEffect(App, RouterStack.props(AppRoute)).pipe(
          Effect.provide(authClientLayer),
        ),
      ),
      showStartFailure,
    ).pipe(Effect.raceFirst(Deferred.await(signedOut)));

    FondApiOrigin.setAuthToken(null);
    if (!devBypass) {
      yield* Effect.promise(() => AuthStore.setAuthToken(null));
    }
  }
});

NativeApp.register(
  Layer.effectDiscard(nativeAuthLifecycle).pipe(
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
