import { expect, test } from 'bun:test';

import { Effect, Layer, Schema, Stream } from 'effect';
import type { Scope } from 'effect';
import { TestClock } from 'effect/testing';
import { Mount } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { TestHost } from 'effect/ui/testing';

import { galleryPopovers } from '@/src/gallery-popovers';

type Route = 'popover' | 'hover-card' | 'tooltip';
const demo = (route: Route) =>
  Html.component({ name: `Popovers${route}`, model: Schema.Null, message: Schema.Never }).make({
    init: () => null,
    update: {},
    view: (h) => galleryPopovers(h)[route](),
  });

/*
 * `TestHost` never runs a mount's body, and the kit hears Escape and a press
 * outside in a mount that listens on the document. So the test sends what that
 * mount would have: a definition of the kit's mount name stands in for it, and
 * `mounted` matches the live mount by that name.
 */
type Closing =
  | { readonly _tag: 'PressedEscape' }
  | { readonly _tag: 'LeftHoverArea' }
  | { readonly _tag: 'PressedOutside'; readonly pointerType: string };
const kitMount = (name: string) =>
  Mount.makeStream(name, {}, () => Stream.empty as Stream.Stream<Closing>);
const dialog = kitMount('TrackDialog');
const previewCard = kitMount('TrackPreviewCardPresence');
const tooltip = kitMount('TrackTooltip');
const escape = { _tag: 'PressedEscape' } as const;
const left = { _tag: 'LeftHoverArea' } as const;

const run = (body: Effect.Effect<void, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(
    body.pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestClock.layer())),
    ) as Effect.Effect<void, unknown, never>,
  );
const mouse = { pointerType: 'mouse' };
const text = 'Set the dimensions for the layer.';

test('web popover opens on click and closes on Escape and on a press outside', async () => {
  await run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(demo('popover'), {});
      const trigger = HtmlLocator.role('button', { name: 'Open popover' });
      const state = () => play.root.get(trigger).attrs?.['data-state'];
      expect(play.root.text()).not.toContain(text);
      expect(state()).toBe('closed');
      yield* play.click(trigger);
      expect(play.root.text()).toContain(text);
      expect(state()).toBe('open');
      expect(play.root.get(trigger).attrs?.['aria-expanded']).toBe('true');
      yield* play.mounted(dialog, escape);
      expect(play.root.text()).not.toContain(text);
      expect(state()).toBe('closed');
      yield* play.click(trigger);
      expect(play.root.text()).toContain('Dimensions');
      yield* play.mounted(dialog, { _tag: 'PressedOutside', pointerType: 'mouse' });
      expect(play.root.text()).not.toContain('Dimensions');
      yield* play.click(trigger);
      yield* play.click(trigger);
      expect(play.root.text()).not.toContain(text);
    }),
  );
});

test('web hover card opens after its delay on hover and on focus, and closes on leave and Escape', async () => {
  await run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(demo('hover-card'), {});
      const link = HtmlLocator.role('link', { name: '@nextjs' });
      const shown = () => play.root.text().includes('Joined December 2021');
      yield* play.fire(link, 'pointerenter', mouse);
      yield* TestClock.adjust('600 millis');
      expect(shown()).toBe(false);
      yield* TestClock.adjust('150 millis');
      expect(shown()).toBe(true);
      yield* play.fire(link, 'pointerleave', mouse);
      yield* play.mounted(previewCard, left);
      yield* TestClock.adjust('200 millis');
      expect(shown()).toBe(true);
      yield* TestClock.adjust('150 millis');
      expect(shown()).toBe(false);
      yield* play.focus(link);
      yield* TestClock.adjust('750 millis');
      expect(shown()).toBe(true);
      yield* play.mounted(previewCard, escape);
      expect(shown()).toBe(false);
      const instant = HtmlLocator.role('link', { name: 'Instant card' });
      yield* play.fire(instant, 'pointerenter', mouse);
      yield* TestClock.adjust('1 millis');
      expect(play.root.text()).toContain('No delays, above the link.');
    }),
  );
});

test('web tooltip shows on hover after its delay and on focus at once, and hides on Escape', async () => {
  await run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(demo('tooltip'), {});
      const top = HtmlLocator.role('button', { name: 'Top' });
      const state = (name: string) =>
        play.root.get(HtmlLocator.role('button', { name })).attrs?.['data-state'];
      yield* play.fire(top, 'pointerenter', mouse);
      yield* TestClock.adjust('600 millis');
      expect(state('Top')).toBe('closed');
      yield* TestClock.adjust('150 millis');
      expect(state('Top')).toBe('delayed-open');
      expect(play.root.get(top).attrs?.['aria-describedby']).toBeDefined();
      yield* play.mounted(tooltip, escape);
      expect(state('Top')).toBe('closed');
      expect(play.root.get(top).attrs?.['aria-describedby']).toBeUndefined();
      const right = HtmlLocator.role('button', { name: 'Right' });
      yield* play.focus(right);
      expect(state('Right')).toBe('instant-open');
      yield* play.blur(right);
      expect(state('Right')).toBe('closed');
      yield* play.fire(top, 'pointerenter', mouse);
      yield* TestClock.adjust('1 millis');
      expect(state('Top')).toBe('instant-open');
      yield* play.fire(top, 'pointerleave', mouse);
      yield* play.mounted(tooltip, left);
      expect(state('Top')).toBe('closed');
      yield* TestClock.adjust('400 millis');
      yield* play.fire(top, 'pointerenter', mouse);
      yield* TestClock.adjust('600 millis');
      expect(state('Top')).toBe('closed');
      yield* TestClock.adjust('150 millis');
      expect(state('Top')).toBe('delayed-open');
    }),
  );
});
