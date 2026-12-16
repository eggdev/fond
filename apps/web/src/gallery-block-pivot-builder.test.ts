import { expect, test } from 'bun:test';

import { pivotOptions } from '@repo/application/ui/gallery-pivot-builder';
import { blockPivotBuilder } from '@repo/design-system/ui/web/block-pivot-builder';
import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { TestClock } from 'effect/testing';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { TestHost } from 'effect/ui/testing';

import { galleryBlockPivotBuilder } from '@/src/gallery-block-pivot-builder';

const Demo = Html.component({
  name: 'BlockPivotBuilderTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockPivotBuilder(h)['block-pivot-builder'](),
});

const run = <A>(body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(
    Effect.scoped(body).pipe(Effect.provide(Layer.mergeAll(TestHost.layer(), TestClock.layer()))),
  );

const button = (name: string | RegExp) => HtmlLocator.role('button', { name });

test('web pivot builder renders totals, folds rows, clears and restores', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      expect(play.root.text()).toContain('Bookings pivot');
      expect(play.root.text()).toContain('5,398 bookings in total.');
      expect(play.root.text()).toContain('Harbour Street');
      expect(play.root.text()).toContain('First visit');

      yield* play.click(button('Fold Harbour Street'));
      yield* play.click(button('Unfold Harbour Street'));

      yield* play.click(button(/Clear/u));
      expect(play.root.text()).toContain('Add a figure to Values to see totals.');
      expect(play.root.text()).toContain('Restore the table');

      yield* play.click(button('Restore the table'));
      expect(play.root.text()).toContain('5,398 bookings in total.');

      yield* play.click(button(/Download/u));
      expect(play.root.text()).toContain('Downloaded the table.');
    }),
  ));

test('web pivot builder shows loading, an error that retries, and an empty state', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      expect(play.root.text()).toContain('Loading');
      expect(play.root.text()).toContain('Could not load the bookings. Try again.');
      expect(play.root.text()).toContain('No bookings yet');

      yield* play.click(button('Retry'));
      expect(play.root.text()).not.toContain('Could not load the bookings');
      yield* TestClock.adjust('700 millis');
      yield* TestHost.settle;
      expect(play.root.all(button(/Clear/u)).length).toBe(2);
    }),
  ));

const Layout = UiSchema.TaggedEnum({ Laid: { rows: Schema.String, columns: Schema.String } });

/** A caller that keeps the layout the builder reports, and shows it. */
const Keeper = Html.component({
  name: 'BlockPivotBuilderLayoutTest',
  model: Schema.String,
  message: Layout,
}).make({
  init: () => '',
  update: { Laid: (_, { rows, columns }) => `rows ${rows}; columns ${columns}` },
  view: (h, model) =>
    h.div.children(
      blockPivotBuilder(h, {
        key: 'pivot-builder',
        ...pivotOptions(),
        onLayoutChange: (zones) =>
          Layout.Laid({ rows: zones.rows.join(','), columns: zones.columns.join(',') }),
      }),
      h.p.children(model),
    ),
});

test('web pivot builder reports each new layout', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Keeper, {});
      yield* play.click(button(/Swap/u));
      expect(play.root.text()).toContain('rows month; columns clinic,visit');

      yield* play.click(button(/Clear/u));
      expect(play.root.text()).toContain('rows ; columns ');
    }),
  ));

const Rename = UiSchema.TaggedEnum({ Renamed: {} });

/** A caller that renames a dimension while the records stay the same list. */
const Renamer = Html.component({
  name: 'BlockPivotBuilderRenameTest',
  model: Schema.Boolean,
  message: Rename,
}).make({
  init: () => false,
  update: { Renamed: () => true },
  view: (h, renamed) => {
    const options = pivotOptions();
    return h.div.children(
      h.button.attr('type', 'button').on('click', Rename.Renamed()).children('Rename clinic'),
      blockPivotBuilder(h, {
        key: 'pivot-builder',
        ...options,
        dimensions: renamed
          ? options.dimensions.map((d) => (d.id === 'clinic' ? { ...d, label: 'Practice' } : d))
          : options.dimensions,
      }),
    );
  },
});

test('web pivot builder reads new field names when only the dimensions change', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Renamer, {});
      expect(play.root.text()).not.toContain('Practice');
      yield* play.click(button('Rename clinic'));
      expect(play.root.text()).toContain('Practice');
    }),
  ));
