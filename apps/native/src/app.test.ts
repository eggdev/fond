import { TestDevice } from '@effect/ui-native/testing';
import { accessClient } from '@repo/access/runtime/client';
import * as NativeBootstrap from '@repo/application/ui/native';
import { AppRoute } from '@repo/application/ui/routes';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import * as Theme from '@repo/design-system/ui/native/theme';
import * as Auth from '@repo/identity/ui/auth';
import * as Define from '@repo/sync/contract/define';
import * as Pool from '@repo/sync/runtime/pool';
import * as Client from '@repo/sync/ui/client';
import * as UiReportLog from '@repo/sync/ui/report-log';
import { workoutClient } from '@repo/workout/runtime/client';
import * as WorkoutApi from '@repo/workout/ui/workout-api';
import { Deferred, Effect, Fiber, Layer, Option } from 'effect';
import { RouterStack } from 'effect/ui';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test, vi } from 'vitest';

import { appearanceStorage } from '@/lib/appearance';
import * as App from '@/src/app';

const mount = (props: Effect.Success<ReturnType<typeof RouterStack.props<typeof AppRoute>>>) =>
  Play.make(App.App, props);

const labelled = (label: string) =>
  Locator.make(label, (root) =>
    Locator.elements(root).filter((node) => node.props?.['accessibilityLabel'] === label),
  );

const back = labelled('Back');
const light = labelled('Switch to light studio');
const dark = labelled('Switch to dark studio');
const today = Locator.text('Today', { exact: true });
const email = 'ada@example.test';
const user = { id: 'u', name: 'Ada', organizationId: 'org', email };
const auth = Layer.succeed(Auth.AuthClient)({
  getSession: () => Effect.succeed(Option.none()),
  signUp: () => Effect.succeed({ ok: true, user }),
  signIn: ({ password }) =>
    Effect.succeed(
      password === 'long-enough'
        ? { ok: true, user }
        : { ok: false, message: 'Invalid email or password.' },
    ),
  signOut: () => Effect.void,
});

type AppPlay = Effect.Success<ReturnType<typeof mount>>;
function runApp(
  options: {
    platform: TestDevice.Platform;
    url?: string;
    storage?: ReturnType<typeof appearanceStorage>;
    authLayer?: Layer.Layer<Auth.AuthClient>;
  },
  exercise: (
    play: AppPlay,
    device: TestDevice.TestDevice,
  ) => Effect.Effect<void, unknown, TestHost.TestHost>,
) {
  const client = Define.clientOf([accessClient, workoutClient]);
  const pool = Pool.createPool(client.commands, {
    records: client.contracts.flatMap((contract) => contract.records),
    commands: client.contracts.flatMap((contract) => contract.commands),
  });
  pool.load({ lastSyncId: 1, tables: {}, groups: [], meta: {}, pending: [] });
  return Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const device = yield* TestDevice.TestDevice;
        device.setInitialURL(options.url);
        yield* Theme.restoreAppearance;
        const mounted = yield* Deferred.make<AppPlay>();
        const app = yield* Effect.forkScoped(
          App.routed(
            RouterStack.props(AppRoute).pipe(
              Effect.flatMap(mount),
              Effect.flatMap((play) => Deferred.succeed(mounted, play)),
            ),
          ),
        );
        const play = yield* Deferred.await(mounted).pipe(Effect.raceFirst(Fiber.join(app)));
        yield* exercise(play, device);
        yield* Fiber.interrupt(app);
      }),
    ).pipe(
      Effect.provide(
        Layer.mergeAll(
          TestHost.layer(),
          TestDevice.layer(options.platform),
          Client.ClientSync.layer(pool),
          UiReportLog.ReportLog.layer(UiReportLog.createReportLog()),
          Layer.succeed(Theme.SchemeStorage, options.storage),
          options.authLayer ?? auth,
          WorkoutApi.WorkoutApiNoop,
        ),
      ),
    ),
  );
}

test('Today follows appearance and viewport changes until the household chooses a studio', async () => {
  const path = 'file:///app/documents/fond-appearance';
  const saved = new Map([[path, 'bad preference']]);
  const storage = appearanceStorage({
    documentDirectory: 'file:///app/documents/',
    FileSystemFile: class {
      readonly uri: string;
      constructor(uri: string) {
        this.uri = uri;
      }
      get exists() {
        return saved.has(this.uri);
      }
      textSync() {
        return saved.get(this.uri) ?? '';
      }
      writeSync(scheme: string) {
        saved.set(this.uri, scheme);
      }
    },
  });
  expect(appearanceStorage(null)).toBeUndefined();
  expect(appearanceStorage({})).toBeUndefined();
  await runApp({ platform: 'ios', storage }, (play, device) =>
    Effect.gen(function* () {
      yield* play.expect(today).toExist();
      expect(play.root.all(back)).toHaveLength(0);
      expect(play.root.get(dark).props).toMatchObject({
        backgroundColor: NativeTokens.nativeTokens.light.press,
        accessibilityRole: 'button',
        width: NativeTokens.nativeMetrics.controlHeight,
        height: NativeTokens.nativeMetrics.controlHeight,
      });
      expect(play.root.get(labelled('Account')).props).toMatchObject({
        accessibilityRole: 'link',
        minHeight: NativeTokens.nativeMetrics.controlHeight,
      });
      device.setColorScheme('dark');
      device.resize({ width: 1280, height: 800 });
      yield* TestHost.settle;
      expect(play.root.text()).toContain('Nocturne');
      expect(play.root.get(light).props?.['backgroundColor']).toBe(
        NativeTokens.nativeTokens.dark.press,
      );
      expect(device.log()).toContainEqual({ _tag: 'StatusBarStyle', style: 'light-content' });
      yield* play.fire(light, 'press');
      expect(saved.get(path)).toBe('light');
      expect(play.root.text()).toContain('Sunlit');
      yield* play.fire(dark, 'press');
      expect(saved.get(path)).toBe('dark');
      device.resize({ width: 360, height: 640 });
      device.setColorScheme('light');
      yield* TestHost.settle;
      expect(play.root.text()).not.toContain('Nocturne');
      expect(play.root.all(light)).toHaveLength(1);
    }),
  );
  await runApp({ platform: 'android', storage, url: 'fond://sign-in' }, (play) =>
    Effect.gen(function* () {
      yield* play.expect(light).toExist();
      expect(play.root.get(labelled('Sign in')).props?.['backgroundColor']).toBe(
        NativeTokens.nativeTokens.dark.accent,
      );
      yield* play.fire(labelled('Today'), 'press');
      expect(play.root.all(back)).toHaveLength(0);
      yield* play.expect(today).toExist();
    }),
  );
});

test('Account handles keyboard focus, a refused sign-in, retry and return without resetting the studio', () =>
  runApp({ platform: 'ios' }, (play, device) =>
    Effect.gen(function* () {
      yield* play.fire(labelled('Gear'), 'press');
      yield* play.fire(labelled('Account'), 'press');
      const password = labelled('Password');
      const address = labelled('Email');
      const focused = (target: Locator.Locator) =>
        device
          .log()
          .some(
            (entry) =>
              entry._tag === 'Command' &&
              entry.name === 'focus' &&
              entry.node === play.root.get(target),
          );
      expect(play.root.get(labelled('Sign in')).props?.['minHeight']).toBe(
        NativeTokens.nativeMetrics.controlHeight,
      );
      yield* play.fire(labelled('Sign in'), 'press');
      expect(play.root.get(address).props?.['accessibilityHint']).toBe(
        'Enter your email and password.',
      );
      expect(focused(address)).toBe(true);
      yield* play.fire(address, 'input', { value: email });
      yield* play.fire(address, 'focus');
      expect(play.root.get(address).props?.['borderColor']).toBe(
        NativeTokens.nativeTokens.light.focus,
      );
      yield* play.fire(address, 'submit', { value: email });
      expect(focused(password)).toBe(true);
      expect(play.root.get(password).props?.['secureTextEntry']).toBe(true);
      yield* play.fire(password, 'input', { value: 'incorrect' });
      yield* play.fire(password, 'submit', { value: 'incorrect' });
      expect(play.root.text()).toContain('Invalid email or password');
      yield* play.fire(dark, 'press');
      device.setAccessibility('reduceMotion', true);
      device.resize({ width: 1024, height: 768 });
      yield* TestHost.settle;
      expect(play.root.get(address).props?.['value']).toBe(email);
      yield* play.fire(password, 'input', { value: 'long-enough' });
      yield* play.fire(password, 'submit', { value: 'long-enough' });
      expect(play.root.text()).toContain('Signed in');
      expect(play.root.text()).toContain(email);
      yield* play.fire(labelled('Back to workout'), 'press');
      expect(play.root.all(light)).toHaveLength(1);
      expect(play.root.all(back)).toHaveLength(0);
      expect(play.root.all(password)).toHaveLength(0);
      expect(play.root.get(labelled('Gear')).props).toMatchObject({
        accessibilityState: { selected: true },
        backgroundColor: NativeTokens.nativeTokens.dark.selected,
      });
    }),
  ));

test('sign-up replaces sign-in, preserves field errors and leaves one Android Back to the workout', () =>
  runApp({ platform: 'android' }, (play, device) =>
    Effect.gen(function* () {
      yield* play.fire(labelled('Account'), 'press');
      yield* play.fire(labelled('Sign up'), 'press');
      yield* play.fire(labelled('Create account'), 'press');
      expect(play.root.get(labelled('Name')).props?.['accessibilityHint']).toBe('Enter your name.');
      yield* play.fire(labelled('Name'), 'input', { value: 'Ada' });
      yield* play.fire(labelled('Email'), 'input', { value: email });
      yield* play.fire(labelled('Password'), 'input', { value: 'short' });
      yield* play.fire(labelled('Create account'), 'press');
      expect(play.root.get(labelled('Password')).props?.['accessibilityHint']).toContain(
        'at least 8 characters',
      );
      yield* play.fire(labelled('Password'), 'input', { value: 'long-enough' });
      yield* play.fire(labelled('Create account'), 'press');
      yield* play.fire(labelled('Sign out'), 'press');
      expect(play.root.get(labelled('Password')).props?.['value']).toBe('');
      device.pressBack();
      yield* TestHost.settle;
      expect(play.root.all(back)).toHaveLength(0);
      expect(play.root.all(labelled('Password'))).toHaveLength(0);
    }),
  ));

const unavailable = () => {
  throw new Error('Unavailable');
};

test('unknown and production Gallery links recover to Today, even if storage fails', async () => {
  vi.stubGlobal('__DEV__', false);
  try {
    await runApp(
      {
        platform: 'android',
        url: 'fond://gallery',
        storage: { read: unavailable, write: unavailable },
      },
      (play, device) =>
        Effect.gen(function* () {
          expect(play.root.text()).toContain('Page not found');
          expect(play.root.text()).not.toContain('Design system gallery');
          yield* play.fire(dark, 'press');
          yield* play.fire(labelled('Go to Today'), 'press');
          expect(play.root.all(back)).toHaveLength(0);
          for (const url of ['fond://gallery/button-link', 'fond://missing']) {
            device.receiveURL(url);
            yield* TestHost.settle;
            expect(play.root.text()).toContain('Page not found');
            yield* play.fire(labelled('Back to workout'), 'press');
            expect(play.root.all(back)).toHaveLength(0);
            expect(play.root.all(light)).toHaveLength(1);
          }
        }),
    );
  } finally {
    vi.unstubAllGlobals();
  }
});

test('development deep links still open Gallery demos', async () => {
  vi.stubGlobal('__DEV__', true);
  try {
    await runApp({ platform: 'ios', url: 'fond-dev://gallery/button-link' }, (play) =>
      Effect.sync(() => {
        expect(play.root.all(Locator.text('link sm', { exact: true }))).toHaveLength(1);
      }),
    );
  } finally {
    vi.unstubAllGlobals();
  }
});

test('startup failure keeps retry and the studio switch available without exposing diagnostics', () =>
  Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(NativeBootstrap.StartFailure, {
        reason: 'internal transport diagnostic',
      });
      expect(play.root.text()).toContain('Fond couldn’t start');
      expect(play.root.text()).not.toContain('internal transport diagnostic');
      yield* play.fire(dark, 'press');
      expect(play.root.get(labelled('Try again')).props?.['backgroundColor']).toBe(
        NativeTokens.nativeTokens.dark.accent,
      );
      yield* play.fire(labelled('Try again'), 'press');
      expect(play.root.emitted).toEqual([{ _tag: 'RequestedRetry' }]);
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('android'))),
    ),
  ));

test('production auth gate requires sign-in on native and allows switching between Peloton profiles', () => {
  const brendan = {
    id: 'u-brendan',
    name: 'Brendan Eggers',
    email: 'brendan@example.test',
    organizationId: 'org-brendan',
  };
  const partner = {
    id: 'u-partner',
    name: 'Taylor Eggers',
    email: 'taylor@example.test',
    organizationId: 'org-taylor',
  };
  let current: typeof brendan | null = null;
  const profiles = new Map([[partner.id, { user: partner, hasToken: true, addedAtMs: 1 }]]);
  const strictAuth = Layer.succeed(Auth.AuthClient)({
    getSession: () => Effect.sync(() => (current ? Option.some(current) : Option.none())),
    getSessionState: () =>
      Effect.sync(() => ({
        user: current ? Option.some(current) : Option.none(),
        authRequired: true,
      })),
    signUp: () => Effect.succeed({ ok: true, user: brendan }),
    signIn: ({ email: inputEmail, password }) =>
      Effect.sync(() => {
        if (inputEmail === brendan.email && password === 'long-enough') {
          current = brendan;
          profiles.set(brendan.id, { user: brendan, hasToken: true, addedAtMs: 2 });
          return { ok: true, user: brendan };
        }
        return { ok: false, message: 'Invalid email or password.' };
      }),
    signOut: () =>
      Effect.sync(() => {
        current = null;
      }),
    listProfiles: () => Effect.sync(() => [...profiles.values()]),
    switchProfile: (userId) =>
      Effect.sync(() => {
        const found = profiles.get(userId);
        if (!found) {
          return { ok: false, message: 'Profile not found.' };
        }
        current = found.user;
        return { ok: true, user: found.user };
      }),
    removeProfile: (userId) =>
      Effect.sync(() => {
        profiles.delete(userId);
      }),
  });

  return runApp({ platform: 'android', authLayer: strictAuth }, (play) =>
    Effect.gen(function* () {
      // Unauthenticated user is gated on Sign in and cannot see Today yet.
      expect(play.root.text()).toContain('Sign in');
      expect(play.root.all(today)).toHaveLength(0);

      // Sign in as Brendan -> unlocks Today and shows active profile name in header.
      yield* play.fire(labelled('Email'), 'input', { value: brendan.email });
      yield* play.fire(labelled('Password'), 'input', { value: 'long-enough' });
      yield* play.fire(labelled('Sign in'), 'press');
      yield* play.expect(today).toExist();
      yield* play.expect(labelled('Brendan')).toExist();

      // Open profile switcher from header and switch to Taylor in one tap.
      yield* play.fire(labelled('Brendan'), 'press');
      expect(play.root.text()).toContain('Taylor Eggers');
      yield* play.fire(labelled('Switch profile'), 'press');
      expect(play.root.text()).toContain(partner.email);
      yield* play.fire(labelled('Back to workout'), 'press');
      yield* play.expect(labelled('Taylor')).toExist();
    }),
  );
});
