import * as MannequinMount from '@features/workout/model/mannequin-mount';
import { spinner } from '@repo/design-system/ui/web/spinner';
import type { PlaybackStep } from '@repo/workout/types/workout';
import type { View } from 'effect/ui';
import type { Html } from 'effect/ui/html';

export type ProposalWidth = 'phone' | 'desktop';
export type ProposalState = 'default' | 'empty' | 'loading' | 'error' | 'refused' | 'no-access';

export const SAMPLE_WORKOUT = {
  id: 'proposal-workout-today',
  title: 'Posterior Strength & Hinge',
  archetypeLabel: 'Posterior conditioning',
  durationMinutes: 28,
  gentleMinutes: 20,
  shortPassMinutes: 12,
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
      'Hinge from the hips until forearms brush the inner thighs.',
      'Snap the glutes tall so the bell floats weightlessly at chest height.',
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
    exerciseId: 'bent-over-kettlebell-row',
    motionId: 'bent-over-kettlebell-row',
    animationStatus: 'done',
    title: 'Alternating Single-Arm Kettlebell Row with Pause',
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
    'No replacement fits that constraint with your racked gear. Pick another swap or continue with the current step.',
  refusedStageBody:
    'No replacement fits that constraint with your racked gear. Pick another swap on your phone remote, switch to solo view, or continue with the current step.',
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

export function cleanMannequinCanvas<M>(
  h: Html.H<M>,
  step: PlaybackStep,
  heightClass: string,
  paused = false,
) {
  return h.div.class('relative w-full overflow-hidden rounded-surface bg-surface').children(
    h.canvas
      .attr('aria-label', `${step.title} 3D movement demonstration`)
      .class(`block w-full cursor-grab touch-none bg-bg ${heightClass}`)
      .onMount(
        MannequinMount.mannequinCanvasMount({
          motionId: step.motionId ?? '',
          mode: stageModeFor(step),
          side: stageSideFor(step),
          durationS: step.plannedSeconds,
          isRide: false,
          rideType: 'flat',
          ridePosition: 'seated',
          rideCadenceLo: 80,
          rideCadenceHi: 90,
          rideEffort: 'moderate',
          paused,
          preload: [],
        }),
      ),
    h.div
      .attrs({ 'data-stage-spinner': 'true', hidden: 'true' })
      .class('pointer-events-none absolute inset-0 flex items-center justify-center')
      .children(spinner(h, { size: 'md', label: `Loading ${step.title}` })),
  );
}

export function proposalFrame<M, R = never>(
  h: Html.H<M>,
  options: {
    readonly width: ProposalWidth;
    readonly children: View.Input<M, R>;
  },
) {
  const widthClass = options.width === 'phone' ? 'w-97.5' : 'w-256';
  return h.div
    .class(
      `@container ${widthClass} max-w-full overflow-hidden rounded-surface border border-line bg-bg text-fg shadow-card`,
    )
    .children(options.children);
}
