import { expect, test } from 'bun:test';

import * as ConnectedScatter from '@repo/design-system/fixtures/connected-scatter';
import { blockConnectedScatter } from '@repo/design-system/ui/web/block-connected-scatter';
import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { TestClock } from 'effect/testing';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { Locator, TestHost } from 'effect/ui/testing';

import { galleryBlockConnectedScatter } from '@/src/gallery-block-connected-scatter';

const Demo = Html.component({
  name: 'BlockConnectedScatterTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockConnectedScatter(h)['block-connected-scatter'](),
});

const run = <A>(body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(
    Effect.scoped(body).pipe(Effect.provide(Layer.mergeAll(TestHost.layer(), TestClock.layer()))),
  );

/** The live block's control, the first of the frames on the page. */
const first = (locator: Locator.Locator) =>
  Locator.make(`first ${locator.description}`, (root) => locator.all(root).slice(0, 1));
const wait = (ms: number) =>
  Effect.gen(function* () {
    yield* TestClock.adjust(`${ms} millis`);
    yield* TestHost.settle;
  });

test('web connected scatter switches channels and plays through the months', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      expect(play.root.text()).toContain('Cost of new clinics');
      expect(play.root.text()).toContain('Oct 2026');
      expect(play.root.text()).toContain('Out of target');
      expect(play.root.text()).toContain('$65,520');
      expect(play.root.text()).toContain('Clinics won');

      yield* play.click(first(HtmlLocator.role('radio', { name: 'Referrals' })));
      expect(play.root.text()).toContain('In target');
      expect(play.root.text()).toContain('$770');

      yield* play.click(HtmlLocator.role('button', { name: 'Play' }));
      expect(play.root.text()).toContain('Nov 2025');
      expect(play.root.text()).toContain('Pause');
      yield* wait(700);
      expect(play.root.text()).toContain('Dec 2025');
    }),
  ));

test('web connected scatter shows loading, an error that retries, and an empty state', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      expect(play.root.text()).toContain('Loading');
      expect(play.root.text()).toContain('Could not load the clinics. Try again.');
      expect(play.root.text()).toContain('No clinics won yet');
      const latestOnce = play.root.text().split('Oct 2026').length - 1;
      expect(latestOnce).toBeGreaterThan(0);

      yield* play.click(HtmlLocator.role('button', { name: 'Retry' }));
      expect(play.root.text()).not.toContain('Could not load the clinics');
      yield* wait(700);
      expect(play.root.all(HtmlLocator.role('button', { name: 'Play' })).length).toBe(2);
      // The card that mounted with no channels opens on the latest month once they arrive.
      expect(play.root.text().split('Oct 2026').length - 1).toBe(latestOnce * 2);
    }),
  ));

const Localized = Html.component({
  name: 'BlockConnectedScatterLocaleTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) =>
    blockConnectedScatter(h, {
      title: 'Kosten neuer Kunden',
      channels: ConnectedScatter.scatterChannels,
      target: ConnectedScatter.scatterTarget,
      currency: 'EUR',
      locale: 'de-DE',
      empty: { title: 'Noch keine Kunden' },
      labels: { inTarget: 'Im Ziel', outOfTarget: 'Außerhalb' },
    }),
});

test('web connected scatter prints money and months in the caller locale', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Localized, {});
      expect(play.root.text()).toMatch(/65\.520\s€/u);
      expect(play.root.text()).toContain('Okt. 2026');
      expect(play.root.text()).toContain('Außerhalb');
    }),
  ));
