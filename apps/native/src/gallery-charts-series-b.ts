import * as Native from '@effect/ui-native/Native';
import * as AdvancedLineAnnotationDemos1 from '@repo/design-system/ui/advanced-line-annotation-demos-1';
import * as AdvancedLineAnnotationDemos2 from '@repo/design-system/ui/advanced-line-annotation-demos-2';
import * as AdvancedLineAnnotation from '@repo/design-system/ui/native/advanced-line-annotation';
import { button } from '@repo/design-system/ui/native/button';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';

const stackStyle = { gap: 16, width: '100%' } as const;
const rowStyle = { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8 } as const;

const DateRangeMsg = UiSchema.TaggedEnum({ Select: { days: Schema.Number } });
const DateRangesDemo = Native.component({
  name: 'GalleryLineDateRanges',
  reads: Theme.nativeThemeReads,
  model: Schema.Struct({ days: Schema.Number }),
  message: DateRangeMsg,
}).make({
  init: () => ({ days: 21 }),
  update: { Select: ($, { days }) => $.evolve({ days }) },
  view: (h, model) => {
    const t = h.reads.theme;
    const caption = { color: t.fgMuted, fontSize: 11 };
    return h.view.style(stackStyle).children(
      h.view.style(rowStyle).children(
        AdvancedLineAnnotationDemos1.dateRangePresets.map((preset) =>
          button(h, {
            size: 'sm',
            variant: model.days === preset.days ? 'primary' : 'outline',
            label: preset.label,
            onPress: DateRangeMsg.Select({ days: preset.days }),
          }),
        ),
      ),
      AdvancedLineAnnotation.advancedLineAnnotationChart(
        h,
        AdvancedLineAnnotationDemos1.dateRangesDemoChart(model.days),
      ),
      h.view
        .style({ gap: 4 })
        .children(
          ...AdvancedLineAnnotationDemos1.dateRangeCalendarSummary.map((line) =>
            h.text.key(line).style(caption).children(line),
          ),
          ...AdvancedLineAnnotationDemos1.dateRangeCenteredSummary.map((line) =>
            h.text.key(line).style(caption).children(line),
          ),
        ),
    );
  },
});

const PhaseMsg = UiSchema.TaggedEnum({ Toggled: {} });
const PhaseDemo = Native.component({
  name: 'GalleryLinePhase',
  reads: Theme.nativeThemeReads,
  model: Schema.Struct({
    status: Schema.Literals(['ready', 'loading']),
    phase: Schema.String,
    cycles: Schema.Number,
  }),
  message: PhaseMsg,
}).make({
  init: () => ({ status: 'ready' as const, phase: 'none', cycles: 0 }),
  update: {
    Toggled: ($) => {
      const next = $.model.status === 'ready' ? ('loading' as const) : ('ready' as const);
      return $.evolve({
        status: next,
        phase: next,
        cycles: next === 'loading' ? $.model.cycles + 1 : $.model.cycles,
      });
    },
  },
  view: (h, model) =>
    h.view.style(stackStyle).children(
      h.view.style(rowStyle).children(
        button(h, {
          size: 'sm',
          variant: 'outline',
          label: model.status === 'ready' ? 'Load' : 'Finish',
          onPress: PhaseMsg.Toggled(),
        }),
        h.text
          .style({ color: h.reads.theme.fgMuted, fontSize: 13 })
          .children(`phase ${model.phase}, pulse cycles ${model.cycles}`),
      ),
      AdvancedLineAnnotation.advancedLineAnnotationChart(
        h,
        AdvancedLineAnnotationDemos1.phaseDemoChart(model.status),
      ),
    ),
});

const PnlMsg = UiSchema.TaggedEnum({
  ToggleSide: { side: Schema.Literals(['profit', 'loss']) },
});
const ProfitLossDemo = Native.component({
  name: 'GalleryLineProfitLoss',
  reads: Theme.nativeThemeReads,
  model: Schema.Struct({ highlightSide: Schema.NullOr(Schema.Literals(['profit', 'loss'])) }),
  message: PnlMsg,
}).make({
  init: () => ({ highlightSide: null }),
  update: {
    ToggleSide: ($, { side }) =>
      $.evolve({ highlightSide: $.model.highlightSide === side ? null : side }),
  },
  view: (h, model) =>
    h.view.style(stackStyle).children(
      AdvancedLineAnnotation.advancedLineAnnotationChart(
        h,
        AdvancedLineAnnotationDemos1.profitLossDemoChart(model.highlightSide),
      ),
      h.view.style(rowStyle).children(
        button(h, {
          size: 'sm',
          variant: model.highlightSide === 'profit' ? 'primary' : 'outline',
          label: 'Profit',
          onPress: PnlMsg.ToggleSide({ side: 'profit' }),
        }),
        button(h, {
          size: 'sm',
          variant: model.highlightSide === 'loss' ? 'primary' : 'outline',
          label: 'Loss',
          onPress: PnlMsg.ToggleSide({ side: 'loss' }),
        }),
      ),
    ),
});

const TrendMsg = UiSchema.TaggedEnum({ ChangedData: {} });
const TrendLineDemo = Native.component({
  name: 'GalleryLineTrendLine',
  reads: Theme.nativeThemeReads,
  model: Schema.Struct({ dataset: Schema.Number }),
  message: TrendMsg,
}).make({
  init: () => ({ dataset: 0 }),
  update: { ChangedData: ($) => $.evolve({ dataset: ($.model.dataset + 1) % 2 }) },
  view: (h, model) =>
    h.view.style(stackStyle).children(
      AdvancedLineAnnotation.advancedLineAnnotationChart(
        h,
        AdvancedLineAnnotationDemos2.trendLineDemoChart(model.dataset),
      ),
      h.view.style(rowStyle).children(
        button(h, {
          size: 'sm',
          variant: 'outline',
          label: 'Change data',
          onPress: TrendMsg.ChangedData(),
        }),
      ),
    ),
});

export function galleryChartsSeriesB<M>(h: ThemedH<M>) {
  return {
    'charts-line-date-ranges': () => DateRangesDemo(h, { key: 'charts-line-date-ranges' }),
    'charts-line-deadline': () =>
      h.view
        .style(stackStyle)
        .children(
          AdvancedLineAnnotation.advancedLineAnnotationChart(
            h,
            AdvancedLineAnnotationDemos1.deadlineDemos[0],
          ),
          AdvancedLineAnnotation.advancedLineAnnotationChart(
            h,
            AdvancedLineAnnotationDemos1.deadlineDemos[1],
          ),
        ),
    'charts-line-loading': () =>
      h.view
        .style(stackStyle)
        .children(
          AdvancedLineAnnotation.advancedLineAnnotationLoading(
            h,
            AdvancedLineAnnotationDemos1.loadingDemos[0],
          ),
          AdvancedLineAnnotation.advancedLineAnnotationLoading(
            h,
            AdvancedLineAnnotationDemos1.loadingDemos[1],
          ),
        ),
    'charts-line-markers': () =>
      h.view
        .style(stackStyle)
        .children(
          AdvancedLineAnnotation.advancedLineAnnotationChart(
            h,
            AdvancedLineAnnotationDemos1.lineMarkersDemos[0],
          ),
          AdvancedLineAnnotation.advancedLineAnnotationChart(
            h,
            AdvancedLineAnnotationDemos1.lineMarkersDemos[1],
          ),
        ),
    'charts-line-phase': () => PhaseDemo(h, { key: 'charts-line-phase' }),
    'charts-line-profit-loss': () => ProfitLossDemo(h, { key: 'charts-line-profit-loss' }),
    'charts-line-projection': () =>
      h.view
        .style(stackStyle)
        .children(
          AdvancedLineAnnotation.advancedLineAnnotationChart(
            h,
            AdvancedLineAnnotationDemos1.projectionDemos[0],
          ),
          AdvancedLineAnnotation.advancedLineAnnotationChart(
            h,
            AdvancedLineAnnotationDemos1.projectionDemos[1],
          ),
        ),
    'charts-line-reference-area': () =>
      AdvancedLineAnnotation.advancedLineAnnotationChart(
        h,
        AdvancedLineAnnotationDemos2.referenceAreaDemo,
      ),
    'charts-line-tooltip-entrance': () =>
      h.view
        .style(stackStyle)
        .children(
          AdvancedLineAnnotation.advancedLineAnnotationChart(
            h,
            AdvancedLineAnnotationDemos2.tooltipEntranceDemos[0],
          ),
          AdvancedLineAnnotation.advancedLineAnnotationChart(
            h,
            AdvancedLineAnnotationDemos2.tooltipEntranceDemos[1],
          ),
        ),
    'charts-line-trend-line': () => TrendLineDemo(h, { key: 'charts-line-trend-line' }),
    'charts-line-weekends': () =>
      h.view
        .style(stackStyle)
        .children(
          AdvancedLineAnnotation.advancedLineAnnotationChart(
            h,
            AdvancedLineAnnotationDemos2.weekendsDemos[0],
          ),
          AdvancedLineAnnotation.advancedLineAnnotationChart(
            h,
            AdvancedLineAnnotationDemos2.weekendsDemos[1],
          ),
        ),
    'charts-markers': () =>
      AdvancedLineAnnotation.advancedLineAnnotationChart(
        h,
        AdvancedLineAnnotationDemos2.milestoneMarkersDemo,
      ),
    'charts-patterns': () =>
      h.view.style(stackStyle).children(
        AdvancedLineAnnotation.advancedLinePatternSwatches(h, {
          items: AdvancedLineAnnotationDemos2.patternSwatchItems,
        }),
        AdvancedLineAnnotation.advancedLineAnnotationChart(
          h,
          AdvancedLineAnnotationDemos2.patternAreaDemo,
        ),
      ),
    'charts-segment': () =>
      AdvancedLineAnnotation.advancedLineAnnotationChart(
        h,
        AdvancedLineAnnotationDemos2.segmentDemo,
      ),
  };
}
