import * as BlockActivityTerrainData from '@repo/design-system/ui/block-activity-terrain-data';
import { activityTerrainLabels } from '@repo/design-system/ui/block-activity-terrain-options';
import * as BlockActivityTerrainState from '@repo/design-system/ui/block-activity-terrain-state';
import type { Model, Props } from '@repo/design-system/ui/block-activity-terrain-state';
import * as BlockAnalytics from '@repo/design-system/ui/block-analytics';
import * as BlockTerrainScene from '@repo/design-system/ui/block-terrain-scene';
import type { ScenePaint } from '@repo/design-system/ui/block-terrain-scene';

/** A Monday, so day `d` of the week is this date plus `d`. */
const MONDAY = new Date(2024, 0, 1);
const dayAt = (d: number) => new Date(MONDAY.getFullYear(), 0, 1 + d);

/** What a view draws from the props and model, besides the scene. */
export function blockActivityTerrainView(props: Props, model: Model) {
  const labels = BlockAnalytics.withLabels(activityTerrainLabels, props.labels);
  const long = new Intl.DateTimeFormat(props.locale, { weekday: 'long' });
  const short = new Intl.DateTimeFormat(props.locale, { weekday: 'short' });
  const clock = new Intl.DateTimeFormat(props.locale, { hour: '2-digit', minute: '2-digit' });
  const axis = new Intl.DateTimeFormat(props.locale, { hour: 'numeric' });
  const days = globalThis.Array.from({ length: 7 }, (_, d) => long.format(dayAt(d)));
  const dayShort = globalThis.Array.from({ length: 7 }, (_, d) => short.format(dayAt(d)));
  const hourName = (hour: number) => clock.format(new Date(2024, 0, 1, hour));
  const axisHour = (hour: number) => axis.format(new Date(2024, 0, 1, hour));
  const int = BlockAnalytics.count(props.locale);
  const figure = BlockActivityTerrainState.figureIn(props, model.figure) ?? {
    id: '',
    label: '',
    noun: '',
    counts: [],
    change: 0,
  };
  const stats = BlockActivityTerrainData.figureStats(figure.counts);
  const sel = BlockTerrainScene.parseCell(model.cell);
  const at = sel === null ? 0 : (figure.counts[sel.day]?.[sel.hour] ?? 0);
  const status =
    sel === null
      ? BlockAnalytics.fill(labels.wholeWeek, { noun: figure.noun })
      : BlockAnalytics.fill(labels.cell, {
          day: days[sel.day] ?? '',
          hour: hourName(sel.hour),
          count: int(at),
          noun: figure.noun,
        });
  const total = int(stats.total);
  return {
    labels,
    figure,
    stats,
    sel,
    status,
    day: days[stats.busiestDay] ?? '',
    dayTotal: int(stats.dayTotals[stats.busiestDay] ?? 0),
    total,
    peak: BlockAnalytics.fill(labels.peakRange, {
      from: hourName(stats.peakHour),
      to: hourName((stats.peakHour + 1) % 24),
    }),
    delta: BlockAnalytics.percent(props.locale, 1)(Math.abs(figure.change)),
    up: figure.change >= 0,
    gridLabel: BlockAnalytics.fill(labels.grid, { figure: figure.label }),
    caption: BlockAnalytics.fill(labels.caption, { figure: figure.label, total }),
    thisWeek: BlockAnalytics.fill(labels.thisWeek, { figure: figure.label }),
    figureOptions: props.figures.map((f) => ({ value: f.id, label: f.label })),
    modeOptions: [
      { value: 'terrain', label: labels.terrain },
      { value: 'heatmap', label: labels.heatmap },
    ],
    isEmpty: props.figures.length === 0,
    dayShort,
    axisHours: globalThis.Array.from({ length: 24 }, (_, hour) => axisHour(hour)),
    /** The plain-text table behind the canvas. */
    rows: days.map((name, index) => ({
      name,
      total: int(stats.dayTotals[index] ?? 0),
      busiest: `${hourName(stats.busiest[index]?.hour ?? 0)}, ${int(stats.busiest[index]?.value ?? 0)}`,
    })),
    scene: (width: number, height: number, paint?: ScenePaint) =>
      BlockActivityTerrainState.blockActivityTerrainScene(props, model, width, height, paint),
  };
}
