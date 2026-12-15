import { expect, test } from 'bun:test';

import { Effect, Layer, Schema } from 'effect';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { Locator, TestHost } from 'effect/ui/testing';

import { galleryChartsMatrix } from '@/src/gallery-charts-matrix';

type Route = keyof ReturnType<typeof galleryChartsMatrix>;

const Sample = (name: Route) =>
  Html.component({
    name: `ChartsMatrix-${name}`,
    model: Schema.Null,
    message: Schema.Never,
  }).make({ init: () => null, update: {}, view: (h) => galleryChartsMatrix(h)[name]() });

const dataAttr = (attr: string, value: string) =>
  Locator.make(`${attr}=${value}`, (root) =>
    Locator.elements(root).filter((node) => node.attrs?.[attr] === value),
  );

test('web charts-heatmap inspects cells on hover and keyboard, and cycles dataset', async () => {
  await Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const play = yield* HtmlPlay.make(Sample('charts-heatmap'), {});
        for (const label of ['Mon', 'Wed', 'Fri', 'Less', 'More']) {
          yield* play.expect(Locator.text(label)).toExist();
        }
        yield* play.fire(dataAttr('data-cell', '10'), 'pointerenter');
        yield* play.expect(Locator.text('Activity')).toExist();

        // Keyboard navigation moves across cells and Escape clears tooltip
        const plot = HtmlLocator.role('img');
        yield* play.fire(plot, 'keydown', { key: 'ArrowRight' });
        yield* play.expect(Locator.text('Activity')).toExist();
        yield* play.fire(plot, 'keydown', { key: 'Escape' });
        expect(play.root.text()).not.toContain('Activity');

        // Toggle dataset via Button
        yield* play.fire(HtmlLocator.role('button', { name: 'Next data' }), 'click');
        yield* play.fire(dataAttr('data-legend-level', '3'), 'pointerenter');
        yield* play.expect(Locator.text('More')).toExist();
      }).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))),
    ),
  );
});

test('web charts-heatmap-hover toggles quarter separators and scales active cell', async () => {
  await Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const play = yield* HtmlPlay.make(Sample('charts-heatmap-hover'), {});
        expect(play.root.text()).not.toContain('Q2');

        yield* play.fire(HtmlLocator.role('button', { name: 'Toggle quarters' }), 'click');
        yield* play.expect(Locator.text('Q2')).toExist();
        yield* play.expect(Locator.text('Q3')).toExist();

        yield* play.fire(dataAttr('data-cell', '5'), 'pointerenter');
        yield* play.expect(Locator.text('Activity')).toExist();
      }).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))),
    ),
  );
});

test('web charts-heatmap-loading switches between loading skeleton and ready data', async () => {
  await Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const play = yield* HtmlPlay.make(Sample('charts-heatmap-loading'), {});
        yield* play.expect(HtmlLocator.role('status')).toExist();
        expect(play.root.text()).toContain('Loading');

        yield* play.fire(HtmlLocator.role('button', { name: 'Ready' }), 'click');
        yield* play.fire(dataAttr('data-cell', '3'), 'pointerenter');
        expect(play.root.text()).toContain('Activity');
      }).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))),
    ),
  );
});

test('web charts-scatter inspects points, dims legend series, and rescales data', async () => {
  await Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const play = yield* HtmlPlay.make(Sample('charts-scatter'), {});
        for (const text of ['Alpha', '540', 'Beta', '320']) {
          yield* play.expect(Locator.text(text)).toExist();
        }
        yield* play.fire(dataAttr('data-point', '0'), 'pointerenter');
        expect(play.root.text()).toContain('Wed, Jan 1');

        const alphaRow = HtmlLocator.role('listitem', { name: 'Alpha: 540' });
        yield* play.fire(alphaRow, 'pointerenter');
        expect(play.root.get(dataAttr('data-point', '24')).attrs?.['opacity']).toBe('0.22');
        yield* play.fire(alphaRow, 'pointerleave');

        yield* play.fire(HtmlLocator.role('button', { name: 'Rescale' }), 'click');
        expect(play.root.text()).toContain('6k');
      }).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))),
    ),
  );
});

test('web charts-scatter-jitter renders monthly strip plot with tooltip inspection', async () => {
  await Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const play = yield* HtmlPlay.make(Sample('charts-scatter-jitter'), {});
        for (const month of ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun']) {
          yield* play.expect(Locator.text(month)).toExist();
        }
        expect(play.root.text()).not.toContain('Score');
        yield* play.fire(dataAttr('data-point', '0'), 'pointerenter');
        expect(play.root.text()).toContain('Score');
      }).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))),
    ),
  );
});

test('web charts-funnel renders conversion stages, drop-off rates, and dataset toggle', async () => {
  await Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const play = yield* HtmlPlay.make(Sample('charts-funnel'), {});
        for (const text of ['Visits', '12,000', 'Signups', '7,400', '140 deals', '-38% drop']) {
          yield* play.expect(Locator.text(text)).toExist();
        }
        expect(play.root.text()).toContain('12,000');
        yield* play.fire(HtmlLocator.role('button', { name: 'Shuffle' }), 'click');
        expect(play.root.text()).toContain('9,000');
        expect(play.root.text()).toContain('3,200');
      }).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))),
    ),
  );
});
