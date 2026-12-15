import { expect, test } from 'bun:test';

import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { Locator, TestHost } from 'effect/ui/testing';

import { galleryVariantsA } from '@/src/gallery-variants-a';

type Route =
  | 'accordion-bordered'
  | 'accordion-flush'
  | 'alert-with-icons'
  | 'badge-with-dots'
  | 'progress-sizes'
  | 'input-with-icons';

const demo = (route: Route) =>
  Html.component({
    name: `GalleryVariantsA${route}`,
    model: Schema.Null,
    message: Schema.Never,
  }).make({
    init: () => null,
    update: {},
    view: (h) => galleryVariantsA(h)[route](),
  });

const run = (body: Effect.Effect<void, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(
    Effect.scoped(body).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))) as Effect.Effect<
      void,
      unknown,
      never
    >,
  );

const trigger = (name: string) => HtmlLocator.role('button', { name });

test('web bordered accordion opens an item on click, closes the open one, and collapses on a second click', async () => {
  await run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(demo('accordion-bordered'), {});
      // Expanded state, as assistive tech reads it: the trigger's aria-expanded.
      const expanded = (name: string) => play.root.get(trigger(name)).attrs?.['aria-expanded'];
      expect(expanded('Free shipping?')).toBe('true');
      expect(expanded('Return policy?')).toBe('false');
      yield* play.click(trigger('Return policy?'));
      expect(expanded('Return policy?')).toBe('true');
      expect(expanded('Free shipping?')).toBe('false');
      yield* play.click(trigger('Return policy?'));
      expect(expanded('Return policy?')).toBe('false');
      expect(expanded('Free shipping?')).toBe('false');
      yield* play.click(trigger('Free shipping?'));
      expect(expanded('Free shipping?')).toBe('true');
    }),
  );
});

test('web bordered accordion boxes each item and keeps the chevron muted at 20px', async () => {
  await run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(demo('accordion-bordered'), {});
      expect(play.root.all(Locator.attr('data-accordion-trigger')).length).toBe(2);
      const chevrons = play.root.all(Locator.tag('svg'));
      expect(chevrons.length).toBe(2);
      expect(chevrons[0]?.attrs?.['width']).toBe('20');
      expect(chevrons[0]?.attrs?.['aria-hidden']).toBe('true');
      expect(play.root.text()).toContain('On orders over $50.');
    }),
  );
});

test('web flush accordion opens an item on click and closes the open one', async () => {
  await run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(demo('accordion-flush'), {});
      const expanded = (name: string) => play.root.get(trigger(name)).attrs?.['aria-expanded'];
      expect(expanded("What's included?")).toBe('true');
      expect(expanded('Cancel anytime?')).toBe('false');
      yield* play.click(trigger('Cancel anytime?'));
      expect(expanded('Cancel anytime?')).toBe('true');
      expect(expanded("What's included?")).toBe('false');
      yield* play.click(trigger('Cancel anytime?'));
      expect(expanded('Cancel anytime?')).toBe('false');
    }),
  );
});

test('web alert with icons renders a leading icon in each alert and the warning title', async () => {
  await run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(demo('alert-with-icons'), {});
      const alerts = play.root.all(HtmlLocator.role('alert'));
      expect(alerts.length).toBe(2);
      expect(play.root.all(Locator.tag('svg')).length).toBe(2);
      expect(play.root.text()).toContain('Info');
      expect(play.root.text()).toContain('Warning');
      expect(play.root.text()).toContain('Disk usage is at 92% capacity.');
    }),
  );
});

test('web badges with dots render a decorative dot before each label', async () => {
  await run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(demo('badge-with-dots'), {});
      const dots = play.root.all(Locator.attr('aria-hidden', 'true'));
      expect(dots.length).toBe(3);
      for (const label of ['Active', 'Pending', 'Error']) {
        expect(play.root.text()).toContain(label);
      }
    }),
  );
});

test('web progress sizes render three labelled progress bars at their values', async () => {
  await run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(demo('progress-sizes'), {});
      const expected: ReadonlyArray<readonly [string, string]> = [
        ['Thin', '72'],
        ['Default', '55'],
        ['Thick', '40'],
      ];
      for (const [label, now] of expected) {
        const bar = play.root.get(HtmlLocator.role('progressbar', { name: label }));
        expect(bar.attrs?.['aria-valuenow']).toBe(now);
        expect(bar.attrs?.['data-state']).toBe('loading');
      }
    }),
  );
});

test('web input with icons pairs each input with a decorative leading icon', async () => {
  await run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(demo('input-with-icons'), {});
      expect(play.root.all(Locator.tag('svg')).length).toBe(2);
      expect(play.root.get(HtmlLocator.label('Search')).attrs?.['placeholder']).toBe('Search...');
      expect(play.root.get(HtmlLocator.label('Email address')).attrs?.['type']).toBe('email');
    }),
  );
});
