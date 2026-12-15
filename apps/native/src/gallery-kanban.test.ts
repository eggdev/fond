import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryKanban } from '@/src/gallery-kanban';

const Inner = Native.component({
  name: 'NativeGalleryKanbanInner',
  reads: Theme.nativeThemeReads,
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryKanban(h).kanban(),
});

const Route = Native.component({
  name: 'NativeGalleryKanbanRoot',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => Theme.NativeThemeProvider(h, { view: () => Inner(h, {}) }),
});

const run = <A>(
  body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost | TestDevice.TestDevice>,
) =>
  Effect.runPromise(
    Effect.scoped(body).pipe(
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ),
  );

/** The first match: the live board comes before the states. */
const labelled = (label: string) =>
  Locator.make(label, (root) =>
    Locator.elements(root)
      .filter((node) => node.props?.['accessibilityLabel'] === label)
      .slice(0, 1),
  );

test('native kanban moves a card when the caller stores the move', () =>
  run(
    Effect.gen(function* () {
      const play = yield* Play.make(Route, {});
      yield* TestHost.settle;

      expect(
        play.root.all(Locator.inside(labelled('Backlog'), Locator.text('Research competitors'))),
      ).toHaveLength(1);
      expect(
        play.root.all(
          Locator.inside(labelled('In progress'), Locator.text('Research competitors')),
        ),
      ).toHaveLength(0);

      yield* play.fire(labelled('Move Research competitors to In progress'), 'press');
      yield* TestHost.settle;

      expect(
        play.root.all(Locator.inside(labelled('Backlog'), Locator.text('Research competitors'))),
      ).toHaveLength(0);
      expect(
        play.root.all(
          Locator.inside(labelled('In progress'), Locator.text('Research competitors')),
        ),
      ).toHaveLength(1);
    }),
  ));

test('native kanban shows its loading and error states, and Retry clears the error', () =>
  run(
    Effect.gen(function* () {
      const play = yield* Play.make(Route, {});
      yield* TestHost.settle;

      expect(play.root.all(labelled('Loading the board'))).toHaveLength(1);
      expect(play.root.text()).toContain('The sprint could not load. Check your connection.');

      yield* play.fire(labelled('Retry'), 'press');
      yield* TestHost.settle;
      expect(play.root.text()).not.toContain('The sprint could not load.');
    }),
  ));
