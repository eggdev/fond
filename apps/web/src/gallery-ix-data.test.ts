import { expect, test } from 'bun:test';

import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { Locator, TestHost } from 'effect/ui/testing';

import { galleryIxData } from '@/src/gallery-ix-data';

const route = (name: 'ix-filter-grid' | 'ix-sortable-table' | 'ix-tree-view') =>
  Html.component({
    name: `GalleryIxDataTest-${name}`,
    model: Schema.Null,
    message: UiSchema.TaggedEnum({}),
  }).make({
    init: () => null,
    update: {},
    view: (h) => galleryIxData(h)[name](),
  });

const run = <A>(body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(Effect.scoped(body).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))));

const treeItem = (name: RegExp) => HtmlLocator.role('treeitem', { name });

const firstUnitsButton = Locator.make('first Units button', (root) =>
  HtmlLocator.role('button', { name: 'Units' }).all(root).slice(0, 1),
);

test('web ix-filter-grid filters items by category pill, shows counts and supports empty state', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(route('ix-filter-grid'), {});
      const radios = play.root.all(HtmlLocator.role('radio'));
      expect(radios).toHaveLength(5);
      expect(
        play.root.get(HtmlLocator.role('radio', { name: /All/u })).attrs?.['aria-checked'],
      ).toBe('true');
      expect(play.root.text()).toContain('Riverside lofts');
      expect(play.root.text()).toContain('Elm Street flats');
      expect(play.root.text()).toContain('All: 9 of 9 shown');

      yield* play.click(HtmlLocator.role('radio', { name: /Paused/u }));
      expect(
        play.root.get(HtmlLocator.role('radio', { name: /Paused/u })).attrs?.['aria-checked'],
      ).toBe('true');
      expect(play.root.text()).toContain('Elm Street flats');
      expect(play.root.text()).not.toContain('Riverside lofts');
      expect(play.root.text()).toContain('Paused: 2 of 9 shown');

      yield* play.click(HtmlLocator.role('radio', { name: /Drafts/u }));
      expect(play.root.text()).toContain('Nothing matches this filter');
      expect(play.root.text()).toContain('Drafts: 0 of 9 shown');
    }),
  ));

test('web ix-sortable-table cycles aria-sort on clickable headers and toggles follow marks', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(route('ix-sortable-table'), {});
      const tables = play.root.all(HtmlLocator.role('table'));
      expect(tables).toHaveLength(2);

      const unitsHeaders = HtmlLocator.role('columnheader', { name: 'Units' });
      const firstUnitsHeader = () => play.root.all(unitsHeaders)[0];
      expect(firstUnitsHeader()?.attrs?.['aria-sort']).toBe('none');
      expect(play.root.all(unitsHeaders)[1]?.attrs?.['aria-sort']).toBe('descending');

      yield* play.click(firstUnitsButton);
      expect(firstUnitsHeader()?.attrs?.['aria-sort']).toBe('ascending');
      expect(play.root.text()).toContain('Sorted by Units, ascending. 6 rows.');

      yield* play.click(firstUnitsButton);
      expect(firstUnitsHeader()?.attrs?.['aria-sort']).toBe('descending');

      yield* play.click(firstUnitsButton);
      expect(firstUnitsHeader()?.attrs?.['aria-sort']).toBe('none');
      expect(play.root.text()).toContain('Original order restored. 6 rows.');

      const followMaple = HtmlLocator.role('button', { name: 'Follow Maple Court' });
      expect(play.root.get(followMaple).attrs?.['aria-pressed']).toBe('false');
      yield* play.click(followMaple);
      expect(play.root.get(followMaple).attrs?.['aria-pressed']).toBe('true');
    }),
  ));

test('web ix-tree-view expands, collapses, selects and handles arrow key navigation', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(route('ix-tree-view'), {});
      expect(play.root.all(HtmlLocator.role('tree'))).toHaveLength(1);

      expect(play.root.get(treeItem(/^src$/u)).attrs?.['aria-expanded']).toBe('true');
      expect(play.root.get(treeItem(/^public$/u)).attrs?.['aria-expanded']).toBe('false');
      expect(play.root.text()).toContain('button.tsx');
      expect(play.root.text()).not.toContain('favicon.ico');

      yield* play.click(treeItem(/^button\.tsx/u));
      expect(play.root.text()).toContain('Selected: src/components/button');

      yield* play.keydown(treeItem(/^public$/u), 'ArrowRight');
      expect(play.root.get(treeItem(/^public$/u)).attrs?.['aria-expanded']).toBe('true');
      expect(play.root.text()).toContain('favicon.ico');

      yield* play.keydown(treeItem(/^public$/u), 'ArrowLeft');
      expect(play.root.get(treeItem(/^public$/u)).attrs?.['aria-expanded']).toBe('false');
      expect(play.root.text()).not.toContain('favicon.ico');
    }),
  ));
