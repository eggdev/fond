import * as WorkoutModel from '@features/workout/model/workout';
import type { DerivedWorkoutView } from '@features/workout/model/workout-derive';
import * as Helpers from '@features/workout/model/workout-helpers';
import * as ArtStage from '@features/workout/web/art-stage';
import * as StudioControls from '@features/workout/web/today-studio-controls';
import * as WebAlert from '@repo/design-system/ui/web/alert';
import { badge } from '@repo/design-system/ui/web/badge';
import { button } from '@repo/design-system/ui/web/button';
import { emptyState } from '@repo/design-system/ui/web/empty-state';
import { icon } from '@repo/design-system/ui/web/icon';
import { separator } from '@repo/design-system/ui/web/separator';
import { skeleton } from '@repo/design-system/ui/web/skeleton';
import * as StatusIndicator from '@repo/design-system/ui/web/status-indicator';
import * as Typography from '@repo/design-system/ui/web/typography';
import * as Workspace from '@repo/design-system/ui/web/workspace';
import type { QueuedWorkout } from '@repo/workout/contract/workout';
import type { PlaybackStep } from '@repo/workout/types/workout';
import type { Html } from 'effect/ui/html';
import { Moon, RefreshCw, SlidersHorizontal, Sun, Tv, X } from 'lucide';

const { Message } = WorkoutModel;

function readinessVariant(level: DerivedWorkoutView['hrReadiness']['level']) {
  if (level === 'red') {
    return 'destructive-light' as const;
  }
  if (level === 'amber') {
    return 'warning-light' as const;
  }
  return 'success-light' as const;
}

function resolveZoneLabel(derived: DerivedWorkoutView, step: PlaybackStep | null): string | null {
  if (step?.targetHrZone !== undefined && step.targetHrBpm !== undefined) {
    return `Zone ${step.targetHrZone} · ${step.targetHrBpm[0]}–${step.targetHrBpm[1]} bpm`;
  }
  const prescription = derived.plan?.hrPrescription;
  if (prescription !== undefined) {
    return `Zone ${prescription.targetZone} · ${prescription.minBpm}–${prescription.maxBpm} bpm`;
  }
  return null;
}

function renderStatusNotice<M>(
  h: Html.H<M>,
  notice: string | null,
  mapMsg: (msg: WorkoutModel.WorkoutMessage) => M,
) {
  if (notice === null) {
    return null;
  }
  return h.div
    .class(
      'flex items-center justify-between gap-2 rounded-control border border-line bg-surface px-3 py-2',
    )
    .children(
      Typography.small(h).children(notice),
      button(h, {
        variant: 'ghost',
        size: 'icon',
        icon: X,
        accessibleName: 'Dismiss notice',
        onPress: mapMsg(Message.DismissedAlert()),
      }),
    );
}

function renderStageColumn<M>(
  h: Html.H<M>,
  model: WorkoutModel.WorkoutModelState,
  derived: DerivedWorkoutView,
  arcSteps: ReadonlyArray<PlaybackStep>,
  activeIdx: number,
  currentStep: PlaybackStep,
  nextStep: PlaybackStep | null,
  mapMsg: (msg: WorkoutModel.WorkoutMessage) => M,
) {
  const zoneLabel = resolveZoneLabel(derived, currentStep);
  const isRide = currentStep.rideTarget !== undefined;
  return h.div
    .class('relative flex flex-col @4xl:col-span-8 @4xl:border-r @4xl:border-line')
    .children(
      ArtStage.artDirectedStageCanvas(h, {
        step: currentStep,
        nextStep,
        preloadSteps: arcSteps,
        darkMode: model.studioDark,
        heightClass: 'min-h-56 @xl:min-h-76 @4xl:min-h-112',
        slowMo: model.stageSlowMo,
        onToggleSlowMo: mapMsg(Message.ToggledStageSlowMo()),
        rounded: false,
      }),
      h.div
        .class(
          'pointer-events-none absolute top-3.5 right-3.5 left-3.5 flex items-center justify-between gap-2 @4xl:top-5 @4xl:right-5 @4xl:left-5',
        )
        .children(
          h.div
            .class(
              'flex shrink-0 items-center gap-1.5 rounded-pill border border-line bg-surface-raised px-2.5 py-1 text-caption whitespace-nowrap text-fg shadow-card @4xl:gap-2 @4xl:px-3 @4xl:py-1.5',
            )
            .children(
              StatusIndicator.statusIndicator(h, {
                status: 'online',
                pulse: true,
                size: 'sm',
              }),
              icon(h, { icon: Tv, size: 14 }),
              h.span.children(isRide ? 'Peloton stage' : 'Room stage'),
              h.span.class('hidden @xl:inline').children('· 3D form'),
            ),
          zoneLabel !== null &&
            h.span.class('shrink-0 whitespace-nowrap').children(
              badge(h, {
                variant: 'info',
                label: zoneLabel,
                className: 'tabular-nums',
              }),
            ),
        ),
      h.div
        .class(
          'hidden min-h-16 shrink-0 items-center justify-between gap-4 border-t border-line bg-surface px-6 py-3.5 @4xl:flex',
        )
        .children(
          h.div
            .class('min-w-0 flex-1')
            .children(
              h.div
                .class('truncate text-caption font-medium text-accent-text tabular-nums')
                .children(
                  `${String(activeIdx + 1).padStart(2, '0')} / ${String(arcSteps.length).padStart(2, '0')} · ${currentStep.title}`,
                ),
              h.div
                .class('line-clamp-1')
                .children(
                  Typography.muted(h).children(currentStep.cues[0] ?? currentStep.audio.introCue),
                ),
            ),
          nextStep !== null &&
            h.div
              .class('max-w-56 shrink-0 text-right')
              .children(
                h.div.class('text-caption text-fg-muted').children('Rear stage · Up next'),
                h.div.class('truncate text-label font-medium text-fg').children(nextStep.title),
              ),
        ),
    );
}

function renderControlColumn<M>(
  h: Html.H<M>,
  model: WorkoutModel.WorkoutModelState,
  derived: DerivedWorkoutView,
  todayWorkout: QueuedWorkout,
  arcSteps: ReadonlyArray<PlaybackStep>,
  activeIdx: number,
  currentStep: PlaybackStep,
  mapMsg: (msg: WorkoutModel.WorkoutMessage) => M,
) {
  const activeConstraints = Helpers.parseConstraintsList(todayWorkout.constraintsJson);
  const primary = StudioControls.resolvePrimaryAction(derived, model);
  const showAdjust = model.todayAdjustOpen;

  return h.div
    .class(
      'flex flex-col justify-between gap-4 border-t border-line p-4 pb-20 @4xl:col-span-4 @4xl:gap-5 @4xl:border-t-0 @4xl:p-6',
    )
    .children(
      h.div.class('flex flex-col gap-3.5 @4xl:gap-4').children(
        h.div.class('flex min-h-6 items-center justify-between gap-2').children(
          h.div.class('flex min-w-0 items-center gap-1.5').children(
            badge(h, {
              variant: readinessVariant(derived.hrReadiness.level),
              label: derived.hrReadiness.label,
            }),
            todayWorkout.status === 'completed' &&
              badge(h, { variant: 'success-light', size: 'sm', label: 'Completed today' }),
            todayWorkout.shortened && badge(h, { variant: 'info', size: 'sm', label: 'Shortened' }),
            (derived.snapshot?.pendingCount ?? 0) > 0 &&
              badge(h, { variant: 'warning-light', size: 'sm', label: 'Saved locally' }),
          ),
          Typography.muted(h, { className: 'shrink-0 tabular-nums' }).children(
            `${todayWorkout.durationMinutes} min`,
          ),
        ),
        h.div
          .class('flex items-end justify-between gap-3 @4xl:flex-col @4xl:items-stretch')
          .children(
            h.div
              .class('min-w-0 flex-1 flex flex-col gap-1')
              .children(
                Typography.h2(h).children(todayWorkout.title),
                h.div
                  .class('line-clamp-1')
                  .children(
                    Typography.muted(h).children(
                      `${currentStep.title} · ${Helpers.formatStepTarget(currentStep)}`,
                    ),
                  ),
              ),
            h.div
              .class('flex shrink-0 items-baseline justify-between gap-3')
              .children(
                h.span
                  .class(
                    'text-display font-semibold tracking-display text-fg tabular-nums @4xl:text-hero',
                  )
                  .children(ArtStage.formatHeroMetric(currentStep)),
                h.span
                  .class('hidden truncate text-right text-label text-fg-muted @4xl:inline')
                  .children(`Gear: ${derived.gearSummary}`),
              ),
          ),
        activeConstraints.length > 0 &&
          h.div
            .class('flex flex-wrap items-center gap-1.5')
            .children(
              activeConstraints.map((item, idx) =>
                badge(h, { variant: 'outline', size: 'sm', label: item }).key(`constraint-${idx}`),
              ),
            ),
        separator(h),
        StudioControls.renderPhaseTimelineRibbon(h, todayWorkout.id, arcSteps, activeIdx, mapMsg),
      ),
      h.div.class('flex flex-col gap-3').children(
        h.div.class('flex items-center gap-2').children(
          h.div.class('min-w-0 flex-1').children(
            button(h, {
              label: primary.label,
              loadingLabel: primary.loadingLabel,
              loading: primary.loading,
              disabled: model.busyAction !== null,
              variant: 'primary',
              icon: primary.icon,
              className: 'w-full tabular-nums',
              onPress: mapMsg(primary.onPress),
            }),
          ),
          button(h, {
            variant: 'secondary',
            size: 'icon',
            icon: model.studioDark ? Sun : Moon,
            accessibleName: model.studioDark ? 'Switch to light studio' : 'Switch to dark studio',
            onPress: mapMsg(Message.ToggledStudioTheme()),
          }),
          button(h, {
            variant: 'secondary',
            size: 'icon',
            icon: SlidersHorizontal,
            accessibleName: 'Toggle workout adjustments',
            onPress: mapMsg(Message.ToggledTodayAdjust()),
          }).attr('aria-expanded', showAdjust ? 'true' : 'false'),
        ),
        showAdjust && StudioControls.renderStudioAdjustCard(h, model, todayWorkout.id, mapMsg),
        StudioControls.renderShortPassBar(h, model, derived, todayWorkout, mapMsg),
        renderStatusNotice(h, model.statusNotice, mapMsg),
      ),
    );
}

function renderBootstrappingSkeleton<M>(h: Html.H<M>) {
  return h.div
    .attrs({ role: 'status', 'aria-label': 'Loading today’s workout' })
    .class(
      'mt-3 overflow-hidden rounded-surface border border-line bg-surface-raised shadow-card @4xl:grid @4xl:grid-cols-12 @4xl:items-stretch',
    )
    .children(
      h.div
        .class('flex flex-col @4xl:col-span-8 @4xl:border-r @4xl:border-line')
        .children(
          h.div
            .class(
              'flex min-h-56 w-full flex-1 items-center justify-center bg-surface p-6 @xl:min-h-76 @4xl:min-h-112',
            )
            .children(skeleton(h, { height: 44 })),
          h.div.class('h-0.5 w-full bg-line'),
          h.div
            .class('flex min-h-11 items-center bg-surface px-4 py-1.5')
            .children(skeleton(h, { height: 4, width: 48 })),
          h.div
            .class(
              'hidden min-h-16 items-center border-t border-line bg-surface px-6 py-3.5 @4xl:flex',
            )
            .children(skeleton(h, { height: 8 })),
        ),
      h.div
        .class(
          'flex flex-col justify-between gap-4 border-t border-line p-4 pb-20 @4xl:col-span-4 @4xl:gap-5 @4xl:border-t-0 @4xl:p-6',
        )
        .children(
          h.div
            .class('flex flex-col gap-3.5 @4xl:gap-4')
            .children(
              skeleton(h, { height: 6 }),
              skeleton(h, { height: 14 }),
              skeleton(h, { height: 18 }),
            ),
          h.div
            .class('flex flex-col gap-3')
            .children(skeleton(h, { height: 11 }), skeleton(h, { height: 14 })),
        ),
    );
}

function renderStudioBody<M>(
  h: Html.H<M>,
  model: WorkoutModel.WorkoutModelState,
  derived: DerivedWorkoutView,
  mapMsg: (msg: WorkoutModel.WorkoutMessage) => M,
) {
  const { todayWorkout, exerciseSteps } = derived;
  const isBootstrapping =
    derived.loading ||
    model.todayDate === '' ||
    (todayWorkout === null && model.busyAction === 'generating');
  if (isBootstrapping) {
    return renderBootstrappingSkeleton(h);
  }

  if (todayWorkout === null) {
    const primary = StudioControls.resolvePrimaryAction(derived, model);
    return h.div.class('mt-3 flex flex-col gap-4').children(
      model.errorMessage !== null &&
        WebAlert.alert(h, {
          variant: 'destructive',
          size: 'sm',
          description: model.errorMessage,
        }),
      renderStatusNotice(h, model.statusNotice, mapMsg),
      h.div.class('rounded-surface border border-line bg-surface-raised p-6 shadow-card').children(
        emptyState(h, {
          title: 'Rest day — nothing queued',
          description: 'Generate a cohesive session built around your household gear.',
          action: button(h, {
            label: primary.label,
            loadingLabel: primary.loadingLabel,
            loading: primary.loading,
            disabled: model.busyAction !== null,
            variant: 'secondary',
            icon: primary.icon,
            onPress: mapMsg(primary.onPress),
          }),
        }),
      ),
    );
  }

  const arcSteps = ArtStage.buildSessionArcSteps(exerciseSteps);
  const clampedIdx =
    arcSteps.length > 0 ? Math.max(0, Math.min(model.previewIndex, arcSteps.length - 1)) : 0;
  const currentStep = arcSteps[clampedIdx] ?? exerciseSteps[0] ?? null;
  const nextStep = arcSteps[clampedIdx + 1] ?? null;

  if (currentStep === null) {
    return h.div
      .class('mt-3 rounded-surface border border-line bg-surface-raised p-6 shadow-card')
      .children(
        emptyState(h, {
          tone: 'error',
          title: 'Could not load workout steps',
          description:
            'This queued session has no playable movements. Generate a fresh session to continue.',
          action: button(h, {
            label: 'New session',
            loadingLabel: 'Building…',
            loading: model.busyAction === 'generating',
            disabled: model.busyAction !== null,
            variant: 'secondary',
            icon: RefreshCw,
            onPress: mapMsg(Message.ClickedGenerate({})),
          }),
        }),
      );
  }

  return h.div
    .class(
      'mt-3 overflow-hidden rounded-surface border border-line bg-surface-raised shadow-card @4xl:grid @4xl:grid-cols-12 @4xl:items-stretch',
    )
    .children(
      renderStageColumn(h, model, derived, arcSteps, clampedIdx, currentStep, nextStep, mapMsg),
      renderControlColumn(
        h,
        model,
        derived,
        todayWorkout,
        arcSteps,
        clampedIdx,
        currentStep,
        mapMsg,
      ),
    );
}

export function todayView<M>(
  h: Html.H<M>,
  model: WorkoutModel.WorkoutModelState,
  derived: DerivedWorkoutView,
  mapMsg: (msg: WorkoutModel.WorkoutMessage) => M,
) {
  const studioTheme = model.studioDark ? 'nocturne' : 'sunlit';

  return h.div
    .attr('data-studio-theme', studioTheme)
    .class('@container w-full min-w-0 text-fg')
    .children(
      Workspace.collection(h, {
        title: 'Today',
        action: StudioControls.renderHeaderActions(h, model, derived, mapMsg),
        children: renderStudioBody(h, model, derived, mapMsg),
      }),
    );
}
