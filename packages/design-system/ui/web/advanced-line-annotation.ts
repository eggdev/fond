import * as UiAdvancedLineAnnotationOptions from '@repo/design-system/ui/advanced-line-annotation-options';
import type {
  AdvancedLineAnnotationOptions,
  AdvancedLineLoadingOptions,
  AdvancedLinePatternSwatchesOptions,
  AnnotationAspect,
} from '@repo/design-system/ui/advanced-line-annotation-options';
import * as AdvancedLineAnnotationScene from '@repo/design-system/ui/advanced-line-annotation-scene';
import { advancedLineAnnotation as styles } from '@repo/design-system/ui/styles/advanced-line-annotation';
import * as AdvancedLineAnnotationLayers from '@repo/design-system/ui/web/internal/advanced-line-annotation-layers';
import { annotationMotion } from '@repo/design-system/ui/web/internal/advanced-line-annotation.stylex';
import * as stylex from '@stylexjs/stylex';
import { Schema } from 'effect';
import { Html } from 'effect/ui/html';

function dims(aspect?: AnnotationAspect) {
  if (aspect === '3 / 1') {
    return { width: 600, height: 200, style: annotationMotion.aspect3 };
  }
  if (aspect === '4 / 1') {
    return { width: 600, height: 150, style: annotationMotion.aspect4 };
  }
  return { width: 600, height: 300, style: annotationMotion.aspect2 };
}

function keyMsg(key: string) {
  if (key === 'ArrowRight') {
    return AdvancedLineAnnotationLayers.AnnotationChartMessage.Step({ delta: 1 });
  }
  if (key === 'ArrowLeft') {
    return AdvancedLineAnnotationLayers.AnnotationChartMessage.Step({ delta: -1 });
  }
  if (key === 'Home') {
    return AdvancedLineAnnotationLayers.AnnotationChartMessage.Edge({ end: false });
  }
  if (key === 'End') {
    return AdvancedLineAnnotationLayers.AnnotationChartMessage.Edge({ end: true });
  }
  if (key === 'Escape') {
    return AdvancedLineAnnotationLayers.AnnotationChartMessage.Hovered({ index: -1 });
  }
  return null;
}

export function advancedLineAnnotationLoading<M>(
  h: Html.H<M>,
  options: AdvancedLineLoadingOptions,
) {
  const dim = dims(options.aspectRatio);
  return h.div
    .class(stylex.props(styles.plot, dim.style).className)
    .attrs({ role: 'status', 'aria-busy': 'true', 'aria-label': options.label ?? options.title })
    .children(
      h.svg
        .class(stylex.props(annotationMotion.svg).className)
        .attrs({ viewBox: `0 0 ${dim.width} ${dim.height}`, 'aria-hidden': 'true' })
        .children(
          h.g.attr('transform', 'translate(24,24)').children(
            h.path.class(stylex.props(annotationMotion.pulseWave).className).attrs({
              d: AdvancedLineAnnotationScene.buildLoadingWavePath(dim.width - 48, dim.height - 48),
              fill: 'none',
              stroke: 'var(--line-strong)',
              'stroke-width': '2.5',
              'stroke-linecap': 'round',
            }),
          ),
        ),
      options.loadingStyle === 'sweep' &&
        h.div.class(stylex.props(annotationMotion.sweepBar).className),
      options.label &&
        h.span.class(stylex.props(styles.loadingBadge).className).children(options.label),
    );
}

const Chart = Html.component({
  name: 'AdvancedLineAnnotationChart',
  props: UiAdvancedLineAnnotationOptions.AdvancedLineAnnotationPropsSchema,
  model: Schema.Struct({ hovered: Schema.Number }),
  message: AdvancedLineAnnotationLayers.AnnotationChartMessage,
}).make({
  init: () => ({ hovered: -1 }),
  update: {
    Hovered: ($, { index }) => $.evolve({ hovered: index }),
    Step: ($, { delta }) => {
      const len = $.props.data.length;
      if (len === 0) {
        return $.evolve({ hovered: -1 });
      }
      return $.evolve({
        hovered: $.model.hovered < 0 ? 0 : Math.max(0, Math.min(len - 1, $.model.hovered + delta)),
      });
    },
    Edge: ($, { end }) => $.evolve({ hovered: end ? Math.max(0, $.props.data.length - 1) : 0 }),
  },
  view: (h, model) => {
    const dim = dims(h.props.aspectRatio);
    if (h.props.status === 'loading') {
      return advancedLineAnnotationLoading(h, {
        title: h.props.title,
        loadingStyle: h.props.loadingStyle,
        label: h.props.loadingLabel,
        aspectRatio: h.props.aspectRatio,
      });
    }
    const scene = AdvancedLineAnnotationScene.buildAnnotationScene(h.props, dim.width, dim.height);
    const hover =
      model.hovered >= 0
        ? AdvancedLineAnnotationScene.buildAnnotationHover(h.props, scene, model.hovered)
        : null;
    const flipLeft = hover !== null && hover.x > scene.innerWidth * 0.6;

    return h.div
      .class(stylex.props(styles.plot, dim.style, annotationMotion.interactive).className)
      .attrs({ role: 'img', tabindex: '0', 'aria-label': h.props.title })
      .on('keydown', (event) => keyMsg(event.key) ?? undefined)
      .children(
        AdvancedLineAnnotationLayers.renderPlotSvg(h, h.props, scene, hover, h.id('ala')),
        h.div.class(stylex.props(styles.layer).className).children(
          ...(h.props.showYAxis === false
            ? []
            : scene.yTicks.map((t) =>
                h.div
                  .key(`yt-${t.value}`)
                  .class(stylex.props(styles.yTick).className)
                  .style({
                    top: `${((scene.margin.top + t.y) / scene.height) * 100}%`,
                    transform: 'translateY(-50%)',
                  })
                  .children(
                    h.span.class(stylex.props(styles.tickText).className).children(t.label),
                  ),
              )),
          ...scene.xTicks.map((t) =>
            h.div
              .key(`xt-${t.index}`)
              .class(stylex.props(styles.xTick).className)
              .style({ left: `${((scene.margin.left + t.x) / scene.width) * 100}%` })
              .children(h.span.class(stylex.props(styles.tickText).className).children(t.label)),
          ),
          ...scene.deadlines.map((dl) =>
            h.span
              .key(`${dl.key}-lbl`)
              .class(stylex.props(styles.annotationLabel).className)
              .style({
                left: `${((scene.margin.left + dl.x1) / scene.width) * 100}%`,
                top: dl.labelPosition === 'bottom' ? undefined : '8px',
                bottom: dl.labelPosition === 'bottom' ? '34px' : undefined,
                borderColor: dl.color,
              })
              .children(dl.label),
          ),
          ...scene.milestones.map((ms) =>
            h.div
              .key(`${ms.key}-pill`)
              .class(stylex.props(styles.milestoneBadge).className)
              .style({
                left: `${((scene.margin.left + ms.x) / scene.width) * 100}%`,
                transform: 'translateX(-50%)',
                borderColor: ms.items[0]?.color,
              })
              .children(
                `${ms.items.map((it) => it.icon).join('·')}${ms.items.length > 1 ? ` (${ms.items.length})` : ` ${ms.items[0]?.title ?? ''}`}`,
              ),
          ),
        ),
        hover &&
          h.props.tooltipMode !== 'none' &&
          h.div
            .key('tooltip')
            .class(
              stylex.props(
                styles.tooltipBox,
                h.props.tooltipMode !== 'static' && annotationMotion.tooltipAnimated,
              ).className,
            )
            .style({
              left: flipLeft
                ? `${Math.max(4, ((scene.margin.left + hover.x) / scene.width) * 100 - 30)}%`
                : `${Math.min(68, ((scene.margin.left + hover.x) / scene.width) * 100 + 2)}%`,
            })
            .children(
              h.div.class(stylex.props(styles.tooltipHeader).className).children(hover.dateLabel),
              ...hover.items.map((item) =>
                h.div
                  .key(item.key)
                  .class(stylex.props(styles.tooltipRow).className)
                  .children(
                    h.div
                      .class(stylex.props(styles.tooltipName).className)
                      .children(
                        h.div
                          .class(stylex.props(styles.tooltipDot).className)
                          .style({ backgroundColor: item.color }),
                        item.label,
                      ),
                    h.span
                      .class(stylex.props(styles.tooltipValue).className)
                      .children(`${h.props.tooltipValuePrefix ?? ''}${item.formatted}`),
                  ),
              ),
              ...hover.milestones.map((ms) =>
                h.div
                  .key(ms.title)
                  .class(stylex.props(styles.tooltipNote).className)
                  .children(ms.description ? `${ms.title}: ${ms.description}` : ms.title),
              ),
            ),
      );
  },
});

export function advancedLineAnnotationChart<M>(
  h: Html.H<M>,
  options: AdvancedLineAnnotationOptions,
) {
  return Chart(h, { key: options.title, props: options });
}

export function advancedLinePatternSwatches<M>(
  h: Html.H<M>,
  options: AdvancedLinePatternSwatchesOptions,
) {
  return h.div.class(stylex.props(styles.swatchRow).className).children(
    options.items.map((item) =>
      h.div
        .key(item.id)
        .class(stylex.props(styles.swatchCard).className)
        .children(
          h.div.class(stylex.props(styles.swatchBox).className).children(
            h.svg
              .attrs({ width: '128', height: '80', viewBox: '0 0 128 80', 'aria-hidden': 'true' })
              .children(
                h.defs.children(AdvancedLineAnnotationLayers.renderPatternDef(h, item)),
                h.rect.attrs({
                  x: '0',
                  y: '0',
                  width: '128',
                  height: '80',
                  fill: `url(#${item.id})`,
                }),
              ),
          ),
          h.span.class(stylex.props(styles.swatchLabel).className).children(item.label),
        ),
    ),
  );
}
