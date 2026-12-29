import * as StageClips from '@features/workout/model/art-stage-clips';
import * as ArtStageMount from '@features/workout/model/art-stage-mount';
import { button } from '@repo/design-system/ui/web/button';
import { spinner } from '@repo/design-system/ui/web/spinner';
import { text } from '@repo/design-system/ui/web/text';
import type { PlaybackStep } from '@repo/workout/types/workout';
import * as MuscleMap from '@repo/workout/ui/art-stage-muscle-map';
import type { Html } from 'effect/ui/html';
import { Check, Gauge } from 'lucide';

function renderMiniMuscleSvg<M>(
  h: Html.H<M>,
  regions: ReadonlyArray<MuscleMap.MuscleMapRegionPath>,
  darkMode: boolean,
) {
  const silFill = MuscleMap.silhouetteFillColor(darkMode);
  const dormFill = MuscleMap.tierFillColor('dormant', darkMode);
  return h.svg
    .attrs({ viewBox: '0 0 120 260', 'aria-hidden': 'true' })
    .class('block h-20 w-9')
    .children(
      ...MuscleMap.MUSCLE_MAP_SILHOUETTE_PATHS.map((d, idx) =>
        h.path.key(`sil-${idx}`).attrs({ d, fill: silFill, 'data-stage-muscle-sil': 'true' }),
      ),
      ...regions.map((item, idx) =>
        h.path.key(`reg-${item.id}-${idx}`).attrs({
          d: item.d,
          fill: dormFill,
          'data-stage-muscle-region': item.id,
        }),
      ),
    );
}

export function artDirectedStageCanvas<M>(
  h: Html.H<M>,
  options: {
    readonly step: PlaybackStep;
    readonly nextStep?: PlaybackStep | null;
    readonly preloadSteps?: ReadonlyArray<PlaybackStep>;
    readonly darkMode: boolean;
    readonly heightClass: string;
    readonly paused?: boolean;
    readonly slowMo?: boolean;
    readonly onToggleSlowMo?: M;
    readonly rounded?: boolean;
    readonly liveCadenceRpm?: number | null;
  },
) {
  const {
    step,
    nextStep = null,
    preloadSteps = [],
    darkMode,
    heightClass,
    paused = false,
    slowMo = false,
    onToggleSlowMo,
    rounded = true,
    liveCadenceRpm = null,
  } = options;
  const radiusClass = rounded ? 'rounded-surface' : '';
  const preload = preloadSteps
    .filter((item) => item.id !== step.id && item.id !== nextStep?.id)
    .map(StageClips.clipSpec);

  return h.div
    .attr('data-art-stage-root', 'true')
    .class(`flex w-full flex-1 flex-col overflow-hidden ${radiusClass}`)
    .children(
      h.div.class(`relative w-full flex-1 overflow-hidden ${heightClass}`).children(
        h.canvas
          .attrs({
            role: 'img',
            tabindex: '0',
            'aria-label': `${step.title} 3D stage demonstration. Use Left and Right Arrow keys or drag to rotate 360 degrees.`,
          })
          .class(
            'peer absolute inset-0 block h-full w-full cursor-grab touch-pan-y focus-visible:outline-none',
          )
          .onMount(
            ArtStageMount.artStageCanvasMount({
              ...StageClips.clipSpec(step),
              ghost: nextStep === null ? null : StageClips.clipSpec(nextStep),
              variant: 'sunlit',
              darkMode,
              warmAura: false,
              paused,
              speedMultiplier: slowMo ? 0.5 : 1,
              liveCadenceRpm,
              preload,
            }),
          ),
        h.canvas
          .attrs({ 'data-stage-fallback': 'true', 'aria-hidden': 'true', hidden: 'true' })
          .class('pointer-events-none absolute inset-0 h-full w-full'),
        h.div
          .attrs({ 'data-stage-callout-wrap': 'true', 'aria-hidden': 'true', hidden: 'true' })
          .class('pointer-events-none absolute inset-0')
          .children(
            h.svg
              .attr('aria-hidden', 'true')
              .class('h-full w-full')
              .children(
                h.path
                  .attrs({
                    'data-stage-callout-line': 'true',
                    fill: 'none',
                    'stroke-width': '1.25',
                    'stroke-linecap': 'round',
                    'stroke-linejoin': 'round',
                  })
                  .class('stroke-accent'),
                h.circle.attrs({ 'data-stage-callout-dot': 'true', r: '3' }).class('fill-accent'),
              ),
            h.span
              .attr('data-stage-callout-label', 'true')
              .class(
                'absolute top-0 left-0 rounded-pill border border-line bg-glass px-2 py-0.5 text-caption font-medium text-fg tabular-nums',
              ),
          ),
        h.div
          .attrs({ 'aria-hidden': 'true' })
          .class(
            'pointer-events-none absolute right-3.5 bottom-3 hidden items-center gap-1 rounded-surface border border-line bg-glass px-2 py-1.5 @xl:flex',
          )
          .children(
            renderMiniMuscleSvg(h, MuscleMap.FRONT_MUSCLE_PATHS, darkMode),
            renderMiniMuscleSvg(h, MuscleMap.BACK_MUSCLE_PATHS, darkMode),
          ),
        h.div
          .attr('aria-hidden', 'true')
          .class(
            'pointer-events-none absolute inset-0 peer-focus-visible:inset-ring-2 peer-focus-visible:inset-ring-focus',
          ),
        h.div
          .attrs({ 'data-stage-spinner': 'true', hidden: 'true' })
          .class('pointer-events-none absolute inset-0 flex items-center justify-center')
          .children(spinner(h, { size: 'md', label: `Loading ${step.title}` })),
        h.div
          .attrs({ 'data-stage-error': 'true', hidden: 'true' })
          .class(
            'absolute inset-0 flex flex-col items-center justify-center gap-3 bg-surface px-5 text-center',
          )
          .children(
            text(h).attr('role', 'status').children('Could not load the movement demonstration.'),
            button(h, { label: 'Retry demonstration', variant: 'secondary' }).attr(
              'data-stage-retry',
              'true',
            ),
          ),
      ),
      h.div
        .attr('aria-hidden', 'true')
        .class('h-0.5 w-full overflow-hidden bg-line')
        .children(
          h.div
            .attr('data-stage-phase-fill', 'true')
            .class('h-full w-full origin-left bg-accent')
            .style({ transform: 'scaleX(0)' }),
        ),
      h.div
        .class(
          'flex min-h-14 shrink-0 items-center justify-between gap-2 bg-surface px-3 py-1.5 @xl:min-h-11 @xl:px-4',
        )
        .children(
          h.div
            .class('flex min-w-0 flex-1 items-center gap-2 text-caption text-fg')
            .children(
              h.span.attr('aria-hidden', 'true').class('size-1.5 shrink-0 rounded-pill bg-accent'),
              h.span
                .attr('data-stage-telemetry-line', 'true')
                .class('min-h-lh font-medium tabular-nums text-pretty'),
            ),
          onToggleSlowMo !== undefined &&
            h.div
              .class(
                `shrink-0 rounded-control border motion-reduce:hidden ${slowMo ? 'border-line-strong bg-selected' : 'border-fg-muted'}`,
              )
              .children(
                button(h, {
                  label: '0.5× form',
                  variant: 'ghost',
                  size: 'sm',
                  icon: slowMo ? Check : Gauge,
                  className: 'tabular-nums',
                  onPress: onToggleSlowMo,
                }).attr('aria-pressed', slowMo ? 'true' : 'false'),
              ),
        ),
    );
}
