import * as GalleryTraceCharts from '@repo/application/ui/gallery-trace-charts';
import { areaChart } from '@repo/design-system/ui/web/area-chart';
import { lineChart } from '@repo/design-system/ui/web/line-chart';
import { Html } from 'effect/ui/html';

const LinePicker = Html.component(GalleryTraceCharts.traceDemoSpec).make({
  init: GalleryTraceCharts.traceDemoInit,
  update: {
    Picked: ($, { key }) => $.evolve({ series: key, hovered: null }),
    Ranged: ($, { value }) => $.evolve({ range: value, hovered: null }),
    Hovered: ($, { index }) => $.evolve({ hovered: index }),
  },
  view: (h, model) => lineChart(h, GalleryTraceCharts.pickedLineExample(model)),
});
const AreaRange = Html.component(GalleryTraceCharts.traceDemoSpec).make({
  init: GalleryTraceCharts.traceDemoInit,
  update: {
    Picked: ($, { key }) => $.evolve({ series: key, hovered: null }),
    Ranged: ($, { value }) => $.evolve({ range: value, hovered: null }),
    Hovered: ($, { index }) => $.evolve({ hovered: index }),
  },
  view: (h, model) => areaChart(h, GalleryTraceCharts.rangedAreaExample(model)),
});

export function galleryTraceCharts<M>(h: Html.H<M>) {
  return {
    ...GalleryTraceCharts.tracePages(
      (key, example) => lineChart(h, { key, ...example }),
      (key, example) => areaChart(h, { key, ...example }),
    ),
    'chart-line-interactive': () => LinePicker(h, { key: 'chart-line-interactive' }),
    'chart-area-interactive': () => AreaRange(h, { key: 'chart-area-interactive' }),
  };
}
