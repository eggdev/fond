import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryDataTables } from '@/src/gallery-data-tables';

const labelled = (label: string) =>
  Locator.make(label, (root) =>
    Locator.elements(root).filter((n) => n.props?.['accessibilityLabel'] === label),
  );

const Samples = Native.component({
  name: 'DataTablesSamples',
  model: Schema.Null,
  message: Schema.Never,
  reads: Theme.nativeThemeReads,
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryDataTables(h)['data-table'](),
});

const FilterSamples = Native.component({
  name: 'DataTablesFilterSamples',
  model: Schema.Null,
  message: Schema.Never,
  reads: Theme.nativeThemeReads,
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryDataTables(h)['filter-table'](),
});

const root = (view: typeof Samples | typeof FilterSamples) =>
  Native.component({
    name: 'DataTablesRoot',
    model: Schema.Null,
    message: Schema.Never,
  }).make({
    init: () => null,
    update: {},
    view: (h) => Theme.NativeThemeProvider(h, { view: () => view(h, {}) }),
  });

test('native data table sorts, searches, selects and paginates', () =>
  Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const play = yield* Play.make(root(Samples), {});
        yield* play.fire(labelled('Name'), 'press');
        yield* TestHost.settle;
        expect(play.root.text()).toContain('Elm Street Flats');
        yield* play.fire(labelled('Next page'), 'press');
        yield* TestHost.settle;
        expect(play.root.text()).toContain('Oak Court');
        yield* play.fire(labelled('Select Oak Court'), 'press');
        yield* TestHost.settle;
        expect(play.root.text()).toContain('1 selected');
        yield* play.fire(labelled('Search rows'), 'input', { value: 'Harbor' });
        yield* TestHost.settle;
        expect(play.root.text()).toContain('Harbor Lane');
        yield* play.fire(labelled('Clear search'), 'press');
        yield* TestHost.settle;
        expect(play.root.text()).toContain('Elm Street Flats');
      }),
    ).pipe(Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios')))),
  ));

test('native filter table facets and query can be cleared', () =>
  Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const play = yield* Play.make(root(FilterSamples), {});
        yield* play.fire(labelled('To do'), 'press');
        yield* TestHost.settle;
        expect(play.root.text()).toContain('Restock mango sorbet');
        expect(play.root.text()).not.toContain('Churn black sesame');
        yield* play.fire(labelled('Search tasks'), 'input', { value: 'mango' });
        yield* TestHost.settle;
        expect(play.root.text()).toContain('Restock mango sorbet');
        expect(play.root.text()).not.toContain('Print summer menu');
        yield* play.fire(labelled('Clear search'), 'press');
        yield* TestHost.settle;
        yield* play.fire(labelled('All'), 'press');
        yield* TestHost.settle;
        expect(play.root.text()).toContain('Churn black sesame');
      }),
    ).pipe(Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios')))),
  ));
