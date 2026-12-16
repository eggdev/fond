import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryIxLive } from '@/src/gallery-ix-live';

const route = (name: 'ix-live-activity' | 'ix-new-items-pill' | 'ix-presence-avatars') => {
  const Inner = Native.component({
    name: `NativeGalleryIxLiveInner-${name}`,
    reads: Theme.nativeThemeReads,
    model: Schema.Null,
    message: Schema.Never,
  }).make({ init: () => null, update: {}, view: (h) => galleryIxLive(h)[name]() });
  return Native.component({
    name: `NativeGalleryIxLiveRoot-${name}`,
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

test('native ix-live-activity toggles compact/expanded, updates progress, retries and dismisses', () =>
  run(
    Effect.gen(function* () {
      const play = yield* Play.make(route('ix-live-activity'), {});
      yield* play.fire(labelled('Start'), 'press');
      yield* TestHost.settle;

      const expandState = play.root.get(labelled('Expand Uploading report')).props?.[
        'accessibilityState'
      ];
      expect(expandState).toEqual({ expanded: false });
      expect(play.root.text()).toContain('35%');

      yield* play.fire(labelled('Expand Uploading report'), 'press');
      yield* TestHost.settle;
      const collapseState = play.root.get(labelled('Collapse Uploading report')).props?.[
        'accessibilityState'
      ];
      expect(collapseState).toEqual({ expanded: true });
      expect(play.root.text()).toContain('quarterly-report.pdf · 4.2 MB');

      yield* play.fire(labelled('Progress'), 'press');
      yield* TestHost.settle;
      expect(play.root.text()).toContain('65%');

      yield* play.fire(labelled('Fail'), 'press');
      yield* TestHost.settle;
      expect(play.root.text()).toContain('Upload failed');
      yield* play.fire(labelled('Retry'), 'press');
      yield* TestHost.settle;
      expect(play.root.text()).toContain('Uploading report');

      yield* play.fire(labelled('Succeed'), 'press');
      yield* TestHost.settle;
      yield* play.fire(labelled('Dismiss activity'), 'press');
      yield* TestHost.settle;
      expect(play.root.all(labelled('Collapse Uploading report'))).toHaveLength(0);
    }),
  ));

test('native ix-new-items-pill counts queued items and flushes them on press', () =>
  run(
    Effect.gen(function* () {
      const play = yield* Play.make(route('ix-new-items-pill'), {});
      expect(play.root.text()).toContain('Caught up · 12 shown');

      yield* play.fire(labelled('Add item'), 'press');
      yield* play.fire(labelled('Add item'), 'press');
      yield* TestHost.settle;

      expect(play.root.all(labelled('2 new items'))).toHaveLength(1);
      yield* play.fire(labelled('2 new items'), 'press');
      yield* TestHost.settle;

      expect(play.root.text()).toContain('Caught up · 14 shown (last flushed 2)');
      expect(play.root.all(labelled('2 new items'))).toHaveLength(0);
    }),
  ));

test('native ix-presence-avatars supports join, leave, and overflow selection', () =>
  run(
    Effect.gen(function* () {
      const play = yield* Play.make(route('ix-presence-avatars'), {});
      expect(play.root.text()).toContain('Ada Lovelace, Grace Hopper and 1 other are here');

      yield* play.fire(labelled('Join'), 'press');
      yield* play.fire(labelled('Join'), 'press');
      yield* play.fire(labelled('Join'), 'press');
      yield* TestHost.settle;

      yield* play.fire(labelled('Show 2 more'), 'press');
      yield* TestHost.settle;
      expect(play.root.text()).toContain('Hidden: Margaret Hamilton, Linus Torvalds');

      yield* play.fire(labelled('Leave'), 'press');
      yield* play.fire(labelled('Leave'), 'press');
      yield* TestHost.settle;
      expect(play.root.all(labelled('Show 2 more'))).toHaveLength(0);
    }),
  ));
