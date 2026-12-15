import * as Native from '@effect/ui-native/Native';
import * as AdvancedLineOverlayDemos from '@repo/design-system/ui/advanced-line-overlay-demos';
import type { DataChangeKey } from '@repo/design-system/ui/advanced-line-overlay-demos';
import * as AdvancedLineOverlay from '@repo/design-system/ui/native/advanced-line-overlay';
import { button } from '@repo/design-system/ui/native/button';
import { advancedLineOverlay } from '@repo/design-system/ui/native/styles/advanced-line-overlay';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';

const DataChangeMessage = UiSchema.TaggedEnum({
  Selected: { key: Schema.Literals(['base', 'shuffle', 'rescale', 'longer']) },
});

const initialKey: DataChangeKey = 'base';

const DataChangeDemo = Native.component({
  name: 'GalleryDataChangeOverlay',
  reads: Theme.nativeThemeReads,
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
  view: (h, model) => {
    const s = advancedLineOverlay(h.reads.theme);
    return h.view.style(s.stack.view).children(
      h.view.style(s.toolbar.view).children(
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
    );
  },
});

const CycleMessage = UiSchema.TaggedEnum({ Next: {} });

const BackdropDemo = Native.component({
  name: 'GalleryLineBackdropDemo',
  reads: Theme.nativeThemeReads,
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
    const s = advancedLineOverlay(h.reads.theme);
    const data =
      AdvancedLineOverlayDemos.lineBackdropDatasets[model.dataset] ??
      AdvancedLineOverlayDemos.lineBackdropDatasets[0];
    return h.view.style(s.stack.view).children(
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
      h.view.style(s.toolbar.view).children(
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

const BandDemo = Native.component({
  name: 'GalleryLineBandDemo',
  reads: Theme.nativeThemeReads,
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
  view: (h, model) => {
    const s = advancedLineOverlay(h.reads.theme);
    return h.view.style(s.stack.view).children(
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
      h.view.style(s.toolbar.view).children(
        button(h, {
          size: 'sm',
          variant: 'secondary',
          label: 'Change data',
          onPress: CycleMessage.Next(),
        }),
      ),
    );
  },
});

const BollingerDemo = Native.component({
  name: 'GalleryLineBollingerDemo',
  reads: Theme.nativeThemeReads,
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
  view: (h, model) => {
    const s = advancedLineOverlay(h.reads.theme);
    return h.view.style(s.stack.view).children(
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
      h.view.style(s.toolbar.view).children(
        button(h, {
          size: 'sm',
          variant: 'secondary',
          label: 'Change data',
          onPress: CycleMessage.Next(),
        }),
      ),
    );
  },
});

export function galleryChartsSeriesA<M>(h: ThemedH<M>) {
  const s = advancedLineOverlay(h.reads.theme);
  return {
    'charts-area-data-change': () =>
      DataChangeDemo(h, {
        key: 'charts-area-data-change',
        props: { kind: 'area', title: 'Area chart data change' },
      }),
    'charts-area-loading': () =>
      h.view.style(s.stack.view).children(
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
      h.view.style(s.stack.view).children(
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
      h.view.style(s.stack.view).children(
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
      h.view.style(s.stack.view).children(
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
      h.view.style(s.stack.view).children(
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
