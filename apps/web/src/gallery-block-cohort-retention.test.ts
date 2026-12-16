import { expect, test } from 'bun:test';

import { cohortOptions } from '@repo/application/ui/gallery-cohort-retention';
import { blockCohortRetention } from '@repo/design-system/ui/web/block-cohort-retention';
import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { TestClock } from 'effect/testing';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { Locator, TestHost } from 'effect/ui/testing';

import { galleryBlockCohortRetention } from '@/src/gallery-block-cohort-retention';

const Demo = Html.component({
  name: 'BlockCohortRetentionTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockCohortRetention(h)['block-cohort-retention'](),
});

const run = <A>(body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(
    Effect.scoped(body).pipe(Effect.provide(Layer.mergeAll(TestHost.layer(), TestClock.layer()))),
  );

const first = (locator: Locator.Locator) =>
  Locator.make(`first ${locator.description}`, (root) => locator.all(root).slice(0, 1));
const wait = Effect.gen(function* () {
  yield* TestClock.adjust('700 millis');
  yield* TestHost.settle;
});

test('web cohort retention loads a segment and toggles between heatmap and curves', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      expect(play.root.text()).toContain('Clinic retention');
      expect(play.root.text()).toContain(
        'May 2026 signups hold best: 73.5% still book after three months.',
      );
      expect(play.root.text()).toContain('80.9%');

      yield* play.click(first(HtmlLocator.role('radio', { name: 'Self-serve' })));
      expect(play.root.text()).not.toContain('80.9%');
      yield* wait;
      expect(play.root.text()).toContain('77.3%');

      yield* play.click(first(HtmlLocator.role('radio', { name: 'Curves' })));
      expect(play.root.text()).toContain('Months since signup');
      expect(play.root.all(HtmlLocator.role('application')).length).toBe(1);
    }),
  ));

test('web cohort retention shows loading, an error that retries and an empty state', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      expect(play.root.text()).toContain('Loading');
      expect(play.root.text()).toContain('Could not load the signups. Try again.');
      expect(play.root.text()).toContain('No signups yet');

      yield* play.click(HtmlLocator.role('button', { name: 'Retry' }));
      yield* wait;
      expect(play.root.all(HtmlLocator.role('grid')).length).toBe(2);
    }),
  ));

/** Two cohorts too young to reach month 3: nothing after it is measured yet. */
const Young = Html.component({
  name: 'BlockCohortRetentionYoungTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) =>
    blockCohortRetention(h, {
      key: 'young',
      ...cohortOptions('all'),
      cohorts: [
        { id: 'sep', label: 'Sep 2026', size: 40, kept: [40, 31, 27] },
        { id: 'oct', label: 'Oct 2026', size: 50, kept: [50, 39] },
      ],
    }),
});

test('web cohort retention claims no month the cohorts have not reached', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Young, {});
      expect(play.root.text()).toContain('After 1 month');
      expect(play.root.text()).toContain('70 of 90 clinics');
      expect(play.root.text()).toContain('Not reached yet');
      expect(play.root.text()).not.toContain('hold best');
      expect(play.root.text()).not.toContain('0 of 0');
    }),
  ));
