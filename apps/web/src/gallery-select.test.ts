import { expect, test } from 'bun:test';

import { Effect, Layer, Schema } from 'effect';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { Locator, TestHost } from 'effect/ui/testing';

import { gallerySelect } from '@/src/gallery-select';

const Root = Html.component({
  name: 'SelectGalleryTest',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => gallerySelect(h).select(),
});
const fruit = HtmlLocator.role('combobox', { name: 'Fruit' });

test('web fruit select lists its two groups and nothing else, and picks an option', async () => {
  await Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const play = yield* HtmlPlay.make(Root, {});
        expect(play.root.text()).not.toContain('Fruits');
        yield* play.click(fruit);
        const text = play.root.text();
        expect(text).toContain('Fruits');
        expect(text).toContain('Vegetables');
        expect(text).not.toContain('Scroll option');
        yield* play.click(HtmlLocator.role('option', { name: 'Blueberry' }));
        expect(play.root.text()).toContain('Blueberry');
        expect(play.root.text()).not.toContain('Vegetables');
      }).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))),
    ),
  );
});

test('a whole select ties its visible label, keeps its choice inside and shows hints and an empty row', async () => {
  await Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const play = yield* HtmlPlay.make(Root, {});
        const label = Locator.all(play.root.container, Locator.tag('label')).find(
          (node) => Locator.textOf(node) === 'Plan',
        );
        const trigger = play.root.get(Locator.attr('id', label?.attrs?.['for'] ?? '-'));
        expect(Locator.textOf(trigger)).toContain('Team');
        expect(trigger.attrs?.['aria-label']).toBeUndefined();
        yield* play.click(Locator.attr('id', label?.attrs?.['for'] ?? '-'));
        expect(play.root.text()).toContain('$12 a seat');
        expect(play.root.text()).toContain('Talk to sales');
        yield* play.click(HtmlLocator.role('option', { name: /Starter/u }));
        expect(
          Locator.textOf(play.root.get(Locator.attr('id', label?.attrs?.['for'] ?? '-'))),
        ).toContain('Starter');
        const workspace = Locator.all(play.root.container, Locator.tag('label')).find(
          (node) => Locator.textOf(node) === 'Workspace',
        );
        const empty = Locator.attr('id', workspace?.attrs?.['for'] ?? '-');
        expect(Locator.textOf(play.root.get(empty))).toContain('Select an option');
        yield* play.click(empty);
        expect(play.root.text()).toContain('No workspaces yet');
      }).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))),
    ),
  );
});
