import * as WorkoutModel from '@features/workout/model/workout';
import type { DerivedWorkoutView } from '@features/workout/model/workout-derive';
import * as Helpers from '@features/workout/model/workout-helpers';
import { webHeartRateSettingsCard } from '@features/workout/web/hr-settings-card';
import * as WebAlert from '@repo/design-system/ui/web/alert';
import { badge } from '@repo/design-system/ui/web/badge';
import { button } from '@repo/design-system/ui/web/button';
import * as WebCard from '@repo/design-system/ui/web/card';
import { emptyState } from '@repo/design-system/ui/web/empty-state';
import { icon } from '@repo/design-system/ui/web/icon';
import { iconButton } from '@repo/design-system/ui/web/icon-button';
import { sectionHeader } from '@repo/design-system/ui/web/section-header';
import { separator } from '@repo/design-system/ui/web/separator';
import { switchControl } from '@repo/design-system/ui/web/switch';
import * as Typography from '@repo/design-system/ui/web/typography';
import * as Workspace from '@repo/design-system/ui/web/workspace';
import type { Html } from 'effect/ui/html';
import { ArrowLeft, HeartPulse, Minus, Plus } from 'lucide';

const { Message } = WorkoutModel;

export function gearView<M>(
  h: Html.H<M>,
  model: WorkoutModel.WorkoutModelState,
  derived: DerivedWorkoutView,
  mapMsg: (msg: WorkoutModel.WorkoutMessage) => M,
) {
  const { snapshot, streak } = derived;
  const equipmentMap = Helpers.equipmentFromRecords(snapshot?.equipment ?? []);
  const sessions = snapshot?.sessions ?? [];

  return h.div.class('@container w-full min-w-0').children(
    Workspace.collection(h, {
      title: 'Gear & streak',
      action: button(h, {
        label: 'Back to Today',
        variant: 'secondary',
        icon: ArrowLeft,
        onPress: mapMsg(Message.SwitchedView({ mode: 'today' })),
      }),
      children: h.div.class('flex min-w-0 flex-col gap-6 pt-4').children(
        model.errorMessage !== null &&
          WebAlert.alert(h, {
            variant: 'destructive',
            size: 'sm',
            description: model.errorMessage,
          }),
        model.statusNotice !== null &&
          WebAlert.alert(h, {
            tone: 'accent',
            size: 'sm',
            description: model.statusNotice,
          }),
        WebCard.card(h, { flat: true, className: 'w-full' }).children(
          WebCard.cardHeader(h).children(
            Typography.h2(h).children('Earned short sessions & streak'),
            WebCard.cardDescription(h).children(
              'Complete 3 consecutive scheduled workouts to earn 1 short low-energy session (up to 3 banked).',
            ),
          ),
          WebCard.cardContent(h).children(
            h.div.class('flex flex-col gap-4').children(
              h.div.class('flex flex-wrap items-center gap-2').children(
                badge(h, {
                  variant: streak.tokens > 0 ? 'success-light' : 'outline',
                  label: `${streak.tokens}/${streak.maxTokens} short sessions banked`,
                  className: 'tabular-nums',
                }),
                badge(h, {
                  variant: 'secondary',
                  label: `${streak.consecutive} consecutive scheduled`,
                  className: 'tabular-nums',
                }),
                badge(h, {
                  variant: 'outline',
                  label: `${streak.totalCompleted} total logged`,
                  className: 'tabular-nums',
                }),
              ),
              h.div.class('flex flex-wrap items-center gap-3').children(
                button(h, {
                  label: 'Log Apple Health active day',
                  variant: 'primary',
                  icon: HeartPulse,
                  onPress: mapMsg(Message.ClickedHealthActiveDay()),
                }),
              ),
            ),
          ),
        ),
        webHeartRateSettingsCard(h, model, derived, mapMsg),
        sectionHeader(h, {
          title: 'Household gear',
          description:
            'Entered once for everyone in the household. Every daily workout uses this list.',
        }),
        h.div.class('grid grid-cols-1 gap-3 @3xl:grid-cols-2').children(
          Helpers.GEAR_CATALOG.map((gear) => {
            const spec = equipmentMap[gear.item];
            const count = spec?.count ?? 0;
            const enabled = count > 0;
            const weights = spec?.weightsLb ?? gear.defaultWeightsLb;
            const weightsJson = JSON.stringify(weights);
            const note = spec?.note ?? gear.defaultNote;

            return WebCard.card(h, { flat: true, size: 'sm', className: 'w-full' })
              .key(gear.item)
              .children(
                WebCard.cardContent(h, { size: 'sm' }).children(
                  h.div.class('flex flex-wrap items-center justify-between gap-3').children(
                    h.div.class('flex flex-col gap-1').children(
                      switchControl(h, {
                        label: gear.label,
                        checked: enabled,
                        onToggle: (checked) =>
                          mapMsg(
                            Message.UpdatedEquipment({
                              item: gear.item,
                              count: checked ? Math.max(1, gear.defaultCount) : 0,
                              weightsJson,
                              note,
                            }),
                          ),
                      }),
                      Typography.muted(h).children(
                        weights.length > 0 ? `${note} · ${weights.join(', ')} lb` : note,
                      ),
                    ),
                    enabled &&
                      h.div.class('flex items-center gap-2').children(
                        iconButton(h, {
                          ariaLabel: `Decrease ${gear.label}`,
                          variant: 'outline',
                          size: 'sm',
                          onPress: mapMsg(
                            Message.UpdatedEquipment({
                              item: gear.item,
                              count: Math.max(0, count - 1),
                              weightsJson,
                              note,
                            }),
                          ),
                        }).children(icon(h, { icon: Minus, size: 16 })),
                        Typography.small(h, { className: 'tabular-nums' }).children(String(count)),
                        iconButton(h, {
                          ariaLabel: `Increase ${gear.label}`,
                          variant: 'outline',
                          size: 'sm',
                          onPress: mapMsg(
                            Message.UpdatedEquipment({
                              item: gear.item,
                              count: count + 1,
                              weightsJson,
                              note,
                            }),
                          ),
                        }).children(icon(h, { icon: Plus, size: 16 })),
                      ),
                  ),
                ),
              );
          }),
        ),
        separator(h),
        sectionHeader(h, {
          title: 'Completed workouts',
          description: `${sessions.length} ${sessions.length === 1 ? 'session' : 'sessions'} logged`,
        }),
        sessions.length === 0
          ? emptyState(h, {
              title: 'No completed sessions yet',
              description: 'Finish a workout from Today to start your streak.',
            })
          : h.div.class('grid grid-cols-1 gap-3 @3xl:grid-cols-2').children(
              sessions.map((session) =>
                WebCard.card(h, { flat: true, size: 'sm', className: 'w-full' })
                  .key(session.id)
                  .children(
                    WebCard.cardContent(h, { size: 'sm' }).children(
                      h.div
                        .class('flex flex-wrap items-center justify-between gap-2 pt-4')
                        .children(
                          h.div
                            .class('flex flex-col gap-1')
                            .children(
                              Typography.h3(h).children(session.title),
                              Typography.muted(h).children(
                                `${session.date} · ${Helpers.formatArchetypeLabel(session.archetype)} · ${session.durationMinutes} min`,
                              ),
                            ),
                          h.div.class('flex items-center gap-2').children(
                            session.shortened &&
                              badge(h, { variant: 'info', size: 'sm', label: 'Shortened' }),
                            badge(h, {
                              variant: 'success-light',
                              size: 'sm',
                              label: 'Completed',
                            }),
                          ),
                        ),
                    ),
                  ),
              ),
            ),
      ),
    }),
  );
}
