import { expect, test } from 'bun:test';

import { checkboxGroup } from '@repo/design-system/ui/web/checkbox-group';
import { Effect, Layer, Schema } from 'effect';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { Locator, TestHost } from 'effect/ui/testing';

import { galleryChecks } from '@/src/gallery-checks';
import { galleryChoiceGroups } from '@/src/gallery-choice-groups';

const Root = Html.component({
  name: 'ChoiceLabelsTest',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) =>
    h.div.children(galleryChoiceGroups(h)['radio-group'](), galleryChecks(h)['checkbox-group']()),
});

test('a radio group and a checkbox group draw their titles and take them as their names', async () => {
  await Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const play = yield* HtmlPlay.make(Root, {});
        for (const [role, name] of [
          ['radiogroup', 'Density'],
          ['radiogroup', 'Plan'],
          ['group', 'Fruit'],
          ['group', 'Days'],
        ] as const) {
          const group = play.root.get(HtmlLocator.role(role, { name }));
          const title = Locator.all(
            play.root.container,
            Locator.attr('id', group.attrs?.['aria-labelledby'] ?? ''),
          );
          expect(title.map((node) => Locator.textOf(node))).toEqual([name]);
          expect(group.attrs?.['aria-label']).toBeUndefined();
        }
      }).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))),
    ),
  );
});

const Placed = Html.component({
  name: 'ChoicePlacedTest',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) =>
    checkboxGroup(h, {
      key: 'days',
      label: 'Days',
      className: 'col-span-2',
      value: [],
      onValueChange: () => {},
      options: [{ value: 'mon', label: 'Mon' }],
    }),
});

test('a titled group takes the caller layout class on its outer node', async () => {
  await Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const play = yield* HtmlPlay.make(Placed, {});
        const group = play.root.get(HtmlLocator.role('group', { name: 'Days' }));
        const placed = Locator.all(play.root.container, Locator.tag('div')).filter((node) =>
          (node.attrs?.['class'] ?? '').includes('col-span-2'),
        );
        expect(placed).toHaveLength(1);
        expect(group.attrs?.['class'] ?? '').not.toContain('col-span-2');
      }).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))),
    ),
  );
});
