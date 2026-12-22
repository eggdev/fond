import type { StageRideArg } from '@features/workout/model/art-stage-clips';
import * as ArtStageMount from '@features/workout/model/art-stage-mount';
import { button } from '@repo/design-system/ui/web/button';
import { spinner } from '@repo/design-system/ui/web/spinner';
import type { PlaybackStep } from '@repo/workout/types/workout';
import type { Html } from 'effect/ui/html';
import { Check, Gauge } from 'lucide';

const LEADING_STEP_MODIFIERS = new Set([
  'alternating',
  'tempo',
  'seated',
  'standing',
  'supine',
  'prone',
  'kneeling',
  'half-kneeling',
  'tall-kneeling',
  'single-leg',
  'single-arm',
  'dumbbell',
  'kettlebell',
  'barbell',
  'bodyweight',
  'banded',
  'weighted',
  'incline',
  'decline',
  'overhead',
]);

const MAX_ARC_MOVEMENTS = 6;

function stageModeFor(step: PlaybackStep): 'reps' | 'pulse' | 'hold' | 'flow' {
  if (step.blockKind === 'flow') {
    return 'flow';
  }
  if (step.blockKind === 'hold_sequence' || step.blockKind === 'cool_down') {
    return 'hold';
  }
  return 'reps';
}

function stageSideFor(step: PlaybackStep): 'both' | 'alternating' | 'left' | 'right' {
  if (step.side === 'left' || step.side === 'right' || step.side === 'alternating') {
    return step.side;
  }
  return 'both';
}

function stageRideFor(step: PlaybackStep): StageRideArg {
  if (step.rideTarget === undefined) {
    return null;
  }
  return {
    type: step.rideTarget.type,
    position: step.rideTarget.position,
    cadenceLo: step.rideTarget.cadenceRpm[0],
    cadenceHi: step.rideTarget.cadenceRpm[1],
    effort: step.rideTarget.effort,
  };
}

export function buildSessionArcSteps(
  exerciseSteps: ReadonlyArray<PlaybackStep>,
): ReadonlyArray<PlaybackStep> {
  const seenMovements = new Set<string>();
  const distinct: PlaybackStep[] = [];
  for (const step of exerciseSteps) {
    const identity =
      step.rideTarget === undefined
        ? (step.exerciseId ?? step.title)
        : `ride:${step.rideTarget.type}:${step.rideTarget.position}`;
    if (seenMovements.has(identity)) {
      continue;
    }
    seenMovements.add(identity);
    distinct.push(step);
  }
  if (distinct.length <= MAX_ARC_MOVEMENTS) {
    return distinct;
  }
  const sampled: PlaybackStep[] = [];
  for (let slot = 0; slot < MAX_ARC_MOVEMENTS; slot += 1) {
    const idx = Math.round((slot * (distinct.length - 1)) / (MAX_ARC_MOVEMENTS - 1));
    const item = distinct[idx];
    if (item !== undefined) {
      sampled.push(item);
    }
  }
  return sampled;
}

export function shortStepWord(title: string): string {
  const tokens = title
    .trim()
    .split(/\s+/u)
    .filter((word) => word.length > 0);
  if (tokens.length === 0) {
    return 'Move';
  }
  const first = tokens[0] ?? 'Move';
  if (/^\d/u.test(first)) {
    return first;
  }
  const trimmed = tokens.filter(
    (word) => !LEADING_STEP_MODIFIERS.has(word.toLowerCase()) && !word.startsWith('('),
  );
  const candidates = trimmed.length > 0 ? trimmed : tokens;
  const concise = candidates.filter((word) => word.length >= 3 && word.length <= 11);
  return concise.at(-1) ?? candidates[0] ?? first;
}

export function stepIntensityBarClass(step: PlaybackStep): string {
  if (step.blockKind === 'cool_down' || step.blockKind === 'hold_sequence') {
    return 'h-2';
  }
  if (step.blockKind === 'warm_up') {
    return 'h-2.5';
  }
  if (step.blockKind === 'flow') {
    return 'h-3.5';
  }
  if (step.blockKind === 'circuit' || step.blockKind === 'conditioning') {
    return 'h-5';
  }
  return 'h-6';
}

export function formatHeroMetric(step: PlaybackStep): string {
  if (step.pacing === 'self_paced' && step.targetReps !== undefined) {
    const sets = step.totalSets === undefined ? '' : `${step.totalSets}×`;
    return `${sets}${step.targetReps}`;
  }
  const totalSec = Math.max(0, Math.round(step.plannedSeconds));
  const mins = Math.floor(totalSec / 60);
  const secs = String(totalSec % 60).padStart(2, '0');
  return `${mins}:${secs}`;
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
  } = options;
  const radiusClass = rounded ? 'rounded-surface' : '';
  const preload = preloadSteps.map((item) => ({
    motionId: item.motionId ?? '',
    mode: stageModeFor(item),
    side: stageSideFor(item),
    durationS: item.plannedSeconds,
    ride: stageRideFor(item),
  }));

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
              motionId: step.motionId ?? '',
              ghostMotionId: nextStep?.motionId ?? '',
              mode: stageModeFor(step),
              side: stageSideFor(step),
              durationS: step.plannedSeconds,
              ride: stageRideFor(step),
              variant: 'sunlit',
              darkMode,
              warmAura: false,
              paused,
              speedMultiplier: slowMo ? 0.45 : 1,
              preload,
            }),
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
      ),
      h.div
        .attr('aria-hidden', 'true')
        .class('h-0.5 w-full overflow-hidden bg-line')
        .children(h.div.attr('data-stage-phase-fill', 'true').class('h-full w-full bg-accent')),
      h.div
        .class('flex min-h-11 shrink-0 items-center justify-between gap-2 bg-surface px-4 py-1.5')
        .children(
          h.div
            .class('flex min-w-0 flex-1 items-center gap-2 text-caption text-fg')
            .children(
              h.span.attr('aria-hidden', 'true').class('size-1.5 shrink-0 rounded-pill bg-accent'),
              h.span
                .attr('data-stage-telemetry-line', 'true')
                .class('truncate font-medium tabular-nums')
                .children('Feel: Core & posture · Concentric drive · Exhale'),
            ),
          onToggleSlowMo !== undefined &&
            h.div
              .class(
                slowMo
                  ? 'shrink-0 rounded-control border border-line-strong bg-selected'
                  : 'shrink-0 rounded-control border border-fg-muted',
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
