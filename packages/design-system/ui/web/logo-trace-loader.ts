import type { LogoTraceLoaderOptions } from '@repo/design-system/ui/logo-trace-loader-options';
import { svgTraces } from '@repo/design-system/ui/styles/svg-traces';
import * as SvgTracePaths from '@repo/design-system/ui/svg-trace-paths';
import { svgTracesWeb } from '@repo/design-system/ui/web/internal/svg-traces.stylex';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';

/**
 * A loader that traces a logo's outline. While `loading` a short arc runs round the outline, one
 * lap every 1.2 s. When `loading` turns false the outline closes (440 ms) and the dot-matrix logo
 * fades in (360 ms). It is `role="status"`, named "Loading" and then "Loading complete". Under
 * `prefers-reduced-motion: reduce` the arc stays a still, faint outline.
 */
export function logoTraceLoader<M>(h: Html.H<M>, options: LogoTraceLoaderOptions) {
  const { loading } = options;
  const size = options.size ?? SvgTracePaths.LOGO_DEFAULT_SIZE;
  return h.span
    .attrs({
      role: 'status',
      'aria-live': 'polite',
      'aria-label': loading ? 'Loading' : 'Loading complete',
      'data-phase': loading ? 'loop' : 'done',
    })
    .class(stylex.props(svgTraces.loader, svgTracesWeb.loader).className, options.className)
    .style({ width: `${size}px`, height: `${size}px` })
    .children(
      h.svg
        .attrs({
          'aria-hidden': 'true',
          width: String(size),
          height: String(size),
          viewBox: SvgTracePaths.LOGO_VIEW_BOX,
        })
        .class(stylex.props(svgTracesWeb.loaderSvg).className)
        .children(
          h.path
            .key('trace')
            .attrs({
              d: SvgTracePaths.LOGO_OUTLINE,
              fill: 'none',
              pathLength: '1',
              stroke: 'currentColor',
              'stroke-linecap': 'round',
              'stroke-linejoin': 'round',
              'stroke-width': String(SvgTracePaths.LOGO_STROKE_WIDTH),
            })
            .class(stylex.props(svgTracesWeb.loop, !loading && svgTracesWeb.closing).className),
          h.g
            .key('fill')
            .class(stylex.props(svgTracesWeb.fill, !loading && svgTracesWeb.fillLit).className)
            .children(
              h.path
                .key('plate')
                .attrs({ d: SvgTracePaths.LOGO_OUTLINE, fill: 'currentColor', opacity: '0.14' }),
              SvgTracePaths.LOGO_DOT_LAYERS.map((layer) =>
                h.path
                  .key(`dots-${layer.opacity}`)
                  .attrs({ d: layer.d, fill: 'currentColor', opacity: String(layer.opacity) }),
              ),
            ),
        ),
    );
}
