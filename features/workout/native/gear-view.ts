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
import { Dumbbell, HeartPulse, SlidersHorizontal } from 'lucide';

const { Message } = WorkoutModel;
const { nativeMetrics: m } = NativeTokens;

export function nativeGearView<M>(
  h: ThemedH<M>,
  model: WorkoutModel.WorkoutModelState,
  derived: DerivedWorkoutView,
  mapMsg: (msg: WorkoutModel.WorkoutMessage) => M,
) {
  const t = h.reads.theme;
  const { snapshot, streak } = derived;
  const equipmentMap = Helpers.equipmentFromRecords(snapshot?.equipment ?? []);
  const sessions = snapshot?.sessions ?? [];

  const content = h.scroll.style({ flex: 1 }).children(
    h.view
      .style({
        paddingHorizontal: m.spacing * 5,
        paddingTop: m.spacing * 4,
        paddingBottom: m.spacing * 6,
        gap: m.spacing * 5,
      })
      .children(
        Typography.h1(h).children('Gear & streak'),
        model.statusNotice !== null &&
          NativeAlert.alert(h, {
            tone: 'accent',
            size: 'sm',
            description: model.statusNotice,
          }),
        NativeCard.card(h).children(
          NativeCard.cardHeader(h).children(
            NativeCard.cardTitle(h).children('Short sessions & streak'),
            NativeCard.cardDescription(h).children(
              '3 consecutive scheduled workouts earn 1 low-energy short session (max 3).',
            ),
          ),
          NativeCard.cardContent(h).children(
            h.view.style({ gap: m.spacing * 3 }).children(
              h.view.style({ flexDirection: 'row', flexWrap: 'wrap', gap: m.spacing * 2 }).children(
                badge(h, {
                  variant: streak.tokens > 0 ? 'success-light' : 'outline',
                  label: `${streak.tokens}/${streak.maxTokens} short sessions`,
                }),
                badge(h, {
                  variant: 'secondary',
                  label: `${streak.consecutive} consecutive`,
                }),
              ),
              button(h, {
                label: 'Log Apple Health active day',
                variant: 'secondary',
                icon: HeartPulse,
                onPress: mapMsg(Message.ClickedHealthActiveDay()),
              }),
            ),
          ),
        ),
        h.view.style({ gap: m.spacing * 2 }).children(
          Typography.h3(h).children('Household gear'),
          h.view
            .style({
              backgroundColor: t.surface,
              borderRadius: m.radiusSurface,
              borderWidth: m.hairline,
              borderColor: t.line,
              overflow: 'hidden',
            })
            .children(
              Helpers.GEAR_CATALOG.map((gear, index) => {
                const spec = equipmentMap[gear.item];
                const count = spec?.count ?? 0;
                const enabled = count > 0;
                const weights = spec?.weightsLb ?? gear.defaultWeightsLb;
                const weightsJson = JSON.stringify(weights);
                const note = spec?.note ?? gear.defaultNote;
                return h.view
                  .key(gear.item)
                  .style({
                    paddingHorizontal: m.spacing * 4,
                    paddingVertical: m.spacing * 3,
                    gap: m.spacing / 2,
                    ...(index > 0 ? { borderTopWidth: m.hairline, borderTopColor: t.line } : {}),
                  })
                  .children(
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
                  );
              }),
            ),
        ),
        h.view.style({ gap: m.spacing * 2 }).children(
          Typography.h3(h).children('Completed workouts'),
          sessions.length === 0
            ? emptyState(h, {
                title: 'No completed sessions yet',
                description: 'Finish a workout from Today to start your streak.',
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
                        gap: m.spacing / 2,
                        ...(index > 0
                          ? { borderTopWidth: m.hairline, borderTopColor: t.line }
                          : {}),
                      })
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
  );

  return screen(h).children(
    Workspace.workspace(h, {
      name: 'Fond',
      destinations: [
        {
          label: 'Today',
          icon: Dumbbell,
          active: false,
          onPress: mapMsg(Message.SwitchedView({ mode: 'today' })),
        },
        {
          label: 'Gear & streak',
          icon: SlidersHorizontal,
          active: true,
          onPress: mapMsg(Message.SwitchedView({ mode: 'gear' })),
        },
      ],
      content,
    }),
  );
}
