import { expect, test } from 'bun:test';

import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { Locator, TestHost } from 'effect/ui/testing';

import { galleryItem } from '@/src/gallery-item';

const route = (name: 'item' | 'loading-state' | 'icon-toolbar') =>
  Html.component({
    name: `GalleryItemTest-${name}`,
    model: Schema.Null,
    message: UiSchema.TaggedEnum({}),
  }).make({
    init: () => null,
    update: {},
    view: (h) => galleryItem(h)[name](),
  });

const run = <A>(body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(Effect.scoped(body).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))));

test('web item draws a link row, a disabled row and a row that is not interactive', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(route('item'), {});
      expect(play.root.text()).toContain('Name, photo and contact details');
      const disabled = Locator.make('disabled item', (root) =>
        Locator.elements(root).filter((node) => node.attrs?.['aria-disabled'] === 'true'),
      );
      expect(play.root.all(disabled)).toHaveLength(1);
      const link = play.root.get(HtmlLocator.role('link'));
      expect(link.attrs?.['href']).toBe('#docs');
      expect(play.root.text()).toContain('Opened in this tab');
    }),
  ));

test('web loading state mounts its loaders on Start and starts the elapsed counters', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(route('loading-state'), {});
      expect(play.root.all(HtmlLocator.role('status'))).toHaveLength(0);
      yield* play.click(HtmlLocator.role('button', { name: 'Start' }));
      const statuses = play.root.all(HtmlLocator.role('status'));
      expect(statuses).toHaveLength(3);
      expect(statuses.map((status) => status.attrs?.['aria-live'])).toEqual([
        'polite',
        'polite',
        'polite',
      ]);
      expect(play.root.text()).toContain('Reading files');
      const before = play.root.text();
      expect(before).toMatch(/Churning\d\.\ds/u);
      yield* Effect.sleep(250);
      expect(play.root.text()).not.toBe(before);
    }),
  ));

test('web icon toolbar toggles marks together and moves one alignment at a time', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(route('icon-toolbar'), {});
      const pressed = (name: string) =>
        play.root.get(HtmlLocator.role('button', { name })).attrs?.['aria-pressed'];
      expect(pressed('Bold')).toBe('false');
      yield* play.click(HtmlLocator.role('button', { name: 'Bold' }));
      yield* play.click(HtmlLocator.role('button', { name: 'Italic' }));
      expect(pressed('Bold')).toBe('true');
      expect(pressed('Italic')).toBe('true');
      const checked = (name: string) =>
        play.root.get(HtmlLocator.role('radio', { name })).attrs?.['aria-checked'];
      expect(checked('Align left')).toBe('true');
      yield* play.click(HtmlLocator.role('radio', { name: 'Justify' }));
      expect(checked('Justify')).toBe('true');
      expect(checked('Align left')).toBe('false');
    }),
  ));
