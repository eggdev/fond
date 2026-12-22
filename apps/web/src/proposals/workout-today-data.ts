import * as ArtStageMount from '@features/workout/model/art-stage-mount';
import { button } from '@repo/design-system/ui/web/button';
import { emptyState } from '@repo/design-system/ui/web/empty-state';
import { icon } from '@repo/design-system/ui/web/icon';
import { skeleton } from '@repo/design-system/ui/web/skeleton';
import { spinner } from '@repo/design-system/ui/web/spinner';
import type { PlaybackStep } from '@repo/workout/types/workout';
import type { ArtStageVariant } from '@repo/workout/ui/art-stage-env';
import type { View } from 'effect/ui';
import type { Html } from 'effect/ui/html';
import { Check, Gauge, Lock, Sparkles } from 'lucide';

export type ProposalWidth = 'phone' | 'desktop';
export type ProposalState = 'default' | 'empty' | 'loading' | 'error' | 'refused' | 'no-access';
export type StudioColorScheme = 'light' | 'dark';
export type StudioThemeName =
  | 'sunlit'
  | 'nocturne'
  | 'chrono'
  | 'chrono-light'
  | 'aura'
  | 'aura-light';

export const SAMPLE_WORKOUT = {
  id: 'proposal-workout-today',
  title: 'Posterior Strength & Hinge',
  archetypeLabel: 'Posterior conditioning',
  durationMinutes: 28,
  gentleMinutes: 20,
  shortPassMinutes: 12,
  activeLoadLabel: '35 lb kettlebell',
  liveBpm: 142,
  gearSummary: 'Dumbbells 15–50 lb · Kettlebells 25–45 lb · Peloton Bike',
  streakConsecutive: 11,
  totalCompleted: 142,
  tokensBanked: 2,
  maxTokens: 3,
  towardNextToken: 2,
  perToken: 3,
  householdNote: 'Alex finished a 20 min Peloton ride · 8:15 AM',
  healthCreditNote: 'Apple Health walk credited · 32 min yesterday',
  roomDeviceName: 'Living room iPad',
} as const;

export const SAMPLE_HR = {
  readinessLabel: 'Ready to push',
  zoneLabel: 'Zone 2 · 134–148 bpm',
  rationale: 'HRV sits 7% above your 14-day baseline after 7.4 hours of sleep.',
  vitals: 'HRV 62/58 ms · RHR 52 bpm · Sleep 7.4h',
  weeklyBudget: 'Zone 2: 95/150 min · VO2max: 1/1 this week',
} as const;

export const STEP_SHORT_LABELS: ReadonlyArray<string> = ['Lunge', 'Swing', 'Row', 'Squat', '90/90'];

export const STEP_INTENSITY_BARS: ReadonlyArray<string> = ['h-2.5', 'h-6', 'h-5', 'h-4', 'h-2'];

export const SAMPLE_STEPS: ReadonlyArray<PlaybackStep> = [
  {
    index: 0,
    id: 'step-warmup-1',
    blockId: 'block-warmup',
    blockTitle: 'Warm-up flow',
    blockKind: 'warm_up',
    stepKind: 'exercise',
    exerciseId: 'alternating-lunge-with-reach',
    motionId: 'alternating-lunge-with-reach',
    animationStatus: 'done',
    title: 'Alternating Lunge with Overhead Reach',
    plannedSeconds: 60,
    pacing: 'timed',
    side: 'alternating',
    cues: [
      'Step long and drop the back knee softly toward the floor.',
      'Reach tall through the ribs without arching the lower back.',
    ],
    audio: {
      introCue: 'Open the hips with slow alternating lunges.',
      midpointCue: 'Switch rhythm smoothly and breathe out at the top.',
      countdownCue: 'Last two reps before kettlebell work.',
    },
    targetHrZone: 1,
    targetHrBpm: [112, 126],
  },
  {
    index: 1,
    id: 'step-main-1',
    blockId: 'block-main',
    blockTitle: 'Primary hinge & pull',
    blockKind: 'strength_sets',
    stepKind: 'exercise',
    exerciseId: 'american-kettlebell-swing',
    motionId: 'american-kettlebell-swing',
    animationStatus: 'done',
    title: 'American Kettlebell Swing',
    plannedSeconds: 45,
    pacing: 'self_paced',
    side: 'both',
    targetReps: 12,
    set: 1,
    totalSets: 3,
    cues: [
      'Hinge deep until forearms brush the inner thighs, then snap tall.',
      'Let the bell float weightlessly at chest height before guiding the arc back.',
    ],
    audio: {
      introCue: 'Twelve crisp kettlebell swings with the 35 lb bell.',
      midpointCue: 'Keep the lats packed on the backswing.',
      countdownCue: 'Park the bell safely in front of your feet.',
    },
    targetHrZone: 2,
    targetHrBpm: [134, 148],
  },
  {
    index: 2,
    id: 'step-main-2',
    blockId: 'block-main',
    blockTitle: 'Primary hinge & pull',
    blockKind: 'strength_sets',
    stepKind: 'exercise',
    exerciseId: 'kettlebell-gorilla-row',
    motionId: 'kettlebell-gorilla-row',
    animationStatus: 'done',
    title: 'Alternating Kettlebell Gorilla Row',
    plannedSeconds: 50,
    pacing: 'self_paced',
    targetReps: 10,
    set: 1,
    totalSets: 3,
    side: 'alternating',
    cues: [
      'Brace the trunk parallel to the floor and pull toward the hip pocket.',
      'Hold a one-second pause at the top before lowering under control.',
    ],
    audio: {
      introCue: 'Ten paused rows per side with your 30 lb kettlebell.',
      midpointCue: 'Keep shoulders square to the floor.',
      countdownCue: 'Set the bell down and shake out the grip.',
    },
    targetHrZone: 2,
    targetHrBpm: [134, 148],
  },
  {
    index: 3,
    id: 'step-main-3',
    blockId: 'block-main',
    blockTitle: 'Primary hinge & pull',
    blockKind: 'circuit',
    stepKind: 'exercise',
    exerciseId: 'bodyweight-squats',
    motionId: 'bodyweight-squats',
    animationStatus: 'done',
    title: 'Tempo Bodyweight Squat',
    plannedSeconds: 45,
    pacing: 'timed',
    side: 'both',
    cues: [
      'Lower for three seconds keeping weight across the whole foot.',
      'Drive knees gently out as you stand tall.',
    ],
    audio: {
      introCue: 'Controlled tempo squats for forty-five seconds.',
      midpointCue: 'Keep chest tall at the bottom of each rep.',
      countdownCue: 'Finish the last rep smoothly.',
    },
    targetHrZone: 2,
    targetHrBpm: [134, 148],
  },
  {
    index: 4,
    id: 'step-cooldown-1',
    blockId: 'block-cooldown',
    blockTitle: 'Cool-down & breath',
    blockKind: 'cool_down',
    stepKind: 'exercise',
    exerciseId: '90-90-hip-switches-with-forward-fold',
    motionId: '90-90-hip-switches-with-forward-fold',
    animationStatus: 'done',
    title: '90/90 Hip Switch with Forward Fold',
    plannedSeconds: 60,
    pacing: 'timed',
    side: 'alternating',
    cues: [
      'Sit tall on both sit bones as you rotate slowly from side to side.',
      'Exhale longer than you inhale to bring heart rate down.',
    ],
    audio: {
      introCue: 'Settle onto the mat for slow 90/90 hip switches.',
      midpointCue: 'Unclench the jaw and soften the shoulders.',
      countdownCue: 'One final deep exhale to close the session.',
    },
    targetHrZone: 1,
    targetHrBpm: [104, 118],
  },
];

export const PROPOSAL_COPY = {
  loadErrorTitle: 'Could not load today’s workout',
  loadErrorBody: 'The queued session could not be read. Check your connection and retry.',
  refusedTitle: 'Could not apply swap',
  refusedBody:
    'No replacement fits "barbell only, zero knee bend" with your racked gear. Edit your note and try again.',
  refusedRemoteBody:
    'No replacement fits "Swap calf" with your racked gear. Pick "No jump" or "12m pass", or continue with the current step.',
  refusedStageBody:
    'No replacement fits "Swap calf" with your racked gear. Pick another swap on your phone remote, or continue with the current step.',
  refusedInput: 'Barbell only, zero knee bend',
  noAccessTitle: 'Household gym access ended',
  noAccessBody: 'You no longer have access to this shared space. Sign in again or switch spaces.',
  emptyTitle: 'Rest day — nothing queued',
  emptyBody: 'Your scheduled training days start tomorrow, or you can build an optional flow now.',
} as const;

export function formatStepBrief(step: PlaybackStep): string {
  if (step.pacing === 'self_paced' && step.targetReps !== undefined) {
    const sets = step.totalSets === undefined ? '' : `${step.totalSets} × `;
    return `${sets}${step.targetReps} reps`;
  }
  return `${Math.round(step.plannedSeconds)}s`;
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

export function formatStepLoad(step: PlaybackStep, compact = false): string {
  if (step.exerciseId === 'american-kettlebell-swing') {
    return compact ? '35 lb' : '35 lb kettlebell';
  }
  if (step.exerciseId === 'kettlebell-gorilla-row') {
    return compact ? '30 lb' : '30 lb kettlebells';
  }
  return 'Bodyweight';
}

function stageModeFor(step: PlaybackStep): 'reps' | 'pulse' | 'hold' | 'flow' {
  if (step.blockKind === 'flow') {
    return 'flow';
  }
  if (step.blockKind === 'hold_sequence') {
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

const STAGE_PRELOAD_SPECS = SAMPLE_STEPS.map((s) => ({
  motionId: s.motionId ?? '',
  mode: stageModeFor(s),
  side: stageSideFor(s),
  durationS: s.plannedSeconds,
}));

export function artDirectedStageCanvas<M>(
  h: Html.H<M>,
  options: {
    readonly step: PlaybackStep;
    readonly nextStep?: PlaybackStep | null;
    readonly variant: ArtStageVariant;
    readonly darkMode?: boolean;
    readonly heightClass: string;
    readonly warmAura?: boolean;
    readonly paused?: boolean;
    readonly slowMo?: boolean;
    readonly onToggleSlowMo?: M;
    readonly rounded?: boolean;
  },
) {
  const {
    step,
    nextStep = null,
    variant,
    darkMode = variant !== 'sunlit',
    heightClass,
    warmAura = false,
    paused = false,
    slowMo = false,
    onToggleSlowMo,
    rounded = true,
  } = options;
  const radiusClass = rounded ? 'rounded-surface' : '';
  return h.div
    .attr('data-art-stage-root', 'true')
    .class(`flex w-full flex-col overflow-hidden ${radiusClass}`)
    .children(
      h.div.class('relative w-full overflow-hidden').children(
        h.canvas
          .attrs({
            role: 'img',
            tabindex: '0',
            'aria-label': `${step.title} 3D stage demonstration. Use Left and Right Arrow keys or drag to rotate 360 degrees.`,
          })
          .class(
            `peer block w-full cursor-grab touch-pan-y focus-visible:outline-none ${heightClass}`,
          )
          .onMount(
            ArtStageMount.artStageCanvasMount({
              motionId: step.motionId ?? '',
              ghostMotionId: nextStep?.motionId ?? '',
              mode: stageModeFor(step),
              side: stageSideFor(step),
              durationS: step.plannedSeconds,
              variant,
              darkMode,
              warmAura,
              paused,
              speedMultiplier: slowMo ? 0.45 : 1,
              preload: STAGE_PRELOAD_SPECS,
            }),
          ),
        h.div
          .attr('aria-hidden', 'true')
          .class(
            `pointer-events-none absolute inset-0 peer-focus-visible:inset-ring-2 peer-focus-visible:inset-ring-focus`,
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
      h.div.class('flex items-center justify-between gap-2 bg-surface px-4 py-1.5').children(
        h.div
          .class('flex min-w-0 flex-1 items-center gap-1.5 truncate text-caption text-fg-muted')
          .children(
            h.span.attr('aria-hidden', 'true').class('size-1.5 shrink-0 rounded-pill bg-accent'),
            h.span
              .attr('data-stage-feel-label', 'true')
              .class('truncate font-medium text-fg')
              .children('Feel: Glutes & hamstrings'),
            h.span.class('hidden shrink-0 @lg:inline').children('·'),
            h.span
              .attr('data-stage-phase-label', 'true')
              .class('hidden shrink-0 @lg:inline')
              .children('Concentric drive'),
            h.span.class('shrink-0').children('·'),
            h.span
              .attr('data-stage-breath-label', 'true')
              .class('shrink-0 font-medium text-accent-text')
              .children('Exhale'),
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

export function renderHrZoneCorridorSvg<M>(h: Html.H<M>) {
  return h.svg
    .attrs({
      viewBox: '0 0 240 52',
      fill: 'none',
      'aria-hidden': 'true',
    })
    .class('h-13 w-full text-accent-text')
    .children(
      h.rect
        .attrs({ x: '0', y: '14', width: '240', height: '22', rx: '4', fill: 'currentColor' })
        .class('opacity-15'),
      h.path.attrs({
        d: 'M4 42 C 28 38, 44 26, 70 24 C 96 22, 118 28, 146 21 C 172 15, 198 24, 236 19',
        stroke: 'currentColor',
        'stroke-width': '2.2',
        'stroke-linecap': 'round',
      }),
      h.circle.attrs({ cx: '236', cy: '19', r: '3.5', fill: 'currentColor' }),
    );
}

export function renderStudioStateFallback<M>(
  h: Html.H<M>,
  width: ProposalWidth,
  state: ProposalState,
  onAction: M,
) {
  if (state === 'loading') {
    if (width === 'desktop') {
      return h.div
        .attrs({ role: 'status', 'aria-label': 'Loading today’s workout' })
        .class('grid grid-cols-12 gap-6 p-6')
        .children(
          h.div.class('col-span-8').children(skeleton(h, { height: 132 })),
          h.div
            .class('col-span-4 flex flex-col justify-between gap-4')
            .children(
              skeleton(h, { height: 12 }),
              skeleton(h, { height: 32 }),
              skeleton(h, { height: 20 }),
              skeleton(h, { height: 14 }),
            ),
        );
    }
    return h.div
      .attrs({ role: 'status', 'aria-label': 'Loading today’s workout' })
      .class('flex flex-col gap-4 p-5')
      .children(
        skeleton(h, { height: 12 }),
        skeleton(h, { height: 44 }),
        skeleton(h, { height: 14 }),
        skeleton(h, { height: 12 }),
      );
  }
  if (state === 'empty') {
    return h.div.class('p-6').children(
      emptyState(h, {
        title: PROPOSAL_COPY.emptyTitle,
        description: PROPOSAL_COPY.emptyBody,
        action: button(h, {
          label: 'Build session',
          variant: 'secondary',
          size: 'sm',
          icon: Sparkles,
          onPress: onAction,
        }),
      }),
    );
  }
  if (state === 'error') {
    return h.div.class('p-6').children(
      emptyState(h, {
        tone: 'error',
        title: PROPOSAL_COPY.loadErrorTitle,
        description: PROPOSAL_COPY.loadErrorBody,
        action: button(h, {
          label: 'Retry loading',
          variant: 'secondary',
          size: 'sm',
          onPress: onAction,
        }),
      }),
    );
  }
  if (state === 'no-access') {
    return h.div.class('p-6').children(
      emptyState(h, {
        icon: icon(h, { icon: Lock, size: 24 }),
        title: PROPOSAL_COPY.noAccessTitle,
        description: PROPOSAL_COPY.noAccessBody,
        action: button(h, {
          label: 'Switch space',
          variant: 'secondary',
          size: 'sm',
          onPress: onAction,
        }),
      }),
    );
  }
  return null;
}

export function proposalFrame<M, R = never>(
  h: Html.H<M>,
  options: {
    readonly width: ProposalWidth;
    readonly studioTheme?: StudioThemeName;
    readonly children: View.Input<M, R>;
  },
) {
  const widthClass = options.width === 'phone' ? 'w-97.5' : 'w-256';
  return h.div
    .attr('data-studio-theme', options.studioTheme)
    .class(
      `@container ${widthClass} max-w-full overflow-hidden rounded-surface border border-line bg-bg text-fg shadow-card`,
    )
    .children(options.children);
}
