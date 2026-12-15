import * as Native from '@effect/ui-native/Native';
import * as GalleryBarCharts from '@repo/application/ui/gallery-bar-charts';
import { barChart } from '@repo/design-system/ui/native/bar-chart';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

const BarPicker = Native.component({
  ...GalleryBarCharts.barPickerSpec,
  reads: Theme.nativeThemeReads,
}).make({
  init: () => ({ series: 'desktop', hovered: null }),
  update: {
    Picked: ($, { key }) => $.evolve({ series: key }),
    Hovered: ($, { index }) => $.evolve({ hovered: index }),
  },
  view: (h, model) => barChart(h, GalleryBarCharts.pickedBarExample(model)),
});

const BarStates = Native.component({
  ...GalleryBarCharts.barStatesSpec,
  reads: Theme.nativeThemeReads,
}).make({
  init: () => ({ retried: false, widened: false }),
  update: {
    Retried: ($) => $.evolve({ retried: true }),
    Widened: ($) => $.evolve({ widened: true }),
  },
  view: (h, model) =>
    h.view
      .style({ width: '100%', gap: 24 })
      .children(GalleryBarCharts.barStateExamples(model).map((example) => barChart(h, example))),
});

export function galleryBarCharts<M>(h: ThemedH<M>) {
  return {
    ...GalleryBarCharts.barPages((key, example) => barChart(h, { key, ...example })),
    'chart-bar-interactive': () => BarPicker(h, { key: 'chart-bar-interactive' }),
    'chart-bar-states': () => BarStates(h, { key: 'chart-bar-states' }),
  };
}
