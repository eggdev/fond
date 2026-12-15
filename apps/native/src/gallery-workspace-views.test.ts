import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryWorkspaceViews } from '@/src/gallery-workspace-views';

type Route = 'data-grid' | 'filter-builder';

const labelled = (label: string) =>
  Locator.make(label, (root) =>
    Locator.elements(root).filter((n) => n.props?.['accessibilityLabel'] === label),
  );

const root = (name: string, route: Route) => {
  const Inner = Native.component({
    name: `${name}Inner`,
    reads: Theme.nativeThemeReads,
    model: Schema.Null,
    message: Schema.Never,
  }).make({
    init: () => null,
    update: {},
    view: (h) => galleryWorkspaceViews(h)[route](),
  });
  return Native.component({ name, model: Schema.Null, message: Schema.Never }).make({
    init: () => null,
    update: {},
    view: (h) => Theme.NativeThemeProvider(h, { view: () => Inner(h, {}) }),
  });
};

const run = <A>(body: Effect.Effect<A, unknown, never>) =>
  Effect.runPromise(
    Effect.scoped(body as Effect.Effect<A, unknown, never>).pipe(
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ) as Effect.Effect<A, unknown, never>,
  );

test('native data grid sorts by a header and walks the pages', () =>
  run(
    Effect.gen(function* () {
      const play = yield* Play.make(root('NativeWorkspaceGrid', 'data-grid'), {});
      yield* TestHost.settle;
      const text = () => play.root.text();
      expect(text()).toContain('Amara Okafor');
      expect(text()).not.toContain('Farid Nasser');

      yield* play.fire(labelled('Monthly cost'), 'press');
      yield* TestHost.settle;
      expect(text().indexOf('Ines Moreau')).toBeLessThan(text().indexOf('Dana Levi'));

      yield* play.fire(labelled('Go to next page'), 'press');
      yield* TestHost.settle;
      expect(text()).toContain('6 - 10 of 12');
    }) as never,
  ));

test('native filter builder swaps an operator, adds, duplicates and removes rules', () =>
  run(
    Effect.gen(function* () {
      const play = yield* Play.make(root('NativeWorkspaceFilters', 'filter-builder'), {});
      yield* TestHost.settle;
      const text = () => play.root.text();
      const press = (label: string) =>
        Effect.gen(function* () {
          yield* play.fire(labelled(label), 'press');
          yield* TestHost.settle;
        });
      expect(text()).toContain('Status');
      expect(text()).toContain('2 selected');

      yield* press('Priority operator, has any of');
      yield* press('has none of');
      expect(text()).toContain('has none of');
      expect(text()).toContain('2 filters');

      yield* press('Add filter');
      yield* press('Title');
      expect(text()).toContain('Enter text');
      expect(text()).toContain('3 filters');

      yield* press('Priority filter options');
      yield* press('Duplicate');
      expect(text()).toContain('4 filters');

      yield* press('Title filter options');
      yield* press('Remove');
      expect(text()).toContain('3 filters');
      expect(text()).not.toContain('Enter text');

      yield* press('Clear');
      expect(text()).toContain('0 filters');
      expect(text()).not.toContain('Status');
    }) as never,
  ));

test('native filter builder types a text value into a chip', () =>
  run(
    Effect.gen(function* () {
      const play = yield* Play.make(root('NativeWorkspaceFilterText', 'filter-builder'), {});
      yield* TestHost.settle;
      yield* play.fire(labelled('Add filter'), 'press');
      yield* TestHost.settle;
      yield* play.fire(labelled('Title'), 'press');
      yield* TestHost.settle;
      yield* play.fire(labelled('Title value, Enter text'), 'press');
      yield* TestHost.settle;
      const editor = Locator.make('value editor', (tree) =>
        Locator.elements(tree).filter(
          (n) =>
            n.props?.['accessibilityLabel'] === 'Title contains' &&
            n.props?.['placeholder'] === 'Type a value…',
        ),
      );
      yield* play.fire(editor, 'input', { value: 'login' });
      yield* TestHost.settle;
      expect(play.root.text()).toContain('login');
    }) as never,
  ));
