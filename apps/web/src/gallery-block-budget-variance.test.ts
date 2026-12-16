import { expect, test } from 'bun:test';

import * as BudgetVariance from '@repo/design-system/fixtures/budget-variance';
import { blockBudgetVariance } from '@repo/design-system/ui/web/block-budget-variance';
import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { TestClock } from 'effect/testing';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { Locator, TestHost } from 'effect/ui/testing';

import { galleryBlockBudgetVariance } from '@/src/gallery-block-budget-variance';

const Demo = Html.component({
  name: 'BlockBudgetVarianceTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockBudgetVariance(h)['block-budget-variance'](),
});

const run = <A>(body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(
    Effect.scoped(body).pipe(Effect.provide(Layer.mergeAll(TestHost.layer(), TestClock.layer()))),
  );

const team = (name: string) => HtmlLocator.role('button', { name: new RegExp(`^${name}`, 'u') });
/** The live block's control, the first of the frames on the page. */
const first = (locator: Locator.Locator) =>
  Locator.make(`first ${locator.description}`, (root) => locator.all(root).slice(0, 1));
const wait = (ms: number) =>
  Effect.gen(function* () {
    yield* TestClock.adjust(`${ms} millis`);
    yield* TestHost.settle;
  });

test('web budget variance opens one team at a time', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      expect(play.root.text()).toContain('Fernhill operating spend, October 2026');
      expect(play.root.get(team('Product and engineering,')).attrs).toHaveProperty(
        'aria-expanded',
        'true',
      );
      expect(play.root.get(team('Growth,')).attrs).toHaveProperty('aria-expanded', 'false');

      yield* play.click(team('Growth,'));
      expect(play.root.get(team('Growth,')).attrs).toHaveProperty('aria-expanded', 'true');
      expect(play.root.get(team('Product and engineering,')).attrs).toHaveProperty(
        'aria-expanded',
        'false',
      );

      yield* play.click(team('Growth,'));
      expect(play.root.get(team('Growth,')).attrs).toHaveProperty('aria-expanded', 'false');
    }),
  ));

test('web budget variance asks for a period, loads, then shows its figures', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      expect(play.root.all(team('Operations, \\$93\\.4K of \\$101\\.0K')).length).toBe(1);
      const statuses = play.root.all(HtmlLocator.role('status')).length;

      yield* play.click(first(HtmlLocator.role('radio', { name: 'Quarter' })));
      expect(play.root.text()).toContain('Fernhill operating spend, July to October 2026');
      expect(play.root.query(team('Operations,'))).toBeUndefined();
      // The live block now shows its loading status too.
      expect(play.root.all(HtmlLocator.role('status')).length).toBe(statuses + 1);

      yield* wait(700);
      expect(play.root.all(team('Operations, \\$394\\.5K of \\$404\\.0K')).length).toBe(1);

      yield* play.click(first(HtmlLocator.role('radio', { name: 'Year to date' })));
      expect(play.root.text()).toContain('Fernhill operating spend, January to October 2026');
      yield* wait(700);
      expect(play.root.all(team('Operations, \\$1\\.06M of \\$1\\.01M')).length).toBe(1);
    }),
  ));

test('web budget variance shows loading, an error that retries, and an empty state', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      expect(play.root.text()).toContain('Loading');
      expect(play.root.text()).toContain('Could not load the spend. Try again.');
      expect(play.root.text()).toContain('No budgets yet');

      yield* play.click(HtmlLocator.role('button', { name: 'Retry' }));
      expect(play.root.text()).not.toContain('Could not load the spend');
      yield* wait(700);
      expect(play.root.all(team('Growth,')).length).toBe(2);
    }),
  ));

const Localized = Html.component({
  name: 'BlockBudgetVarianceLocaleTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) =>
    blockBudgetVariance(h, {
      title: 'Budget gegen Ist',
      totalLabel: 'Gesamt',
      currency: 'EUR',
      locale: 'de-DE',
      teams: BudgetVariance.teamsFor('month'),
      periods: BudgetVariance.PERIODS,
      empty: { title: 'Keine Budgets' },
      labels: { of: 'von', overBudget: 'über Budget', underBudget: 'unter Budget' },
    }),
});

test('web budget variance prints figures in the caller locale and labels', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Localized, {});
      expect(
        play.root.all(
          team('Operations, 93\\.400,0\\s€ von 101\\.000,0\\s€, 7600,0\\s€ unter Budget'),
        ).length,
      ).toBe(1);
    }),
  ));

const ariaStarting = (start: string) =>
  Locator.make(start, (root) =>
    Locator.elements(root).filter((n) => String(n.attrs?.['aria-label'] ?? '').startsWith(start)),
  );

const Edges = Html.component({
  name: 'BlockBudgetVarianceEdgesTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) =>
    blockBudgetVariance(h, {
      title: 'Budget against actual',
      totalLabel: 'Total',
      currency: 'USD',
      locale: 'en-US',
      teams: [
        {
          id: 'ops',
          name: 'Operations',
          lines: [
            { name: 'Rent', budget: 1000, actual: 1000 },
            { name: 'Repairs', budget: 0, actual: 400 },
          ],
        },
      ],
      periods: BudgetVariance.PERIODS,
      empty: { title: 'No budgets yet' },
    }),
});

test('web budget variance names spend on budget and spend with no budget', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Edges, {});
      expect(play.root.text()).toContain('on budget');
      expect(play.root.text()).toContain('no budget');
      expect(play.root.text()).not.toMatch(/(^|\D)0\.0% over/u);
      expect(play.root.get(ariaStarting('Rent,')).attrs?.['aria-label']).toBe(
        'Rent, $1.0K of $1.0K, on budget',
      );
      expect(play.root.get(ariaStarting('Repairs,')).attrs?.['aria-label']).toBe(
        'Repairs, $400 of $0, no budget',
      );
    }),
  ));
