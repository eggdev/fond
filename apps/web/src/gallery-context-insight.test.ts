import { expect, test } from 'bun:test';

import { insightCards } from '@repo/design-system/ui/web/insight-cards';
import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { TestHost } from 'effect/ui/testing';

import { galleryContextInsight } from '@/src/gallery-context-insight';

const ContextRoot = Html.component({
  name: 'GalleryContextCardsTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryContextInsight(h)['context-cards'](),
});

const InsightRoot = Html.component({
  name: 'GalleryInsightCardsTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryContextInsight(h)['insight-cards'](),
});

const PromptMsg = UiSchema.TaggedEnum({ Asked: { prompt: Schema.String } });
const InsightPromptRoot = Html.component({
  name: 'InsightPromptTest',
  model: Schema.Struct({ last: Schema.String }),
  message: PromptMsg,
}).make({
  init: () => ({ last: '' }),
  update: { Asked: ($, { prompt }) => $.evolve({ last: prompt }) },
  view: (h, model) =>
    h.div.children(
      insightCards(h, {
        key: 'prompted',
        onPrompt: (prompt) => PromptMsg.Asked({ prompt }),
      }),
      h.span.attr('role', 'status').children(model.last ? `Asked: ${model.last}` : ''),
    ),
});

const run = <A>(body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(Effect.scoped(body).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))));

test('web context-cards renders retrieved chunks and standalone card', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(ContextRoot, {});
      const text = play.root.text();
      expect(text).toContain('All chunks');
      expect(text).toContain('32');
      expect(text).toContain('Vendor onboarding rule');
      expect(text).toContain('Dairy Onboarding SOP.pdf');
      expect(text).toContain('Seasonal demand row');
      expect(text).toContain('Pricing note');
      expect(text).toContain('1,250 characters');
      expect(text).toContain('Pricing Policy.pdf');
    }),
  ));

test('web insight-cards navigates pages, inspects points, toggles metric and selects allocation', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(InsightRoot, {});
      expect(play.root.text()).toContain('Insights');
      expect(play.root.text()).toContain('Mint Chip');
      expect(play.root.text()).toContain('Trend snapshot');

      // Inspect first compare point
      const firstPoint = HtmlLocator.role('button', {
        name: 'Point 1: Mint Chip -2.90%, Pistachio +0.22%',
      });
      yield* play.click(firstPoint);
      expect(play.root.get(firstPoint).attrs?.['aria-pressed']).toBe('true');
      expect(play.root.text()).toContain('Mint -2.90% · Pistachio +0.22%');

      // Advance to Anomaly card and switch Spend -> Usage
      const next = HtmlLocator.role('button', { name: 'Next insight' });
      yield* play.click(next);
      expect(play.root.text()).toContain('High freezer spend');
      expect(play.root.text()).toContain('$2,112 threshold');

      const usage = HtmlLocator.role('button', { name: 'Usage' });
      expect(play.root.get(usage).attrs?.['aria-pressed']).toBe('false');
      yield* play.click(usage);
      expect(play.root.get(usage).attrs?.['aria-pressed']).toBe('true');
      expect(play.root.text()).toContain('82 kWh threshold');

      // Advance to Allocation card and select Chocolate segment
      yield* play.click(next);
      expect(play.root.text()).toContain('Vanilla allocation');
      expect(play.root.text()).toContain('$51,785');

      const choc = HtmlLocator.role('button', { name: 'Chocolate: 22.8%' });
      yield* play.click(choc);
      expect(play.root.get(choc).attrs?.['aria-pressed']).toBe('true');
      expect(play.root.text()).toContain('$16,278');

      // Navigate back to Anomaly card
      const prev = HtmlLocator.role('button', { name: 'Previous insight' });
      yield* play.click(prev);
      expect(play.root.text()).toContain('High freezer spend');
    }),
  ));

test('web insight-cards emits onPrompt when suggested prompt pill is clicked', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(InsightPromptRoot, {});
      const pill = HtmlLocator.role('button', { name: 'Should I rebalance flavors?' });
      yield* play.click(pill);
      expect(play.root.text()).toContain('Asked: Should I rebalance flavors?');
    }),
  ));
