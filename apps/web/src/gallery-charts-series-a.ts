import * as AdvancedLineOverlayDemos from '@repo/design-system/ui/advanced-line-overlay-demos';
import type { DataChangeKey } from '@repo/design-system/ui/advanced-line-overlay-demos';
import { advancedLineOverlay as styles } from '@repo/design-system/ui/styles/advanced-line-overlay';
import * as AdvancedLineOverlay from '@repo/design-system/ui/web/advanced-line-overlay';
import { button } from '@repo/design-system/ui/web/button';
import * as stylex from '@stylexjs/stylex';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';

const DataChangeMessage = UiSchema.TaggedEnum({
  Selected: { key: Schema.Literals(['base', 'shuffle', 'rescale', 'longer']) },
});

const initialKey: DataChangeKey = 'base';

const DataChangeDemo = Html.component({
  name: 'GalleryDataChangeOverlay',
  props: Schema.Struct({
    kind: Schema.Literals(['area', 'line']),
    title: Schema.String,
    dashFromIndex: Schema.optional(Schema.Number),
  }),
  model: Schema.Struct({ key: Schema.Literals(['base', 'shuffle', 'rescale', 'longer']) }),
  message: DataChangeMessage,
}).make({
  init: () => ({ key: initialKey }),
  update: { Selected: ($, { key }) => $.evolve({ key }) },
  view: (h, model) =>
    h.div.class(stylex.props(styles.stack).className).children(
      h.div.class(stylex.props(styles.toolbar).className).children(
        AdvancedLineOverlayDemos.dataChangeButtons.map(([id, label]) =>
          button(h, {
            size: 'sm',
            variant: model.key === id ? 'primary' : 'secondary',
            label,
            onPress: DataChangeMessage.Selected({ key: id }),
          }).key(id),
        ),
      ),
      AdvancedLineOverlay.advancedLineOverlayChart(h, {
        kind: h.props.kind,
        title: h.props.title,
        data: AdvancedLineOverlayDemos.dataChangeDatasets[model.key],
        series: [
          {
            key: 'value',
            color: AdvancedLineOverlayDemos.overlayPalette.primary,
            ...(h.props.dashFromIndex === undefined
              ? {}
              : { dashFromIndex: h.props.dashFromIndex }),
          },
        ],
      }),
    ),
});

const CycleMessage = UiSchema.TaggedEnum({ Next: {} });

const BackdropDemo = Html.component({
  name: 'GalleryLineBackdropDemo',
  model: Schema.Struct({ dataset: Schema.Number }),
  message: CycleMessage,
}).make({
  init: () => ({ dataset: 0 }),
  update: {
    Next: ($) =>
      $.evolve({
        dataset: ($.model.dataset + 1) % AdvancedLineOverlayDemos.lineBackdropDatasets.length,
      }),
  },
  view: (h, model) => {
    const data =
      AdvancedLineOverlayDemos.lineBackdropDatasets[model.dataset] ??
      AdvancedLineOverlayDemos.lineBackdropDatasets[0];
    return h.div.class(stylex.props(styles.stack).className).children(
      AdvancedLineOverlay.advancedLineOverlayChart(h, {
        kind: 'line',
        title: 'Line chart with radial backdrop above',
        data,
        series: [{ key: 'value', color: AdvancedLineOverlayDemos.overlayPalette.primary }],
        backdrop: {
          dataKey: 'value',
          side: 'above',
          style: 'radial',
          color: AdvancedLineOverlayDemos.overlayPalette.primary,
          opacity: 0.32,
        },
      }),
      h.div.class(stylex.props(styles.toolbar).className).children(
        button(h, {
          size: 'sm',
          variant: 'secondary',
          label: 'Change data',
          onPress: CycleMessage.Next(),
        }),
      ),
      AdvancedLineOverlay.advancedLineOverlayChart(h, {
        kind: 'line',
        title: 'Line chart with tinted backdrop below',
        data,
        series: [{ key: 'value', color: AdvancedLineOverlayDemos.overlayPalette.primary }],
        backdrop: {
          dataKey: 'value',
          side: 'below',
          style: 'tint',
          color: AdvancedLineOverlayDemos.overlayPalette.secondary,
          opacity: 0.25,
        },
      }),
    );
  },
});

const BandDemo = Html.component({
  name: 'GalleryLineBandDemo',
  model: Schema.Struct({ dataset: Schema.Number }),
  message: CycleMessage,
}).make({
  init: () => ({ dataset: 0 }),
  update: {
    Next: ($) =>
      $.evolve({
        dataset: ($.model.dataset + 1) % AdvancedLineOverlayDemos.lineBandDatasets.length,
      }),
  },
  view: (h, model) =>
    h.div.class(stylex.props(styles.stack).className).children(
      AdvancedLineOverlay.advancedLineOverlayChart(h, {
        kind: 'line',
        title: 'Line chart with confidence band',
        data:
          AdvancedLineOverlayDemos.lineBandDatasets[model.dataset] ??
          AdvancedLineOverlayDemos.lineBandDatasets[0],
        series: [{ key: 'value', color: AdvancedLineOverlayDemos.overlayPalette.primary }],
        band: {
          upperKey: 'upper',
          lowerKey: 'lower',
          label: 'Range',
          color: AdvancedLineOverlayDemos.overlayPalette.primary,
          fillType: 'gradient',
          fillOpacity: 0.3,
          fadeEdges: 'right',
          upperDash: [4, 3],
        },
      }),
      h.div.class(stylex.props(styles.toolbar).className).children(
        button(h, {
          size: 'sm',
          variant: 'secondary',
          label: 'Change data',
          onPress: CycleMessage.Next(),
        }),
      ),
    ),
});

const BollingerDemo = Html.component({
  name: 'GalleryLineBollingerDemo',
  model: Schema.Struct({ dataset: Schema.Number }),
  message: CycleMessage,
}).make({
  init: () => ({ dataset: 0 }),
  update: {
    Next: ($) =>
      $.evolve({
        dataset: ($.model.dataset + 1) % AdvancedLineOverlayDemos.lineBollingerDatasets.length,
      }),
  },
  view: (h, model) =>
    h.div.class(stylex.props(styles.stack).className).children(
      AdvancedLineOverlay.advancedLineOverlayChart(h, {
        kind: 'line',
        title: 'Price with Bollinger bands',
        data:
          AdvancedLineOverlayDemos.lineBollingerDatasets[model.dataset] ??
          AdvancedLineOverlayDemos.lineBollingerDatasets[0],
        series: [
          {
            key: 'priceSma',
            label: 'SMA',
            color: AdvancedLineOverlayDemos.overlayPalette.secondary,
            strokeWidth: 1.5,
          },
          { key: 'price', label: 'Price', color: AdvancedLineOverlayDemos.overlayPalette.primary },
        ],
        band: {
          upperKey: 'priceUpper',
          lowerKey: 'priceLower',
          label: 'Bollinger',
          color: AdvancedLineOverlayDemos.overlayPalette.primary,
          fillOpacity: 0.18,
        },
      }),
      h.div.class(stylex.props(styles.toolbar).className).children(
        button(h, {
          size: 'sm',
          variant: 'secondary',
          label: 'Change data',
          onPress: CycleMessage.Next(),
        }),
      ),
    ),
});

export function galleryChartsSeriesA<M>(h: Html.H<M>) {
  return {
    'charts-area-data-change': () =>
      DataChangeDemo(h, {
        key: 'charts-area-data-change',
        props: { kind: 'area', title: 'Area chart data change' },
      }),
    'charts-area-loading': () =>
      h.div.class(stylex.props(styles.stack).className).children(
        AdvancedLineOverlay.advancedLineOverlayLoading(h, {
          key: 'charts-area-loading-pulse',
          loadingStyle: 'pulse',
          label: 'Loading',
        }),
        AdvancedLineOverlay.advancedLineOverlayLoading(h, {
          key: 'charts-area-loading-sweep',
          loadingStyle: 'sweep',
          label: 'Fetching',
        }),
      ),
    'charts-area-value-labels': () =>
      h.div.class(stylex.props(styles.stack).className).children(
        AdvancedLineOverlay.advancedLineOverlayChart(h, {
          kind: 'area',
          title: 'Visitors and signups with value labels',
          aspectRatio: '3 / 1',
          data: AdvancedLineOverlayDemos.areaValueLabelsData,
          series: [
            {
              key: 'visitors',
              color: AdvancedLineOverlayDemos.overlayPalette.primary,
              showValue: true,
            },
            {
              key: 'signups',
              color: AdvancedLineOverlayDemos.overlayPalette.secondary,
              showValue: true,
              valueLabelMaxCount: 4,
            },
          ],
        }),
        AdvancedLineOverlay.advancedLineOverlayChart(h, {
          kind: 'area',
          title: 'Visitors with faded compact value labels',
          aspectRatio: '3 / 1',
          showYAxis: false,
          data: AdvancedLineOverlayDemos.areaValueLabelsData,
          series: [
            {
              key: 'visitors',
              color: AdvancedLineOverlayDemos.overlayPalette.primary,
              fadeEdges: true,
              showValue: true,
              fadeValueLabels: true,
              valueLabelMinCount: 6,
              valueLabelFormat: 'compact',
            },
          ],
        }),
      ),
    'charts-brush': () =>
      h.div.class(stylex.props(styles.stack).className).children(
        AdvancedLineOverlay.advancedLineOverlayBrush(h, {
          title: 'Brushed time series',
          data: AdvancedLineOverlayDemos.brushDemoData,
          series: [{ key: 'value', color: AdvancedLineOverlayDemos.overlayPalette.primary }],
          initialStart: AdvancedLineOverlayDemos.brushInitialRange.startIndex,
          initialEnd: AdvancedLineOverlayDemos.brushInitialRange.endIndex,
        }),
        AdvancedLineOverlay.advancedLineOverlayChart(h, {
          kind: 'area',
          title: 'Diagonal pattern brush strip',
          aspectRatio: '5 / 1',
          showGrid: false,
          showXAxis: false,
          showYAxis: false,
          interactive: false,
          data: AdvancedLineOverlayDemos.brushDemoData,
          series: [{ key: 'value', color: AdvancedLineOverlayDemos.overlayPalette.primary }],
          brush: {
            startIndex: AdvancedLineOverlayDemos.brushInitialRange.startIndex,
            endIndex: AdvancedLineOverlayDemos.brushInitialRange.endIndex,
            pattern: 'diagonal',
            color: AdvancedLineOverlayDemos.overlayPalette.primary,
            opacity: 0.35,
          },
        }),
      ),
    'charts-line-backdrop': () => BackdropDemo(h, { key: 'charts-line-backdrop' }),
    'charts-line-background': () =>
      h.div.class(stylex.props(styles.stack).className).children(
        AdvancedLineOverlay.advancedLineOverlayChart(h, {
          kind: 'line',
          title: 'Revenue with grid background',
          aspectRatio: '3 / 1',
          showGrid: false,
          showYAxis: false,
          data: AdvancedLineOverlayDemos.lineBackgroundData,
          series: [{ key: 'revenue', color: AdvancedLineOverlayDemos.overlayPalette.primary }],
          background: { pattern: 'grid', fadeVertical: true, opacity: 0.5, scale: 1 },
        }),
        AdvancedLineOverlay.advancedLineOverlayChart(h, {
          kind: 'line',
          title: 'Revenue with dotted background',
          aspectRatio: '3 / 1',
          showGrid: false,
          showYAxis: false,
          data: AdvancedLineOverlayDemos.lineBackgroundData,
          series: [{ key: 'revenue', color: AdvancedLineOverlayDemos.overlayPalette.secondary }],
          background: { pattern: 'dots', fadeVertical: false, opacity: 0.8, scale: 1.5 },
        }),
      ),
    'charts-line-band': () => BandDemo(h, { key: 'charts-line-band' }),
    'charts-line-bollinger': () => BollingerDemo(h, { key: 'charts-line-bollinger' }),
    'charts-line-dash-data-change': () =>
      DataChangeDemo(h, {
        key: 'charts-line-dash-data-change',
        props: { kind: 'line', title: 'Dashed tail line data change', dashFromIndex: 16 },
      }),
    'charts-line-dash-tail': () =>
      h.div.class(stylex.props(styles.stack).className).children(
        AdvancedLineOverlay.advancedLineOverlayChart(h, {
          kind: 'line',
          title: 'Revenue and cost with dashed tails',
          aspectRatio: '3 / 1',
          data: AdvancedLineOverlayDemos.lineDashTailData,
          series: [
            {
              key: 'revenue',
              color: AdvancedLineOverlayDemos.overlayPalette.primary,
              dashFromIndex: 18,
            },
            {
              key: 'cost',
              color: AdvancedLineOverlayDemos.overlayPalette.secondary,
              dashFromIndex: 14,
              dashArray: [2, 6],
              strokeGradient: [
                AdvancedLineOverlayDemos.overlayPalette.secondary,
                AdvancedLineOverlayDemos.overlayPalette.tertiary,
              ],
            },
          ],
        }),
        AdvancedLineOverlay.advancedLineOverlayChart(h, {
          kind: 'area',
          title: 'Revenue area with dashed tail',
          aspectRatio: '3 / 1',
          showYAxis: false,
          data: AdvancedLineOverlayDemos.lineDashTailData,
          series: [
            {
              key: 'revenue',
              color: AdvancedLineOverlayDemos.overlayPalette.primary,
              dashFromIndex: 16,
            },
          ],
        }),
      ),
    'charts-line-data-change': () =>
      DataChangeDemo(h, {
        key: 'charts-line-data-change',
        props: { kind: 'line', title: 'Line chart data change' },
      }),
  };
}
