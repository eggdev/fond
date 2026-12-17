import * as WorkoutModel from '@features/workout/model/workout';
import type { DerivedWorkoutView } from '@features/workout/model/workout-derive';
import * as Helpers from '@features/workout/model/workout-helpers';
import * as Nav from '@features/workout/native/nav';
import * as NativeMotion from '@repo/design-system/ui/native-motion';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import * as NativeAlert from '@repo/design-system/ui/native/alert';
import { badge } from '@repo/design-system/ui/native/badge';
import { button } from '@repo/design-system/ui/native/button';
import { emptyState } from '@repo/design-system/ui/native/empty-state';
import { icon } from '@repo/design-system/ui/native/icon';
import * as Progress from '@repo/design-system/ui/native/progress';
import { screen } from '@repo/design-system/ui/native/screen';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import * as Typography from '@repo/design-system/ui/native/typography';
import * as Workspace from '@repo/design-system/ui/native/workspace';
import { Award, Check, Flame, Sparkles, Trophy, Zap } from 'lucide';

const { Message } = WorkoutModel;
const { nativeMetrics: m } = NativeTokens;

function renderMomentumCard<M>(h: ThemedH<M>, derived: DerivedWorkoutView, totalMinutes: number) {
  const t = h.reads.theme;
  const { streak } = derived;
  const tier = Helpers.computeStreakTier(streak.consecutive);
  const tokenProgress = Math.round((streak.towardNext / streak.perToken) * 100);
  const tokenSlots = [0, 1, 2];

  return h.view
    .style({
      backgroundColor: t.surfaceRaised,
      borderRadius: m.radiusSurface,
      borderWidth: m.hairline,
      borderColor: t.line,
      paddingHorizontal: m.spacing * 4,
      paddingVertical: m.spacing * 4,
      gap: m.spacing * 4,
    })
    .pipe(
      NativeMotion.springEnter({
        reducedMotion: t.reducedMotion,
        fromY: 12,
        fromScale: 0.98,
        stiffness: 340,
        damping: 28,
      }),
    )
    .children(
      h.view
        .style({
          flexDirection: 'row',
          alignItems: 'flex-start',
          justifyContent: 'space-between',
          gap: m.spacing * 3,
        })
        .children(
          h.view
            .style({ flex: 1, gap: m.spacing })
            .children(
              h.view
                .style({ flexDirection: 'row', alignItems: 'center', gap: m.spacing * 2 })
                .children(
                  icon(h, { icon: Flame, size: m.spacing * 6, color: t.accent }),
                  Typography.h2(h).children(
                    `${streak.consecutive} ${streak.consecutive === 1 ? 'session' : 'sessions'}`,
                  ),
                ),
              Typography.muted(h).children(
                tier.nextName === null
                  ? 'Top momentum tier unlocked'
                  : `${tier.remaining} more scheduled to unlock ${tier.nextName}`,
              ),
            ),
          badge(h, {
            variant: streak.consecutive >= 3 ? 'success-light' : 'secondary',
            label: tier.name,
          }),
        ),
      h.view.style({ gap: m.spacing * 1.5 }).children(
        h.view
          .style({
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
          })
          .children(
            Typography.small(h).children('Next short-session pass'),
            Typography.muted(h).children(`${streak.towardNext}/${streak.perToken}`),
          ),
        Progress.progress(h, {
          value: tokenProgress,
          label: `Short session progress: ${streak.towardNext} of ${streak.perToken}`,
        }),
      ),
      h.view.style({ gap: m.spacing * 2 }).children(
        h.view
          .style({
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
          })
          .children(
            Typography.small(h).children('Short-session bank'),
            Typography.muted(h).children(`${streak.tokens}/${streak.maxTokens} banked`),
          ),
        h.view.style({ flexDirection: 'row', gap: m.spacing * 2 }).children(
          tokenSlots.map((slot) => {
            const filled = slot < streak.tokens;
            return h.view
              .key(`token-slot-${slot}`)
              .style({
                flex: 1,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'center',
                gap: m.spacing,
                paddingVertical: m.spacing * 2,
                borderRadius: m.radiusControl,
                backgroundColor: filled ? t.selected : t.surface,
                borderWidth: m.hairline,
                borderColor: filled ? t.accent : t.line,
              })
              .children(
                icon(h, {
                  icon: Zap,
                  size: m.spacing * 3.5,
                  color: filled ? t.accentText : t.fgMuted,
                }),
                Typography.small(h).children(filled ? 'Ready' : `Pass ${slot + 1}`),
              );
          }),
        ),
      ),
      h.view
        .style({
          flexDirection: 'row',
          justifyContent: 'space-between',
          paddingTop: m.spacing * 2,
          borderTopWidth: m.hairline,
          borderTopColor: t.line,
        })
        .children(
          Typography.muted(h).children(`${streak.totalCompleted} total logged`),
          Typography.muted(h).children(`${totalMinutes} min trained`),
        ),
    );
}

function renderWeeklyRhythm<M>(
  h: ThemedH<M>,
  model: WorkoutModel.WorkoutModelState,
  derived: DerivedWorkoutView,
  mapMsg: (msg: WorkoutModel.WorkoutMessage) => M,
) {
  const t = h.reads.theme;
  const { streak, snapshot } = derived;
  const weekDays = Helpers.buildWeeklyRhythm(
    model.todayDate,
    streak.scheduledWeekdays,
    snapshot?.streak?.completedDatesJson,
  );
  const completedCount = weekDays.filter((d) => d.isCompleted).length;

  return h.view
    .style({
      backgroundColor: t.surface,
      borderRadius: m.radiusSurface,
      borderWidth: m.hairline,
      borderColor: t.line,
      paddingHorizontal: m.spacing * 4,
      paddingVertical: m.spacing * 3.5,
      gap: m.spacing * 3,
    })
    .children(
      h.view
        .style({
          flexDirection: 'row',
          alignItems: 'flex-start',
          justifyContent: 'space-between',
          gap: m.spacing * 2,
        })
        .children(
          h.view
            .style({ flex: 1, gap: m.spacing / 2 })
            .children(
              Typography.h4(h).children('Weekly rhythm'),
              Typography.muted(h).children('Tap days to set your scheduled training week'),
            ),
          badge(h, {
            variant: completedCount > 0 ? 'success-light' : 'outline',
            label: `${completedCount}/${streak.scheduledWeekdays.length} wk`,
          }),
        ),
      h.view.style({ flexDirection: 'row', flexWrap: 'wrap', gap: m.spacing * 1.5 }).children(
        weekDays.map((entry) => {
          const isActiveDay = entry.isCompleted || entry.isScheduled;
          return button(h, {
            label: entry.short,
            accessibleName: `${entry.short} ${entry.isScheduled ? 'scheduled' : 'rest'} day`,
            variant: isActiveDay ? 'outline' : 'ghost',
            size: 'sm',
            ...(isActiveDay ? { icon: Check } : {}),
            onPress: mapMsg(
              Message.ToggledScheduleWeekday({
                day: entry.day,
                currentDays: [...streak.scheduledWeekdays],
              }),
            ),
          }).key(`day-${entry.day}`);
        }),
      ),
    );
}

function renderMilestones<M>(h: ThemedH<M>, milestones: ReadonlyArray<Helpers.StreakMilestone>) {
  const t = h.reads.theme;
  const earnedCount = milestones.filter((item) => item.earned).length;

  return h.view.style({ gap: m.spacing * 2.5 }).children(
    h.view
      .style({
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
      })
      .children(
        Typography.h3(h).children('Milestones'),
        Typography.muted(h).children(`${earnedCount}/${milestones.length} unlocked`),
      ),
    h.view
      .style({
        backgroundColor: t.surface,
        borderRadius: m.radiusSurface,
        borderWidth: m.hairline,
        borderColor: t.line,
        overflow: 'hidden',
      })
      .children(
        milestones.map((item, index) =>
          h.view
            .key(item.id)
            .style({
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: m.spacing * 3,
              paddingHorizontal: m.spacing * 4,
              paddingVertical: m.spacing * 3,
              ...(index > 0 ? { borderTopWidth: m.hairline, borderTopColor: t.line } : {}),
            })
            .children(
              h.view
                .style({
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: m.spacing * 3,
                  flex: 1,
                })
                .children(
                  icon(h, {
                    icon: item.earned ? Trophy : Award,
                    size: m.spacing * 5,
                    color: item.earned ? t.accent : t.fgMuted,
                  }),
                  h.view
                    .style({ flex: 1, gap: m.spacing / 2 })
                    .children(
                      Typography.h4(h).children(item.title),
                      Typography.muted(h).children(item.detail),
                    ),
                ),
              badge(h, {
                variant: item.earned ? 'success-light' : 'outline',
                size: 'sm',
                label: item.earned ? 'Unlocked' : item.progressLabel,
              }),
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

  return h.view.style({ gap: m.spacing * 2.5 }).children(
    h.view
      .style({
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
      })
      .children(
        Typography.h3(h).children('Completed workouts'),
        Typography.muted(h).children(`${sessions.length} logged`),
      ),
    sessions.length === 0
      ? emptyState(h, {
          title: 'No completed sessions yet',
          description: 'Finish your workout on Today to ignite your streak.',
          action: button(h, {
            label: 'Go to Today',
            variant: 'secondary',
            size: 'sm',
            icon: Sparkles,
            onPress: mapMsg(Message.SwitchedView({ mode: 'today' })),
          }),
        })
      : h.view
          .style({
            backgroundColor: t.surface,
            borderRadius: m.radiusSurface,
            borderWidth: m.hairline,
            borderColor: t.line,
            overflow: 'hidden',
          })
          .children(
            sessions.map((session, index) =>
              h.view
                .key(session.id)
                .style({
                  paddingHorizontal: m.spacing * 4,
                  paddingVertical: m.spacing * 3,
                  gap: m.spacing,
                  ...(index > 0 ? { borderTopWidth: m.hairline, borderTopColor: t.line } : {}),
                })
                .children(
                  h.view
                    .style({
                      flexDirection: 'row',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: m.spacing * 2,
                    })
                    .children(
                      Typography.h4(h).prop('numberOfLines', 1).children(session.title),
                      badge(h, {
                        variant: session.shortened ? 'info' : 'success-light',
                        size: 'sm',
                        label: session.shortened ? 'Short pass' : `${session.durationMinutes}m`,
                      }),
                    ),
                  Typography.muted(h).children(
                    `${session.date} · ${Helpers.formatArchetypeLabel(session.archetype)}${session.exportedToHealth ? ' · Apple Health' : ''}`,
                  ),
                ),
            ),
          ),
  );
}

export function nativeStreakView<M>(
  h: ThemedH<M>,
  model: WorkoutModel.WorkoutModelState,
  derived: DerivedWorkoutView,
  mapMsg: (msg: WorkoutModel.WorkoutMessage) => M,
) {
  const { streak, snapshot } = derived;
  const sessions = snapshot?.sessions ?? [];
  let totalMinutes = 0;
  for (const session of sessions) {
    totalMinutes += session.durationMinutes;
  }
  const gearList = Helpers.buildGearDisplayList(snapshot?.equipment ?? []);
  const activeGearCount = gearList.filter((item) => item.count > 0).length;
  const milestones = Helpers.buildStreakMilestones({
    consecutive: streak.consecutive,
    totalCompleted: streak.totalCompleted,
    tokens: streak.tokens,
    healthAuthorized: model.healthStatus.authorized,
    activeGearCount,
  });

  const isWide = h.reads.theme.isWide === true;
  const content = h.scroll.style({ flex: 1 }).children(
    h.view
      .style({
        paddingHorizontal: isWide ? m.spacing * 7 : m.spacing * 5,
        paddingTop: m.spacing * 4,
        paddingBottom: m.spacing * 6,
        gap: m.spacing * 5,
      })
      .children(
        Typography.h1(h).children('Streak'),
        model.statusNotice !== null &&
          NativeAlert.alert(h, {
            tone: 'accent',
            size: 'sm',
            description: model.statusNotice,
          }),
        isWide
          ? h.view
              .style({ flexDirection: 'row', alignItems: 'flex-start', gap: m.spacing * 5 })
              .children(
                h.view
                  .style({ flex: 1, gap: m.spacing * 4 })
                  .children(
                    renderMomentumCard(h, derived, totalMinutes),
                    renderWeeklyRhythm(h, model, derived, mapMsg),
                  ),
                h.view
                  .style({ flex: 1, gap: m.spacing * 4 })
                  .children(
                    renderMilestones(h, milestones),
                    renderSessionHistory(h, derived, mapMsg),
                  ),
              )
          : h.view
              .style({ gap: m.spacing * 5 })
              .children(
                renderMomentumCard(h, derived, totalMinutes),
                renderWeeklyRhythm(h, model, derived, mapMsg),
                renderMilestones(h, milestones),
                renderSessionHistory(h, derived, mapMsg),
              ),
      ),
  );

  return screen(h).children(
    Workspace.workspace(h, {
      name: 'Fond',
      destinations: Nav.nativeDestinations('streak', mapMsg),
      quickAction: Nav.nativeQuickAction(model.quickActionsOpen, mapMsg),
      content,
    }),
  );
}
