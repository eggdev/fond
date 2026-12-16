import * as WorkoutModel from '@features/workout/model/workout';
import type { DerivedWorkoutView } from '@features/workout/model/workout-derive';
import * as Helpers from '@features/workout/model/workout-helpers';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import * as NativeAlert from '@repo/design-system/ui/native/alert';
import { badge } from '@repo/design-system/ui/native/badge';
import { button } from '@repo/design-system/ui/native/button';
import * as NativeCard from '@repo/design-system/ui/native/card';
import { emptyState } from '@repo/design-system/ui/native/empty-state';
import { screen } from '@repo/design-system/ui/native/screen';
import { switchControl } from '@repo/design-system/ui/native/switch';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import * as Typography from '@repo/design-system/ui/native/typography';
import * as Workspace from '@repo/design-system/ui/native/workspace';
import { ArrowLeft, HeartPulse } from 'lucide';

const { Message } = WorkoutModel;
const { nativeMetrics: m } = NativeTokens;

export function nativeGearView<M>(
  h: ThemedH<M>,
  model: WorkoutModel.WorkoutModelState,
  derived: DerivedWorkoutView,
  mapMsg: (msg: WorkoutModel.WorkoutMessage) => M,
) {
  const { snapshot, streak } = derived;
  const equipmentMap = Helpers.equipmentFromRecords(snapshot?.equipment ?? []);
  const sessions = snapshot?.sessions ?? [];

  return screen(h).children(
    Workspace.collection(h, {
      title: 'Gear & streak',
      action: button(h, {
        label: 'Back to Today',
        variant: 'secondary',
        icon: ArrowLeft,
        onPress: mapMsg(Message.SwitchedView({ mode: 'today' })),
      }),
      children: h.scroll.children(
        h.view.style({ padding: m.spacing * 4, gap: m.spacing * 4 }).children(
          model.statusNotice !== null &&
            NativeAlert.alert(h, {
              tone: 'accent',
              size: 'sm',
              description: model.statusNotice,
            }),
          NativeCard.card(h).children(
            NativeCard.cardHeader(h).children(
              NativeCard.cardTitle(h).children('Earned short sessions & streak'),
              NativeCard.cardDescription(h).children(
                'Complete 3 consecutive scheduled workouts to earn 1 short session.',
              ),
            ),
            NativeCard.cardContent(h).children(
              h.view.style({ gap: m.spacing * 3 }).children(
                h.view
                  .style({ flexDirection: 'row', flexWrap: 'wrap', gap: m.spacing * 2 })
                  .children(
                    badge(h, {
                      variant: streak.tokens > 0 ? 'success-light' : 'outline',
                      label: `${streak.tokens}/${streak.maxTokens} short sessions banked`,
                    }),
                    badge(h, {
                      variant: 'secondary',
                      label: `${streak.consecutive} consecutive`,
                    }),
                  ),
                button(h, {
                  label: 'Log Apple Health active day',
                  variant: 'primary',
                  icon: HeartPulse,
                  onPress: mapMsg(Message.ClickedHealthActiveDay()),
                }),
              ),
            ),
          ),
          Typography.h3(h).children('Household gear'),
          ...Helpers.GEAR_CATALOG.map((gear) => {
            const spec = equipmentMap[gear.item];
            const count = spec?.count ?? 0;
            const enabled = count > 0;
            const weights = spec?.weightsLb ?? gear.defaultWeightsLb;
            const weightsJson = JSON.stringify(weights);
            const note = spec?.note ?? gear.defaultNote;
            return NativeCard.card(h, { size: 'sm' })
              .key(gear.item)
              .children(
                NativeCard.cardContent(h, { size: 'sm' }).children(
                  h.view.style({ gap: m.spacing }).children(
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
                    Typography.muted(h).children(note),
                  ),
                ),
              );
          }),
          Typography.h3(h).children('Completed workouts'),
          sessions.length === 0
            ? emptyState(h, {
                title: 'No completed sessions yet',
                description: 'Finish a workout from Today to start your streak.',
              })
            : h.view.style({ gap: m.spacing * 2 }).children(
                sessions.map((session) =>
                  NativeCard.card(h, { size: 'sm' })
                    .key(session.id)
                    .children(
                      NativeCard.cardContent(h, { size: 'sm' }).children(
                        h.view
                          .style({ gap: m.spacing })
                          .children(
                            Typography.h4(h).children(session.title),
                            Typography.muted(h).children(
                              `${session.date} · ${Helpers.formatArchetypeLabel(session.archetype)} · ${session.durationMinutes} min`,
                            ),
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
