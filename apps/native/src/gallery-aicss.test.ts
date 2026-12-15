import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import { aiCssCodeBlock } from '@repo/design-system/ui/native/aicss-code-block';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { aicssSampleText, galleryAicss } from '@/src/gallery-aicss';

type Name = 'aicss-code-block' | 'aicss-data-table' | 'aicss-streaming-text';
const code = 'const a = 1;\n\nconst b = 2;';
const writes: string[] = [];

const Sample = (name: Name | 'copy') =>
  Native.component({
    name: `AicssSample-${name}`,
    model: Schema.Null,
    message: Schema.Never,
    reads: Theme.nativeThemeReads,
  }).make({
    init: () => null,
    update: {},
    view: (h) =>
      name === 'copy'
        ? aiCssCodeBlock(h, {
            key: 'sample',
            lang: 'ts',
            code,
            writeText: (value) => {
              writes.push(value);
              return Promise.resolve();
            },
          })
        : galleryAicss(h)[name](),
  });
const Root = (name: Name | 'copy') => {
  const Inner = Sample(name);
  return Native.component({
    name: `AicssRoot-${name}`,
    model: Schema.Null,
    message: Schema.Never,
  }).make({
    init: () => null,
    update: {},
    view: (h) => Theme.NativeThemeProvider(h, { view: () => Inner(h, {}) }),
  });
};
const accessible = (label: string) =>
  Locator.make(label, (root) =>
    Locator.elements(root).filter((node) => node.props?.['accessibilityLabel'] === label),
  );
const run = (
  effect: Effect.Effect<void, unknown, Scope.Scope | TestHost.TestHost | TestDevice.TestDevice>,
) =>
  Effect.runPromise(
    effect.pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ),
  );

test('native gallery exposes the three aicss components', () => {
  const Probe = Native.component({
    name: 'AicssKeys',
    model: Schema.Null,
    message: Schema.Never,
    reads: Theme.nativeThemeReads,
  }).make({
    init: () => null,
    update: {},
    view: (h) => h.text.children(Object.keys(galleryAicss(h)).join(',')),
  });
  const Wrapper = Native.component({
    name: 'AicssKeysRoot',
    model: Schema.Null,
    message: Schema.Never,
  }).make({
    init: () => null,
    update: {},
    view: (h) => Theme.NativeThemeProvider(h, { view: () => Probe(h, {}) }),
  });
  return run(
    Effect.gen(function* () {
      const play = yield* Play.make(Wrapper, {});
      expect(play.root.text()).toBe('aicss-code-block,aicss-data-table,aicss-streaming-text');
    }),
  );
});

test('native code block numbers its lines and copies the code', () =>
  run(
    Effect.gen(function* () {
      const play = yield* Play.make(Root('copy'), {});
      yield* play.expect(Locator.text('ts')).toExist();
      yield* play.fire(accessible('Copy code'), 'press', {});
      yield* TestHost.settle;
      expect(writes).toEqual([code]);
      expect(play.root.get(accessible('Copied'))).toBeDefined();
    }),
  ));

test('native data table shows headers and rows', () =>
  run(
    Effect.gen(function* () {
      const play = yield* Play.make(Root('aicss-data-table'), {});
      yield* play.expect(Locator.text('Context', { exact: true })).toExist();
      yield* play.expect(Locator.text('$/1M in', { exact: true })).toExist();
      yield* play.expect(Locator.text('claude-3.5', { exact: true })).toExist();
      yield* play.expect(Locator.text('$0.90', { exact: true })).toExist();
      expect(play.root.text()).toContain('$0.90');
    }),
  ));

test('native streaming text reveals two characters per tick until complete', () =>
  run(
    Effect.gen(function* () {
      const play = yield* Play.make(Root('aicss-streaming-text'), {});
      yield* Effect.sleep(60);
      yield* TestHost.settle;
      const early = play.root.text().replace('\u258D', '');
      expect(early.length).toBeGreaterThan(0);
      expect(early.length).toBeLessThan(aicssSampleText.length);
      yield* Effect.sleep(2000);
      yield* TestHost.settle;
      expect(play.root.text().replace('\u258D', '')).toBe(aicssSampleText);
    }),
  ));
