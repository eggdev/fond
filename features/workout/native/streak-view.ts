import * as WorkoutModel from '@features/workout/model/workout';
import type { DerivedWorkoutView } from '@features/workout/model/workout-derive';
import * as Helpers from '@features/workout/model/workout-helpers';
import * as StudioControls from '@features/workout/native/studio-controls';
import * as Studio from '@features/workout/native/studio-layout';
import { trainingDays } from '@features/workout/native/training-days';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import { button } from '@repo/design-system/ui/native/button';
import { emptyState } from '@repo/design-system/ui/native/empty-state';
import { icon } from '@repo/design-system/ui/native/icon';
import * as Progress from '@repo/design-system/ui/native/progress';
import { skeleton } from '@repo/design-system/ui/native/skeleton';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import * as Typography from '@repo/design-system/ui/native/typography';
import { Award, Flame, Trophy } from 'lucide';

const { Message } = WorkoutModel;
const { nativeMetrics: m } = NativeTokens;

function renderMomentumCard<M>(h: ThemedH<M>, derived: DerivedWorkoutView) {
  const t = h.reads.theme;
  const { streak } = derived;
  const tier = Helpers.computeStreakTier(streak.consecutive);
  const totalMinutes =
    derived.snapshot?.sessions.reduce((total, session) => total + session.durationMinutes, 0) ?? 0;
  const bankFull = streak.tokens >= streak.maxTokens;
  return Studio.panel(h)
    .style({ backgroundColor: t.surfaceRaised, gap: m.spacing * 5 })
    .children(
      h.view.style({ gap: m.spacing }).children(
        Studio.choices(h)
          .style({ alignItems: 'center' })
          .children(
            icon(h, { icon: Flame, size: m.textTitle, color: t.accentText }),
            Typography.large(h).children(tier.name),
          ),
        Studio.choices(h)
          .style({ alignItems: 'baseline' })
          .children(
            StudioControls.heroMetric(h, String(streak.consecutive)),
            Typography.large(h).children(
              streak.consecutive === 1 ? 'session in a row' : 'sessions in a row',
            ),
          ),
        Typography.metric(h, { size: 'muted' }).children(
          tier.nextName === null
            ? 'Top tier unlocked'
            : `${tier.remaining} more to unlock ${tier.nextName}`,
        ),
      ),
      Studio.row(h).children(
        h.view.children(
          Studio.reading(h).children(streak.totalCompleted.toLocaleString()),
          Typography.muted(h).children('Total logged'),
        ),
        h.view.children(
          Studio.reading(h).children(totalMinutes.toLocaleString()),
          Typography.muted(h).children('Minutes trained'),
        ),
      ),
      h.view
        .style({
          gap: m.spacing * 2,
          paddingTop: m.spacing * 4,
          borderTopWidth: m.hairline,
          borderTopColor: t.line,
        })
        .children(
          Studio.row(h).children(
            Studio.choices(h)
              .style({ alignItems: 'center' })
              .children(
                Typography.large(h).children('Short passes'),
                globalThis.Array.from({ length: streak.maxTokens }, (_, i) =>
                  h.view.key(`pass-${i}`).style({
                    height: m.spacing * 2,
                    width: m.spacing * 2,
                    borderRadius: m.radiusPill,
                    ...(i < streak.tokens
                      ? { backgroundColor: t.successFg }
                      : { borderColor: t.fgMuted, borderWidth: m.hairline }),
                  }),
                ),
              ),
            Typography.metric(h, { size: 'muted' }).children(
              `${streak.tokens}/${streak.maxTokens} banked`,
            ),
          ),
          !bankFull &&
            Progress.progress(h, {
              value: streak.towardNext,
              max: streak.perToken,
              size: 'md',
              label: 'Workouts toward the next short pass',
            }),
          !bankFull &&
            Typography.metric(h, { size: 'muted' }).children(
              `${streak.towardNext}/${streak.perToken} workouts toward the next pass`,
            ),
        ),
    );
}

function renderWeeklyRhythm<M>(
  h: ThemedH<M>,
  model: WorkoutModel.WorkoutModelState,
  derived: DerivedWorkoutView,
  mapMsg: (msg: WorkoutModel.WorkoutMessage) => M,
) {
  const { streak, snapshot } = derived;
  const week = Helpers.buildWeeklyRhythm(
    model.todayDate,
    streak.scheduledWeekdays,
    snapshot?.streak?.completedDatesJson,
  );
  const completed = week.filter((day) => day.isCompleted);
  const scheduledCompletions = completed.filter((day) => day.isScheduled).length;

  return Studio.panel(h).children(
    Studio.row(h).children(
      Typography.h3(h).children('Weekly rhythm'),
      Studio.reading(h)
        .prop(
          'accessibilityLabel',
          `${scheduledCompletions} of ${streak.scheduledWeekdays.length} scheduled days completed`,
        )
        .children(`${scheduledCompletions}/${streak.scheduledWeekdays.length}`),
    ),
    Typography.muted(h).children(
      completed.length === 0
        ? 'No training days completed this week.'
        : `Completed this week · ${completed.map((day) => day.short).join(', ')}`,
    ),
    h.view
      .style({ gap: m.spacing * 2 })
      .children(
        Typography.large(h).children('Scheduled training days'),
        trainingDays(h, streak.scheduledWeekdays, mapMsg),
      ),
  );
}

function renderMilestones<M>(h: ThemedH<M>, milestones: ReadonlyArray<Helpers.StreakMilestone>) {
  const t = h.reads.theme;
  const earnedCount = milestones.filter((item) => item.earned).length;
  return Studio.panel(h).children(
    Studio.row(h).children(
      Typography.h3(h).children('Milestones'),
      Typography.metric(h, { size: 'muted' }).children(
        `${earnedCount}/${milestones.length} unlocked`,
      ),
    ),
    milestones.map((item) =>
      h.view
        .key(item.id)
        .style({
          flexDirection: 'row',
          gap: m.spacing * 3,
          paddingTop: m.spacing * 3,
          borderTopWidth: m.hairline,
          borderTopColor: t.line,
        })
        .children(
          icon(h, {
            icon: item.earned ? Trophy : Award,
            size: m.textHeading,
            color: item.earned ? t.accentText : t.fgMuted,
          }),
          h.view
            .style({ flex: 1, gap: m.spacing })
            .children(
              Studio.row(h).children(
                Typography.large(h).children(item.title),
                Typography.metric(h, { size: 'muted' }).children(
                  item.earned ? 'Unlocked' : item.progressLabel,
                ),
              ),
              Typography.muted(h).children(item.detail),
            ),
        ),
    ),
  );
}

function renderSessionHistory<M>(
  h: ThemedH<M>,
  derived: DerivedWorkoutView,
  mapMsg: (msg: WorkoutModel.WorkoutMessage) => M,
) {
  const t = h.reads.theme;
  const sessions = derived.snapshot?.sessions ?? [];

  return h.view.style({ gap: m.spacing * 3 }).children(
    Studio.row(h).children(
      Typography.h3(h).children('Completed workouts'),
      Typography.metric(h, { size: 'muted' }).children(`${sessions.length} logged`),
    ),
    sessions.length === 0
      ? emptyState(h, {
          title: 'No completed sessions yet',
          description: 'Finish a workout on Today to start your streak.',
          action: button(h, {
            label: 'Go to Today',
            variant: 'secondary',
            element: h.view.style({ minHeight: m.controlHeight }),
            onPress: mapMsg(Message.SwitchedView({ mode: 'today' })),
          }),
        })
      : Studio.panel(h).children(
          sessions.map((session, index) =>
            h.view
              .key(session.id)
              .style({
                gap: m.spacing,
                ...(index > 0
                  ? {
                      paddingTop: m.spacing * 4,
                      borderTopWidth: m.hairline,
                      borderTopColor: t.line,
                    }
                  : {}),
              })
              .children(
                Studio.row(h).children(
                  Typography.large(h).style({ flexShrink: 1 }).children(session.title),
                  Typography.metric(h, { size: 'body' }).children(`${session.durationMinutes} min`),
                ),
                Typography.metric(h, { size: 'muted' }).children(
                  `${session.date} · ${Helpers.formatArchetypeLabel(session.archetype)}${session.shortened ? ' · Short pass' : ''}${session.exportedToHealth ? ' · Apple Health' : ''}`,
                ),
              ),
          ),
        ),
  );
}

export function nativeStreakTab<M>(
  h: ThemedH<M>,
  model: WorkoutModel.WorkoutModelState,
  derived: DerivedWorkoutView,
  mapMsg: (msg: WorkoutModel.WorkoutMessage) => M,
) {
  const { streak, snapshot } = derived;
  const milestones = Helpers.buildStreakMilestones({
    consecutive: streak.consecutive,
    totalCompleted: streak.totalCompleted,
    tokens: streak.tokens,
    healthAuthorized: model.healthStatus.authorized,
    activeGearCount: Helpers.buildGearDisplayList(snapshot?.equipment ?? []).filter(
      (gear) => gear.count > 0,
    ).length,
  });
  const content = h.scroll
    .key('streak')
    .style({ flex: 1 })
    .children(
      Studio.page(h).children(
        Typography.h1(h).children('Streak'),
        StudioControls.notice(h, model, mapMsg),
        derived.loading
          ? skeleton(h, { height: 72 })
          : Studio.columns(h).children(
              Studio.column(h).children(
                renderMomentumCard(h, derived),
                renderWeeklyRhythm(h, model, derived, mapMsg),
              ),
              Studio.column(h).children(
                renderMilestones(h, milestones),
                renderSessionHistory(h, derived, mapMsg),
              ),
            ),
      ),
    );

  return { content, overlays: [] };
}
