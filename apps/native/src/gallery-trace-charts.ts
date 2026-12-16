import * as Native from '@effect/ui-native/Native';
import * as GalleryTraceCharts from '@repo/application/ui/gallery-trace-charts';
import { areaChart } from '@repo/design-system/ui/native/area-chart';
import { lineChart } from '@repo/design-system/ui/native/line-chart';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

const LinePicker = Native.component({
  ...GalleryTraceCharts.traceDemoSpec,
  reads: Theme.nativeThemeReads,
}).make({
  init: GalleryTraceCharts.traceDemoInit,
  update: {
    Picked: ($, { key }) => $.evolve({ series: key, hovered: null }),
    Ranged: ($, { value }) => $.evolve({ range: value, hovered: null }),
    Hovered: ($, { index }) => $.evolve({ hovered: index }),
  },
  view: (h, model) => lineChart(h, GalleryTraceCharts.pickedLineExample(model)),
});
const AreaRange = Native.component({
  ...GalleryTraceCharts.traceDemoSpec,
  reads: Theme.nativeThemeReads,
}).make({
  init: GalleryTraceCharts.traceDemoInit,
  update: {
    Picked: ($, { key }) => $.evolve({ series: key, hovered: null }),
    Ranged: ($, { value }) => $.evolve({ range: value, hovered: null }),
    Hovered: ($, { index }) => $.evolve({ hovered: index }),
  },
  view: (h, model) => areaChart(h, GalleryTraceCharts.rangedAreaExample(model)),
});

export function galleryTraceCharts<M>(h: ThemedH<M>) {
  return {
    ...GalleryTraceCharts.tracePages(
      (key, example) => lineChart(h, { key, ...example }),
      (key, example) => areaChart(h, { key, ...example }),
    ),
    'chart-line-interactive': () => LinePicker(h, { key: 'chart-line-interactive' }),
    'chart-area-interactive': () => AreaRange(h, { key: 'chart-area-interactive' }),
  };
}
