import * as MannequinMount from '@features/workout/model/mannequin-mount';
import { badge } from '@repo/design-system/ui/web/badge';
import * as WebCard from '@repo/design-system/ui/web/card';
import { spinner } from '@repo/design-system/ui/web/spinner';
import * as Typography from '@repo/design-system/ui/web/typography';
import type { PlaybackStep } from '@repo/workout/types/workout';
import type { Html } from 'effect/ui/html';

function stepModeFor(step: PlaybackStep): 'reps' | 'pulse' | 'hold' | 'flow' {
  if (step.blockKind === 'flow') {
    return 'flow';
  }
  if (step.blockKind === 'hold_sequence' || step.blockKind === 'cool_down') {
    return 'hold';
  }
  return 'reps';
}

function stepSideFor(step: PlaybackStep): 'both' | 'alternating' | 'left' | 'right' {
  if (step.side === 'left' || step.side === 'right' || step.side === 'alternating') {
    return step.side;
  }
  return 'both';
}

function buildWebClipSpec(step: PlaybackStep) {
  return {
    motionId: step.motionId ?? '',
    mode: stepModeFor(step),
    side: stepSideFor(step),
    durationS: step.plannedSeconds,
    isRide: step.rideTarget !== undefined,
    rideType: step.rideTarget?.type ?? 'flat',
    ridePosition: step.rideTarget?.position ?? 'seated',
    rideCadenceLo: step.rideTarget?.cadenceRpm[0] ?? 80,
    rideCadenceHi: step.rideTarget?.cadenceRpm[1] ?? 90,
    rideEffort: step.rideTarget?.effort ?? 'moderate',
  };
}

export function mannequinStage<M>(
  h: Html.H<M>,
  options: {
    readonly step: PlaybackStep;
    readonly paused: boolean;
    readonly compact?: boolean;
    readonly preloadSteps?: ReadonlyArray<PlaybackStep>;
  },
) {
  const { step, paused, compact = false, preloadSteps = [] } = options;
  const isRide = step.rideTarget !== undefined;
  const hasVisual = isRide || Boolean(step.motionId);

  if (!hasVisual) {
    return WebCard.card(h, { flat: true, className: 'w-full' }).children(
      WebCard.cardHeader(h).children(
        badge(h, { variant: 'outline', label: step.stepKind === 'rest' ? 'Rest' : 'Form guide' }),
        WebCard.cardTitle(h).children(step.title),
      ),
      WebCard.cardContent(h).children(
        h.div
          .class('flex flex-col gap-2')
          .children(
            step.cues.length > 0
              ? step.cues.map((cue, index) => Typography.p(h).key(String(index)).children(cue))
              : Typography.muted(h).children(step.audio.introCue),
          ),
      ),
    );
  }

  const heightClass = compact ? 'h-60' : 'h-80 @xl:h-112 @3xl:h-128';

  return WebCard.card(h, { flat: true, className: 'w-full' }).children(
    h.div.class('relative flex flex-col gap-2 p-3').children(
      h.div.class('flex items-center justify-between gap-2').children(
        badge(h, {
          variant: isRide ? 'primary' : 'secondary',
          label: isRide ? 'Peloton live demo' : '3D form demo',
        }),
        Typography.small(h).children('Drag to rotate 360°'),
      ),
      h.div.class('relative w-full').children(
        h.canvas
          .attr('aria-label', `${step.title} movement demonstration`)
          .class(`block w-full cursor-grab touch-none rounded-control bg-bg ${heightClass}`)
          .onMount(
            MannequinMount.mannequinCanvasMount({
              ...buildWebClipSpec(step),
              paused,
              preload: preloadSteps.map(buildWebClipSpec),
            }),
          ),
        h.div
          .attrs({ 'data-stage-spinner': 'true', hidden: 'true' })
          .class('pointer-events-none absolute inset-0 flex items-center justify-center')
          .children(spinner(h, { size: 'md', label: `Loading ${step.title}` })),
      ),
    ),
  );
}
