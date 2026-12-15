import { expect, test } from 'bun:test';

import { tabBar } from '@repo/design-system/ui/web/tab-bar';
import { Effect, Layer, Schema } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { TestHost } from 'effect/ui/testing';
import { Dumbbell, Refrigerator, Sun, User, Utensils } from 'lucide';

const Message = UiSchema.TaggedEnum({
  Select: { key: Schema.String },
});

const destinations = [
  { key: 'today', label: 'Today', href: '/today', icon: Sun },
  { key: 'pantry', label: 'Pantry', href: '/pantry', icon: Refrigerator },
  { key: 'meals', label: 'Meals', href: '/meals', icon: Utensils },
  { key: 'train', label: 'Train', href: '/train', icon: Dumbbell },
  { key: 'account', label: 'Account', href: '/account', icon: User },
] as const;

const Sample = Html.component({
  name: 'WebTabBarTest',
  model: Schema.Struct({ active: Schema.String }),
  message: Message,
}).make({
  init: () => ({ active: 'today' }),
  update: {
    Select: ($, { key }) => $.evolve({ active: key }),
  },
  view: (h, model) =>
    tabBar(h, {
      label: 'Fond navigation',
      items: destinations.map((dest) => ({
        ...dest,
        active: model.active === dest.key,
        onPress: Message.Select({ key: dest.key }),
      })),
    }),
});

test('web tabBar renders nav landmark with real links, aria-current, and plain-click dispatch', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Sample, {});
      const navLocator = HtmlLocator.role('navigation', { name: 'Fond navigation' });
      const nav = play.root.get(navLocator);
      expect(nav.tag).toBe('nav');
      expect(nav.attrs?.['style']).toContain('padding-bottom:env(safe-area-inset-bottom)');

      const today = play.root.get(HtmlLocator.role('link', { name: 'Today' }));
      const pantry = play.root.get(HtmlLocator.role('link', { name: 'Pantry' }));
      expect(today.attrs?.['href']).toBe('/today');
      expect(today.attrs?.['aria-current']).toBe('page');
      expect(pantry.attrs?.['href']).toBe('/pantry');
      expect(pantry.attrs?.['aria-current']).toBeUndefined();

      // Modified click (Cmd+Click) should not dispatch onPress so the browser opens a new tab.
      yield* play.fire(HtmlLocator.role('link', { name: 'Pantry' }), 'click', {
        button: 0,
        meta: true,
        ctrl: false,
        shift: false,
        alt: false,
      });
      yield* play.expectIgnored();
      yield* TestHost.settle;
      expect(
        play.root.get(HtmlLocator.role('link', { name: 'Today' })).attrs?.['aria-current'],
      ).toBe('page');
      expect(
        play.root.get(HtmlLocator.role('link', { name: 'Pantry' })).attrs?.['aria-current'],
      ).toBeUndefined();

      // Plain left click dispatches onPress and moves aria-current="page".
      yield* play.fire(HtmlLocator.role('link', { name: 'Pantry' }), 'click', {
        button: 0,
        meta: false,
        ctrl: false,
        shift: false,
        alt: false,
      });
      yield* TestHost.settle;
      expect(
        play.root.get(HtmlLocator.role('link', { name: 'Pantry' })).attrs?.['aria-current'],
      ).toBe('page');
      expect(
        play.root.get(HtmlLocator.role('link', { name: 'Today' })).attrs?.['aria-current'],
      ).toBeUndefined();
    }).pipe(Effect.scoped, Effect.provide(Layer.mergeAll(TestHost.layer()))) as Effect.Effect<
      void,
      unknown,
      never
    >,
  );
});
