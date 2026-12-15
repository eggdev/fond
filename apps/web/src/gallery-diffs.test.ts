import { expect, test } from 'bun:test';

import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { TestClock } from 'effect/testing';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { Locator, TestHost } from 'effect/ui/testing';

import { galleryDiffs } from '@/src/gallery-diffs';

const DiffTableDemo = Html.component({
  name: 'GalleryDiffTable',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryDiffs(h)['diff-table'](),
});

const FileDiffDemo = Html.component({
  name: 'GalleryFileDiff',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryDiffs(h)['file-diff'](),
});

const run = <A, E>(body: Effect.Effect<A, E, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(
    body.pipe(Effect.scoped, Effect.provide(Layer.mergeAll(TestHost.layer(), TestClock.layer()))),
  );

const rowByText = (text: string) =>
  Locator.make(`row:${text}`, (root) =>
    Locator.elements(root).filter(
      (node) => node.attrs?.['data-selected'] !== undefined && Locator.textOf(node).includes(text),
    ),
  );

test('web diff table shows the proposed changes, filters changed rows, and selects rows', async () => {
  await run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(DiffTableDemo, {});
      const completed = play.root.text();
      expect(completed).toContain('Supplier');
      expect(completed).toContain('Removed: Rocky Road');
      expect(completed).toContain('Added: Pistachio');
      expect(completed).toContain('Rocky Road');
      expect(completed).toContain('Mint Chip');
      expect(completed).toContain('Pistachio');
      expect(completed).toContain('Seasonal');

      const filterButton = HtmlLocator.role('button', { name: 'Changed only' });
      expect(play.root.get(filterButton).attrs?.['aria-pressed']).toBe('false');
      yield* play.click(filterButton);
      expect(play.root.get(filterButton).attrs?.['aria-pressed']).toBe('true');
      expect(play.root.text()).not.toContain('Mint Chip');
      expect(play.root.text()).toContain('Rocky Road');
      expect(play.root.text()).toContain('Pistachio');

      yield* play.click(filterButton);
      expect(play.root.text()).toContain('Mint Chip');

      const rockyRow = rowByText('Rocky Road');
      expect(play.root.get(rockyRow).attrs?.['aria-selected']).toBe('false');
      yield* play.click(rockyRow);
      expect(play.root.get(rockyRow).attrs?.['aria-selected']).toBe('true');
      yield* play.click(rockyRow);
      expect(play.root.get(rockyRow).attrs?.['aria-selected']).toBe('false');
    }),
  );
});

test('web file diff defaults to unified, switches to split, and selects rows', async () => {
  await run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(FileDiffDemo, {});
      const text = play.root.text();
      expect(text).toContain('src/auth.ts');
      expect(text).toContain('+3');
      expect(text).toContain('-1');
      expect(text).toContain('localStorage.token');
      expect(text).toContain('cookies.get');
      expect(text).toContain('export function getToken');
      expect(text).not.toContain('Before');

      const unifiedBtn = HtmlLocator.role('button', { name: 'Unified' });
      const splitBtn = HtmlLocator.role('button', { name: 'Split' });
      expect(play.root.get(unifiedBtn).attrs?.['aria-pressed']).toBe('true');
      expect(play.root.get(splitBtn).attrs?.['aria-pressed']).toBe('false');

      const lineRow = rowByText('localStorage.token');
      expect(play.root.get(lineRow).attrs?.['aria-selected']).toBe('false');
      yield* play.click(lineRow);
      expect(play.root.get(lineRow).attrs?.['aria-selected']).toBe('true');

      yield* play.click(splitBtn);
      expect(play.root.get(splitBtn).attrs?.['aria-pressed']).toBe('true');
      expect(play.root.text()).toContain('Before');
      expect(play.root.text()).toContain('After');

      yield* play.click(unifiedBtn);
      expect(play.root.get(unifiedBtn).attrs?.['aria-pressed']).toBe('true');
      expect(play.root.text()).not.toContain('Before');
    }),
  );
});
