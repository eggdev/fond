import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryIxText } from '@/src/gallery-ix-text';

type DemoName = 'ix-icon-morph' | 'ix-streaming-text' | 'ix-text-reveal' | 'ix-typing-indicator';

const route = (name: DemoName) => {
  const Inner = Native.component({
    name: `NativeGalleryIxTextInner-${name}`,
    reads: Theme.nativeThemeReads,
    model: Schema.Null,
    message: Schema.Never,
  }).make({ init: () => null, update: {}, view: (h) => galleryIxText(h)[name]() });
  return Native.component({
    name: `NativeGalleryIxTextRoot-${name}`,
    model: Schema.Null,
    message: Schema.Never,
  }).make({
    init: () => null,
    update: {},
    view: (h) => Theme.NativeThemeProvider(h, { view: () => Inner(h, {}) }),
  });
};

const run = <A>(
  body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost | TestDevice.TestDevice>,
) =>
  Effect.runPromise(
    Effect.scoped(body).pipe(
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ),
  );

const withProp = (name: string, key: string, value: unknown) =>
  Locator.make(name, (root) =>
    Locator.elements(root).filter((node) => node.props?.[key] === value),
  );

const labelled = (label: string) => withProp(label, 'accessibilityLabel', label);

test('native ix-icon-morph toggles selected state and label on press', () =>
  run(
    Effect.gen(function* () {
      const play = yield* Play.make(route('ix-icon-morph'), {});
      yield* TestHost.settle;

      const before = play.root.get(labelled('Play')).props?.['accessibilityState'];
      expect(
        typeof before === 'object' && before !== null && 'selected' in before && before.selected,
      ).toBe(false);

      expect(play.root.all(labelled('Pause'))).toHaveLength(1);

      yield* play.fire(labelled('Play'), 'press');
      yield* TestHost.settle;

      const pauses = play.root.all(labelled('Pause'));
      expect(pauses).toHaveLength(2);
      expect(
        pauses.every((node) => {
          const state = node.props?.['accessibilityState'];
          return (
            typeof state === 'object' &&
            state !== null &&
            'selected' in state &&
            state.selected === true
          );
        }),
      ).toBe(true);
    }),
  ));

test('native ix-streaming-text streams, skips to completion, and replays', () =>
  run(
    Effect.gen(function* () {
      const play = yield* Play.make(route('ix-streaming-text'), {});
      yield* Effect.sleep(120);
      yield* TestHost.settle;
      expect(play.root.text()).toContain('Start');

      const firstSkip = Locator.make('first skip', (root) =>
        Locator.elements(root)
          .filter((node) => node.props?.['accessibilityLabel'] === 'Skip to the end')
          .slice(0, 1),
      );
      yield* play.fire(firstSkip, 'press');
      yield* TestHost.settle;

      expect(play.root.text()).toContain('Finished streams: 1');
      const replay = labelled('Replay Checklist answer');
      expect(play.root.all(replay)).toHaveLength(1);
      yield* play.fire(replay, 'press');
      yield* TestHost.settle;
      expect(play.root.all(replay)).toHaveLength(0);
    }),
  ));

test('native ix-text-reveal staggers reveal and replays on press', () =>
  run(
    Effect.gen(function* () {
      const play = yield* Play.make(route('ix-text-reveal'), {});
      yield* Effect.sleep(120);
      yield* TestHost.settle;

      expect(play.root.all(withProp('gen-0', 'testID', 'ix-text-reveal-gen-0'))).toHaveLength(2);
      yield* play.fire(labelled('Replay words'), 'press');
      yield* TestHost.settle;
      expect(play.root.all(withProp('gen-1', 'testID', 'ix-text-reveal-gen-1'))).toHaveLength(1);
    }),
  ));

test('native ix-typing-indicator updates typist roster with status role', () =>
  run(
    Effect.gen(function* () {
      const play = yield* Play.make(route('ix-typing-indicator'), {});
      yield* TestHost.settle;

      expect(play.root.all(withProp('status', 'role', 'status'))).toHaveLength(1);

      yield* play.fire(labelled('Ada types'), 'press');
      yield* TestHost.settle;
      expect(play.root.text()).toContain('Ada is typing');

      yield* play.fire(labelled('Ben types'), 'press');
      yield* TestHost.settle;
      expect(play.root.text()).toContain('Ada and Ben are typing');

      yield* play.fire(labelled('Reset'), 'press');
      yield* TestHost.settle;
      expect(play.root.text()).not.toContain('Ada and Ben are typing');
    }),
  ));
