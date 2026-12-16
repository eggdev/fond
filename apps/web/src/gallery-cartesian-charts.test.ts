import { expect, test } from 'bun:test';

import * as GalleryBarCharts from '@repo/application/ui/gallery-bar-charts';
import { barChart } from '@repo/design-system/ui/web/bar-chart';
import { Effect, Schema } from 'effect';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { Locator, TestHost } from 'effect/ui/testing';

import { galleryBarCharts } from '@/src/gallery-bar-charts';
import { galleryTraceCharts } from '@/src/gallery-trace-charts';

const Charts = Html.component({
  name: 'CartesianChartsTest',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) =>
    h.div.children(
      h.section.children(galleryTraceCharts(h)['chart-area-stacked-expand']()),
      h.section.children(
        barChart(h, {
          key: 'tooltip',
          ...GalleryBarCharts.tooltipExamples['chart-tooltip-label-custom'],
        }),
      ),
    ),
});
const plot = (title: string) => HtmlLocator.role('application', { name: title });

test('an expanded area card reads its copy in order, prints shares and walks by keyboard', async () => {
  await Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const play = yield* HtmlPlay.make(Charts, {});
        const text = play.root.text();
        const description = text.indexOf('January - June 2024');
        expect(description).toBeGreaterThan(text.indexOf('Area Chart - Stacked Expanded'));
        expect(description).toBeLessThan(text.indexOf('Trending up by 5.2% this month'));
        expect(text).toContain('100%');
        const chart = plot('Area Chart - Stacked Expanded');
        yield* play.fire(chart, 'focus');
        yield* play.keydown(chart, 'ArrowRight');
        const tooltip = Locator.textOf(play.root.get(HtmlLocator.role('tooltip')));
        expect(tooltip).toBe('FebruaryOther100Mobile200Desktop305');
      }),
    ).pipe(Effect.provide(TestHost.layer())),
  );
});

const Picked = Html.component({
  name: 'LinePickerTest',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) =>
    h.div.children(
      galleryTraceCharts(h)['chart-line-interactive'](),
      galleryTraceCharts(h)['chart-area-interactive'](),
    ),
});

test('the caller picks the line series and the area period', async () => {
  await Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const play = yield* HtmlPlay.make(Picked, {});
        yield* play.click(HtmlLocator.role('button', { name: 'Mobile 18,051' }));
        const line = plot('Line Chart - Interactive');
        yield* play.fire(line, 'focus');
        expect(Locator.textOf(play.root.get(HtmlLocator.role('tooltip')))).toBe('Apr 1Mobile166');
        yield* play.fire(line, 'blur');
        const week = HtmlLocator.role('button', { name: 'Last 7 days' });
        yield* play.click(week);
        expect(play.root.get(week).attrs?.['aria-pressed']).toBe('true');
        const table = Locator.textOf(
          play.root.all(HtmlLocator.role('table'))[1] ?? play.root.container,
        );
        expect(table).toContain('CategoryMobileDesktopJun 24');
        expect(table).not.toContain('Jun 23');
      }),
    ).pipe(Effect.provide(TestHost.layer())),
  );
});

test('a stacked bar chart shows its fixed tooltip heading and walks the days by keyboard', async () => {
  await Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const play = yield* HtmlPlay.make(Charts, {});
        const chart = plot('Tooltip - Custom label');
        expect(play.root.text().match(/Trending up/gu)).toHaveLength(1);
        yield* play.fire(chart, 'focus');
        const tooltip = () => Locator.textOf(play.root.get(HtmlLocator.role('tooltip')));
        expect(tooltip()).toBe('ActivitiesRunning450Swimming300');
        yield* play.keydown(chart, 'ArrowRight');
        expect(tooltip()).toBe('ActivitiesRunning380Swimming420');
        // A screen reader reads the rows as a table.
        const table = Locator.textOf(
          play.root.all(HtmlLocator.role('table'))[1] ?? play.root.container,
        );
        expect(table).toContain('CategoryRunningSwimming2024-07-15450300');
      }),
    ).pipe(Effect.provide(TestHost.layer())),
  );
});

const States = Html.component({
  name: 'BarStatesTest',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBarCharts(h)['chart-bar-states'](),
});

test('loading, error and empty each say what they are and draw no plot', async () => {
  await Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const play = yield* HtmlPlay.make(States, {});
        expect(play.root.all(HtmlLocator.role('application'))).toHaveLength(0);
        expect(play.root.get(HtmlLocator.role('status', { name: 'Loading chart' }))).toBeDefined();
        expect(Locator.textOf(play.root.get(HtmlLocator.role('alert')))).toBe(
          'The visitor counts did not load. Try again.',
        );
        expect(play.root.text()).toContain('No visitors in these months');
        // The caller answers Retry with the data, and the plot replaces the error.
        yield* play.click(HtmlLocator.role('button', { name: 'Retry' }));
        expect(play.root.all(HtmlLocator.role('alert'))).toHaveLength(0);
        expect(play.root.all(HtmlLocator.role('application'))).toHaveLength(1);
        // The empty chart's one next step widens the range, and the plot replaces it.
        yield* play.click(HtmlLocator.role('button', { name: 'Show all months' }));
        expect(play.root.text()).not.toContain('No visitors in these months');
        expect(play.root.all(HtmlLocator.role('application'))).toHaveLength(2);
      }),
    ).pipe(Effect.provide(TestHost.layer())),
  );
});

const Picker = Html.component({
  name: 'BarPickerTest',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBarCharts(h)['chart-bar-interactive'](),
});

test('the caller picks the series and owns the hovered day', async () => {
  await Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const play = yield* HtmlPlay.make(Picker, {});
        const mobile = HtmlLocator.role('button', { name: 'Mobile 18,051' });
        expect(play.root.get(mobile).attrs?.['aria-pressed']).toBe('false');
        yield* play.click(mobile);
        expect(play.root.get(mobile).attrs?.['aria-pressed']).toBe('true');
        const chart = plot('Bar Chart - Interactive');
        // The hover goes out as an event and comes back as `hoveredIndex`.
        yield* play.fire(chart, 'focus');
        yield* play.keydown(chart, 'ArrowRight');
        const tooltip = Locator.textOf(play.root.get(HtmlLocator.role('tooltip')));
        expect(tooltip).toBe('Apr 2Mobile169');
      }),
    ).pipe(Effect.provide(TestHost.layer())),
  );
});
