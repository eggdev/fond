import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { TestClock } from 'effect/testing';
import { Locator, TestHost } from 'effect/ui/testing';

/** A gallery page mounted in the native theme, as the native gallery mounts it. */
export const galleryRoot = <R>(
  name: string,
  page: (h: ThemedH<never>) => Native.NoTextInput<never, R>,
) => {
  const Inner = Native.component({
    name: `${name}Inner`,
    reads: Theme.nativeThemeReads,
    model: Schema.Null,
    message: Schema.Never,
  }).make({ init: () => null, update: {}, view: (h) => h.view.children(page(h)) });
  return Native.component({ name, model: Schema.Null, message: Schema.Never }).make({
    init: () => null,
    update: {},
    view: (h) => Theme.NativeThemeProvider(h, { view: () => Inner(h, {}) }),
  });
};

/** The elements whose screen-reader label matches. */
export const labelled = (label: RegExp | string) =>
  Locator.make(String(label), (root) =>
    Locator.elements(root).filter((n) => {
      const name = n.props?.['accessibilityLabel'];
      return (
        typeof name === 'string' && (typeof label === 'string' ? name === label : label.test(name))
      );
    }),
  );

/** The first match: the live block, ahead of the state frames on a page. */
export const first = (locator: Locator.Locator) =>
  Locator.make(`first ${locator.description}`, (root) => locator.all(root).slice(0, 1));

/** Runs a native play on iOS with a test clock, so a simulated server answers on `wait`. */
export const runNative = <A>(body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(
    body.pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestClock.layer(), TestDevice.layer('ios'))),
    ),
  );

/** Lets the simulated server answer: moves the test clock on and settles the host. */
export const wait = (ms: number) =>
  Effect.gen(function* () {
    yield* TestClock.adjust(`${ms} millis`);
    yield* TestHost.settle;
  });
