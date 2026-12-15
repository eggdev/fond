import { Animation } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import type {
  AdvancedBarChartOptions,
  AdvancedBarLegendOptions,
} from '@repo/design-system/ui/advanced-bar-options';
import * as AdvancedBarOptions from '@repo/design-system/ui/advanced-bar-options';
import * as UiAdvancedBarScene from '@repo/design-system/ui/advanced-bar-scene';
import type { AdvancedBarHover, AdvancedBarScene } from '@repo/design-system/ui/advanced-bar-scene';
import * as Format from '@repo/design-system/ui/advanced-cartesian/format';
import * as AdvancedBarLayers from '@repo/design-system/ui/native/internal/advanced-bar-layers';
import * as ChartSvg from '@repo/design-system/ui/native/internal/chart-svg';
import * as ChartTouch from '@repo/design-system/ui/native/internal/chart-touch';
import { advancedBarChart as advancedBarChartStyles } from '@repo/design-system/ui/native/styles/advanced-bar-chart';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';

const Message = UiSchema.TaggedEnum({
  ...AdvancedBarOptions.advancedBarMessages,
  Touched: { x: Schema.Number, y: Schema.Number },
  Located: { x: Schema.Number, y: Schema.Number },
});

const fill = { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 } as const;
const dimCurve = Animation.timing({ duration: 200 });
const labelBox = 72;

function step(index: number, action: string, count: number) {
  if (count <= 0) {
    return -1;
  }
  if (action === 'decrement') {
    return index <= 0 ? 0 : index - 1;
  }
  return Math.min(count - 1, index + 1);
}

function surface(scene: AdvancedBarScene, key: string) {
  return ChartSvg.chartSurface
    .key(key)
    .style(fill)
    .prop('minX', -scene.margin.left)
    .prop('minY', -scene.margin.top)
    .prop('vbWidth', scene.width)
    .prop('vbHeight', scene.height)
    .prop('bbWidth', '100%')
    .prop('bbHeight', '100%');
}

function axisViews<M>(h: ThemedH<M>, scene: AdvancedBarScene) {
  const s = advancedBarChartStyles(h.reads.theme);
  const xTicks = scene.isVertical ? scene.categoryTicks : scene.valueTicks;
  const yTicks = scene.isVertical ? scene.valueTicks : scene.categoryTicks;
  return [
    ...xTicks.map((t) =>
      h.view
        .key(`x-${t.label}-${t.pos}`)
        .style({
          position: 'absolute',
          bottom: s.xTick.view.bottom,
          left: scene.margin.left + t.pos - labelBox / 2,
          width: labelBox,
          alignItems: 'center',
        })
        .prop('accessibilityElementsHidden', true)
        .children(h.text.style(s.tickText.text).children(t.label)),
    ),
    ...yTicks.map((t) =>
      h.view
        .key(`y-${t.label}-${t.pos}`)
        .style({
          ...s.yTick.view,
          top: scene.margin.top + t.pos - 8,
          width: Math.max(24, scene.margin.left - 4),
          height: 16,
        })
        .prop('accessibilityElementsHidden', true)
        .children(h.text.style(s.tickText.text).children(t.label)),
    ),
    ...scene.deadlines.flatMap((dl) =>
      dl.label
        ? [
            h.view
              .key(`dl-label-${dl.key}`)
              .style({
                ...s.badge.view,
                left: scene.margin.left + dl.x1 + 4,
                top: scene.margin.top + 2,
              })
              .prop('accessibilityElementsHidden', true)
              .children(h.text.style(s.badgeText.text).children(dl.label)),
          ]
        : [],
    ),
  ];
}

function tooltipView<M>(h: ThemedH<M>, hover: AdvancedBarHover) {
  const s = advancedBarChartStyles(h.reads.theme);
  const { left, right, top, flipped } = hover.box;
  const side = left === undefined ? { right } : { left };
  return h.view
    .key(flipped ? 'box-left' : 'box-right')
    .style({ ...s.box.view, top, ...side })
    .prop('pointerEvents', 'none')
    .children(
      h.view.style(s.panel.view).children(
        h.view.style(s.header.view).children(h.text.style(s.header.text).children(hover.title)),
        h.view.style(s.body.view).children(
          hover.rows.map((row) =>
            h.view
              .key(row.key)
              .style(s.row.view)
              .children(
                h.view
                  .style(s.rowName.view)
                  .children(
                    h.view.style({ ...s.rowDot.view, backgroundColor: row.color }),
                    h.text.style(s.rowLabel.text).prop('numberOfLines', 1).children(row.label),
                  ),
                h.text.style(s.rowValue.text).children(row.value),
              ),
          ),
        ),
      ),
    );
}

const Chart = Native.component({
  ...AdvancedBarOptions.advancedBarSpec,
  message: Message,
  reads: Theme.nativeThemeReads,
}).make({
  ...AdvancedBarOptions.advancedBarBehavior,
  update: {
    ...AdvancedBarOptions.advancedBarBehavior.update,
    Touched: ($, { x, y }) => $.run(ChartTouch.locateChartTouch.make({ x, y })),
    Located: ($, { x, y }) => {
      const scene = UiAdvancedBarScene.advancedBarScene($.props, $.model.width, $.model.height);
      return $.evolve({
        hovered: UiAdvancedBarScene.advancedBarIndexAt(
          scene,
          x * scene.width - scene.margin.left,
          y * scene.height - scene.margin.top,
        ),
      });
    },
  },
  view: (h, model) => {
    const t = h.reads.theme;
    const reduced = t.reducedMotion === true;
    const scene = UiAdvancedBarScene.advancedBarScene(h.props, model.width, model.height);
    const hover =
      model.hovered >= 0 ? UiAdvancedBarScene.advancedBarHover(scene, model.hovered, 0) : null;
    const ratio = h.props.aspectRatio === '3 / 1' ? 3 : 2;
    const range =
      scene.rows.length > 0
        ? `${scene.rows[0]?.label ?? ''} to ${scene.rows.at(-1)?.label ?? ''}`
        : h.props.title;
    const plot =
      model.width > 0
        ? [
            surface(scene, 'grid').children(AdvancedBarLayers.gridAndAnnotations(scene, t)),
            h.view
              .key('bars')
              .style(fill)
              .pipe(
                Animation.style(
                  { opacity: scene.status === 'loading' ? 0.7 : 1 },
                  reduced ? Animation.immediate : dimCurve,
                ),
              )
              .children(
                surface(scene, 'bars-svg').children(
                  AdvancedBarLayers.barsShapes(scene, model.hovered, h.props.legendHoveredIndex, t),
                ),
              ),
            ...axisViews(h, scene),
            ...(hover ? [tooltipView(h, hover)] : []),
          ]
        : [];
    return h.view
      .style({ ...advancedBarChartStyles(t).plot.view, aspectRatio: ratio })
      .on('layout', ({ layout }) => Message.Resized({ width: layout.width, height: layout.height }))
      .children(
        ...plot,
        h.view
          .key('touch')
          .ref(ChartTouch.chartTouchSurface)
          .style(fill)
          .prop('accessible', true)
          .prop('accessibilityRole', 'adjustable')
          .prop('accessibilityLabel', h.props.title)
          .prop('accessibilityValue', {
            text: hover ? UiAdvancedBarScene.advancedBarSummary(hover) : range,
          })
          .prop('accessibilityActions', [{ name: 'increment' }, { name: 'decrement' }])
          .on('press', ({ x, y }) => Message.Touched({ x, y }))
          .on('accessibilityAction', ({ actionName }) =>
            Message.Hovered({ index: step(model.hovered, actionName, scene.rows.length) }),
          )
          .on('pointerMove', ({ offsetX, offsetY }) =>
            Message.Hovered({
              index: UiAdvancedBarScene.advancedBarIndexAt(
                scene,
                offsetX - scene.margin.left,
                offsetY - scene.margin.top,
              ),
            }),
          )
          .on('pointerLeave', Message.Hovered({ index: -1 })),
      );
  },
});

export function advancedBarChart<M>(h: ThemedH<M>, options: AdvancedBarChartOptions) {
  return Chart(h, {
    key: options.key ?? options.title,
    props: AdvancedBarOptions.advancedBarProps(options),
  });
}

export function advancedBarLegend<M>(h: ThemedH<M>, options: AdvancedBarLegendOptions<M>) {
  const s = advancedBarChartStyles(h.reads.theme);
  const hovered = options.hoveredIndex ?? null;
  return h.view.style(s.legend.view).children(
    options.items.map((item, index) =>
      h.view
        .key(item.label)
        .style({
          ...s.legendItem.view,
          ...(hovered === index ? s.legendHovered.view : {}),
          ...(hovered !== null && hovered !== index ? s.legendFaded.view : {}),
        })
        .prop('accessible', true)
        .prop('accessibilityRole', 'button')
        .prop('accessibilityLabel', `${item.label}: ${Format.groupedInteger(item.value)}`)
        .prop('accessibilityState', { selected: hovered === index })
        .on('press', () => options.onHoverChange?.(hovered === index ? null : index))
        .children(
          h.view.style({ ...s.legendMarker.view, backgroundColor: item.color }),
          h.text.style(s.legendLabel.text).children(item.label),
          h.text.style(s.legendValue.text).children(Format.groupedInteger(item.value)),
        ),
    ),
  );
}
