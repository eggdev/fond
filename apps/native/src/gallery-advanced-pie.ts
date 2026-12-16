import * as Native from '@effect/ui-native/Native';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import { advancedPieCenter } from '@repo/design-system/ui/native/advanced-pie-center';
import { advancedPieChart } from '@repo/design-system/ui/native/advanced-pie-chart';
import { advancedPieLegend } from '@repo/design-system/ui/native/advanced-pie-legend';
import { button } from '@repo/design-system/ui/native/button';
import * as NativeCard from '@repo/design-system/ui/native/card';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import * as PieGeometry from '@repo/design-system/ui/pie-geometry';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';

const rent = [
  { label: 'Rent', value: 620 },
  { label: 'Fees', value: 240 },
  { label: 'Parking', value: 140 },
  { label: 'Other', value: 80 },
];
const rentShuffle = [
  { label: 'Rent', value: 380 },
  { label: 'Fees', value: 410 },
  { label: 'Parking', value: 90 },
  { label: 'Other', value: 200 },
];
const datasets = {
  'charts-pie': { base: PieGeometry.advancedPieData, shuffle: PieGeometry.advancedPieShuffleData },
  'charts-pie-center': {
    base: PieGeometry.withPieColors(rent),
    shuffle: PieGeometry.withPieColors(rentShuffle),
  },
};
const thousands = new Intl.NumberFormat('en-US');
const Message = UiSchema.TaggedEnum({
  Selected: { key: Schema.Literals(['base', 'shuffle']) },
  Hovered: { index: Schema.NullOr(Schema.Number) },
});
const Demo = Native.component({
  name: 'GalleryAdvancedPie',
  reads: Theme.nativeThemeReads,
  props: Schema.Struct({
    name: Schema.Literals(['charts-pie', 'charts-pie-center']),
  }),
  model: Schema.Struct({
    key: Schema.Literals(['base', 'shuffle']),
    hovered: Schema.NullOr(Schema.Number),
  }),
  message: Message,
}).make({
  init: () => ({ key: 'base' as const, hovered: null }),
  update: {
    Selected: ($, { key }) => $.evolve({ key }),
    Hovered: ($, { index }) => $.evolve({ hovered: index }),
  },
  view: (h, model) => {
    const centered = h.props.name === 'charts-pie-center';
    const data = datasets[h.props.name][model.key];
    const total = data.reduce((sum, item) => sum + item.value, 0);
    const focused = model.hovered !== null && model.hovered >= 0 ? model.hovered : null;
    const active = focused === null ? undefined : data[focused];
    const donut = {
      data,
      startAngle: -Math.PI / 2,
      innerRadius: 70,
      padAngle: 0.02,
      cornerRadius: 4,
      hoveredIndex: focused,
      onHoverChange: (index: number | null) => Message.Hovered({ index }),
    };
    const statCard = (label: 'Revenue' | 'Collected') =>
      NativeCard.card(h, { flat: true })
        .key(label)
        .children(
          h.view
            .style({ width: 198, height: 198, alignItems: 'center', justifyContent: 'center' })
            .children(
              advancedPieCenter(h, {
                innerRadius: 70,
                label,
                value:
                  label === 'Revenue'
                    ? `$${thousands.format(total)}`
                    : `${thousands.format(total)} USD`,
              }),
            ),
        );
    return h.view.style({ gap: 24 }).children(
      h.view.style({ flexDirection: 'row', gap: 8 }).children(
        ...(['base', 'shuffle'] as const).map((key) =>
          button(h, {
            label: key === 'base' ? 'Base' : 'Shuffle',
            variant: 'outline',
            size: 'sm',
            onPress: Message.Selected({ key }),
          }).key(key),
        ),
      ),
      h.view
        .style({
          flexDirection: 'row',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: NativeTokens.nativeMetrics.spacing * 6,
        })
        .children(
          centered
            ? [
                advancedPieChart(h, {
                  ...donut,
                  size: 240,
                  ariaLabel: 'Revenue by category',
                  center: {
                    variant: 'stacked',
                    label: active?.label ?? 'Total',
                    value: `$${active?.value ?? total}`,
                    strong: active !== undefined,
                  },
                }),
                statCard('Revenue'),
                statCard('Collected'),
              ]
            : [
                advancedPieChart(h, {
                  ...donut,
                  size: 280,
                  ariaLabel: 'Browser share',
                  center: {
                    label: active?.label ?? 'Total',
                    value: `#${thousands.format(active?.value ?? total)}`,
                  },
                }),
                advancedPieChart(h, {
                  data,
                  startAngle: -Math.PI / 2,
                  size: 220,
                  hoverEffect: 'grow',
                  hoveredIndex: focused,
                  onHoverChange: (index) => Message.Hovered({ index }),
                  ariaLabel: 'Browser share pie',
                }),
                advancedPieLegend(h, {
                  items: data.map((item) => ({
                    label: item.label,
                    value: item.value,
                    color: item.color,
                  })),
                  hoveredIndex: focused,
                  onHoverChange: (index) => Message.Hovered({ index }),
                }),
              ],
        ),
    );
  },
});
export function galleryAdvancedPie<M>(h: ThemedH<M>) {
  return {
    'charts-pie': () => Demo(h, { key: 'charts-pie', props: { name: 'charts-pie' } }),
    'charts-pie-center': () =>
      Demo(h, {
        key: 'charts-pie-center',
        props: { name: 'charts-pie-center' },
      }),
  };
}
