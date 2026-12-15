import * as PieGeometry from '@repo/design-system/ui/pie-geometry';
import { advancedPieCenter } from '@repo/design-system/ui/web/advanced-pie-center';
import { advancedPieChart } from '@repo/design-system/ui/web/advanced-pie-chart';
import { advancedPieLegend } from '@repo/design-system/ui/web/advanced-pie-legend';
import { button } from '@repo/design-system/ui/web/button';
import * as WebCard from '@repo/design-system/ui/web/card';
import * as stylex from '@stylexjs/stylex';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';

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
const styles = stylex.create({
  root: { display: 'flex', flexDirection: 'column', gap: 24 },
  actions: { display: 'flex', gap: 8 },
  row: { display: 'flex', alignItems: 'center', gap: 40 },
  box: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: 200,
    height: 200,
    flexShrink: 0,
  },
});
const Message = UiSchema.TaggedEnum({
  Selected: { key: Schema.Literals(['base', 'shuffle']) },
  Hovered: { index: Schema.NullOr(Schema.Number) },
});
const Demo = Html.component({
  name: 'GalleryAdvancedPie',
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
    const active = model.hovered === null ? undefined : data[model.hovered];
    const donut = {
      data,
      startAngle: -Math.PI / 2,
      innerRadius: 70,
      padAngle: 0.02,
      cornerRadius: 4,
      hoveredIndex: model.hovered,
      onHoverChange: (index: number | null) => Message.Hovered({ index }),
    };
    return h.div.class(stylex.props(styles.root).className).children(
      h.div.class(stylex.props(styles.actions).className).children(
        (['base', 'shuffle'] as const).map((key) =>
          button(h, {
            label: key === 'base' ? 'Base' : 'Shuffle',
            variant: 'outline',
            size: 'sm',
            // The source's toggles are 30px high with 14px type; the small Button is 32px with 12px.
            className: 'h-7.5 text-[0.875rem] leading-5 font-normal',
            onPress: Message.Selected({ key }),
          }).key(key),
        ),
      ),
      h.div.class(stylex.props(styles.row).className).children(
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
              ...(['Revenue', 'Collected'] as const).map((label) =>
                WebCard.card(h, { flat: true, className: stylex.props(styles.box).className })
                  .key(label)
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
              ),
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
                hoveredIndex: model.hovered,
                onHoverChange: (index) => Message.Hovered({ index }),
                ariaLabel: 'Browser share pie',
              }),
              advancedPieLegend(h, {
                items: data.map((item) => ({
                  label: item.label,
                  value: item.value,
                  color: item.color,
                })),
                hoveredIndex: model.hovered,
                onHoverChange: (index) => Message.Hovered({ index }),
              }),
            ],
      ),
    );
  },
});
export function galleryAdvancedPie<M>(h: Html.H<M>) {
  return {
    'charts-pie': () => Demo(h, { key: 'charts-pie', props: { name: 'charts-pie' } }),
    'charts-pie-center': () =>
      Demo(h, {
        key: 'charts-pie-center',
        props: { name: 'charts-pie-center' },
      }),
  };
}
