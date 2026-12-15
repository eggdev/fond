import * as Native from '@effect/ui-native/Native';
import * as UiAdvancedLineAnnotationOptions from '@repo/design-system/ui/advanced-line-annotation-options';
import type {
  AdvancedLineAnnotationOptions,
  AdvancedLineLoadingOptions,
  AdvancedLinePatternSwatchesOptions,
  AnnotationAspect,
} from '@repo/design-system/ui/advanced-line-annotation-options';
import * as AdvancedLineAnnotationScene from '@repo/design-system/ui/advanced-line-annotation-scene';
import * as AdvancedLineAnnotationLayers from '@repo/design-system/ui/native/internal/advanced-line-annotation-layers';
import * as ChartSvg from '@repo/design-system/ui/native/internal/chart-svg';
import * as ChartTouch from '@repo/design-system/ui/native/internal/chart-touch';
import { advancedLineAnnotation } from '@repo/design-system/ui/native/styles/advanced-line-annotation';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';

const fill = { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 } as const;

function aspectValue(aspect?: AnnotationAspect) {
  if (aspect === '3 / 1') {
    return 3;
  }
  if (aspect === '4 / 1') {
    return 4;
  }
  return 2;
}

const Message = UiSchema.TaggedEnum({
  Resized: { width: Schema.Number, height: Schema.Number },
  Hovered: { index: Schema.Number },
  Touched: { x: Schema.Number, y: Schema.Number },
  Located: { x: Schema.Number, y: Schema.Number },
});

export function advancedLineAnnotationLoading<M>(
  h: ThemedH<M>,
  options: AdvancedLineLoadingOptions,
) {
  const t = h.reads.theme;
  const s = advancedLineAnnotation(t);
  const ratio = aspectValue(options.aspectRatio);
  const w = 360;
  const height = Math.round(w / ratio);
  return h.view
    .style({ ...s.plot.view, aspectRatio: ratio })
    .prop('accessible', true)
    .prop('accessibilityLabel', options.label ?? options.title)
    .prop('accessibilityState', { busy: true })
    .children(
      ChartSvg.chartSurface
        .key('loading-surface')
        .style(fill)
        .prop('minX', -20)
        .prop('minY', -20)
        .prop('vbWidth', w)
        .prop('vbHeight', height)
        .prop('bbWidth', '100%')
        .prop('bbHeight', '100%')
        .children(
          AdvancedLineAnnotationLayers.strokePath(
            'wave',
            AdvancedLineAnnotationScene.buildLoadingWavePath(w - 40, height - 40),
            t.lineStrong,
            2.5,
          ),
        ),
      Boolean(options.label) &&
        h.view
          .style(s.loadingBadge.view)
          .children(h.text.style(s.loadingBadge.text).children(options.label)),
    );
}

const Chart = Native.component({
  name: 'AdvancedLineAnnotationChart',
  reads: Theme.nativeThemeReads,
  props: UiAdvancedLineAnnotationOptions.AdvancedLineAnnotationPropsSchema,
  model: Schema.Struct({ width: Schema.Number, height: Schema.Number, hovered: Schema.Number }),
  message: Message,
}).make({
  init: ($) => ({
    width: 360,
    height: Math.round(360 / aspectValue($.props.aspectRatio)),
    hovered: -1,
  }),
  update: {
    Resized: ($, { width, height }) =>
      $.evolve({ width: Math.max(1, width), height: Math.max(1, height) }),
    Hovered: ($, { index }) => $.evolve({ hovered: index }),
    Touched: ($, { x, y }) => $.run(ChartTouch.locateChartTouch.make({ x, y })),
    Located: ($, { x, y }) => {
      const scene = AdvancedLineAnnotationScene.buildAnnotationScene(
        $.props,
        $.model.width,
        $.model.height,
      );
      return $.evolve({
        hovered: AdvancedLineAnnotationScene.annotationIndexAt(
          scene,
          x * scene.width - scene.margin.left,
          y * scene.height - scene.margin.top,
        ),
      });
    },
  },
  view: (h, model) => {
    const t = h.reads.theme;
    const s = advancedLineAnnotation(t);
    const ratio = aspectValue(h.props.aspectRatio);
    if (h.props.status === 'loading') {
      return advancedLineAnnotationLoading(h, {
        title: h.props.title,
        loadingStyle: h.props.loadingStyle,
        label: h.props.loadingLabel,
        aspectRatio: h.props.aspectRatio,
      });
    }
    const scene = AdvancedLineAnnotationScene.buildAnnotationScene(
      h.props,
      model.width,
      model.height,
    );
    const hover =
      model.hovered >= 0
        ? AdvancedLineAnnotationScene.buildAnnotationHover(h.props, scene, model.hovered)
        : null;
    const range = `${scene.labels[0] ?? ''} to ${scene.labels.at(-1) ?? ''}`;
    const flipLeft = hover !== null && hover.x > scene.innerWidth * 0.6;
    const backdrop = AdvancedLineAnnotationLayers.renderBackdropShapes(scene, h.props, t);
    const dataShapes = AdvancedLineAnnotationLayers.renderDataShapes(scene, hover, t);

    return h.view
      .style({ ...s.plot.view, aspectRatio: ratio })
      .on('layout', ({ layout }) => Message.Resized({ width: layout.width, height: layout.height }))
      .children(
        ChartSvg.chartSurface
          .key('surface')
          .style(fill)
          .prop('minX', -scene.margin.left)
          .prop('minY', -scene.margin.top)
          .prop('vbWidth', scene.width)
          .prop('vbHeight', scene.height)
          .prop('bbWidth', '100%')
          .prop('bbHeight', '100%')
          .children(
            dataShapes.defs.length > 0 &&
              ChartSvg.chartDefs.key('defs').children(...dataShapes.defs),
            ...backdrop,
            ...dataShapes.shapes,
          ),
        ...(h.props.showYAxis === false
          ? []
          : scene.yTicks.map((tk) =>
              h.view
                .key(`yt-${tk.value}`)
                .style({ ...s.yTick.view, top: Math.max(0, scene.margin.top + tk.y - 8) })
                .children(h.text.style(s.tickText.text).children(tk.label)),
            )),
        ...scene.xTicks.map((tk) =>
          h.view
            .key(`xt-${tk.index}`)
            .style({
              ...s.xTick.view,
              left: Math.max(12, scene.margin.left + tk.x - 18),
              width: 36,
            })
            .children(h.text.style(s.tickText.text).children(tk.label)),
        ),
        ...scene.deadlines.map((dl) =>
          h.view
            .key(`${dl.key}-lbl`)
            .style({
              ...s.annotationLabel.view,
              left: Math.max(8, scene.margin.left + dl.x1 + 4),
              ...(dl.labelPosition === 'bottom' ? { bottom: 32 } : { top: 8 }),
              borderColor: dl.color,
            })
            .children(h.text.style(s.annotationLabel.text).children(dl.label)),
        ),
        ...scene.milestones.map((ms) =>
          h.view
            .key(`${ms.key}-pill`)
            .style({
              ...s.milestoneBadge.view,
              left: Math.max(8, scene.margin.left + ms.x - 24),
              borderColor: ms.items[0]?.color,
            })
            .children(
              h.text
                .style(s.milestoneBadge.text)
                .children(
                  `${ms.items.map((it) => it.icon).join('·')}${ms.items.length > 1 ? ` (${ms.items.length})` : ` ${ms.items[0]?.title ?? ''}`}`,
                ),
            ),
        ),
        hover &&
          h.props.tooltipMode !== 'none' &&
          h.view
            .key('tooltip')
            .style({
              ...s.tooltipBox.view,
              left: flipLeft
                ? Math.max(8, scene.margin.left + hover.x - 156)
                : Math.min(Math.max(8, scene.width - 156), scene.margin.left + hover.x + 8),
            })
            .children(
              h.text.style(s.tooltipHeader.text).children(hover.dateLabel),
              ...hover.items.map((item) =>
                h.view
                  .key(item.key)
                  .style(s.tooltipRow.view)
                  .children(
                    h.view
                      .style(s.tooltipName.view)
                      .children(
                        h.view.style({ ...s.tooltipDot.view, backgroundColor: item.color }),
                        h.text.style(s.tooltipName.text).children(item.label),
                      ),
                    h.text
                      .style(s.tooltipValue.text)
                      .children(`${h.props.tooltipValuePrefix ?? ''}${item.formatted}`),
                  ),
              ),
              ...hover.milestones.map((ms) =>
                h.text
                  .key(ms.title)
                  .style(s.tooltipNote.text)
                  .children(ms.description ? `${ms.title}: ${ms.description}` : ms.title),
              ),
            ),
        h.view
          .key('touch')
          .ref(ChartTouch.chartTouchSurface)
          .style(fill)
          .prop('accessible', true)
          .prop('accessibilityRole', 'adjustable')
          .prop('accessibilityLabel', h.props.title)
          .prop('accessibilityValue', {
            text: hover ? AdvancedLineAnnotationScene.annotationSummary(hover) : range,
          })
          .prop('accessibilityActions', [{ name: 'increment' }, { name: 'decrement' }])
          .on('press', ({ x, y }) => Message.Touched({ x, y }))
          .on('accessibilityAction', ({ actionName }) =>
            Message.Hovered({
              index:
                actionName === 'decrement'
                  ? Math.max(0, model.hovered - 1)
                  : Math.min(scene.xs.length - 1, model.hovered + 1),
            }),
          )
          .on('pointerMove', ({ offsetX, offsetY }) =>
            Message.Hovered({
              index: AdvancedLineAnnotationScene.annotationIndexAt(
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

export function advancedLineAnnotationChart<M>(
  h: ThemedH<M>,
  options: AdvancedLineAnnotationOptions,
) {
  return Chart(h, { key: options.title, props: options });
}

export function advancedLinePatternSwatches<M>(
  h: ThemedH<M>,
  options: AdvancedLinePatternSwatchesOptions,
) {
  const s = advancedLineAnnotation(h.reads.theme);
  return h.view.style(s.swatchRow.view).children(
    options.items.map((item) =>
      h.view
        .key(item.id)
        .style(s.swatchCard.view)
        .children(
          h.view.style(s.swatchBox.view).children(
            ChartSvg.chartSurface
              .key(`sw-${item.id}`)
              .style(fill)
              .prop('minX', 0)
              .prop('minY', 0)
              .prop('vbWidth', 128)
              .prop('vbHeight', 80)
              .prop('bbWidth', '100%')
              .prop('bbHeight', '100%')
              .children(
                ChartSvg.chartPath
                  .key(`p-${item.id}`)
                  .prop('d', AdvancedLineAnnotationScene.patternSwatchPath(item.kind, 128, 80))
                  .prop('fill', item.kind === 'circles' ? item.color : 'none')
                  .prop('stroke', item.kind === 'circles' ? 'none' : item.color)
                  .prop('strokeWidth', 1),
              ),
          ),
          h.text.style(s.swatchLabel.text).children(item.label),
        ),
    ),
  );
}
