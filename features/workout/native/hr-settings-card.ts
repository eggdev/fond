import * as WorkoutModel from '@features/workout/model/workout';
import type { DerivedWorkoutView } from '@features/workout/model/workout-derive';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import { badge } from '@repo/design-system/ui/native/badge';
import { button } from '@repo/design-system/ui/native/button';
import { icon } from '@repo/design-system/ui/native/icon';
import { iconButton } from '@repo/design-system/ui/native/icon-button';
import { switchControl } from '@repo/design-system/ui/native/switch';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import * as Typography from '@repo/design-system/ui/native/typography';
import type { HeartRateSplitModel } from '@repo/workout/types/heart-rate';
import { Check, HeartPulse, Minus, Plus } from 'lucide';

const { Message } = WorkoutModel;
const { nativeMetrics: m } = NativeTokens;

const SPLIT_OPTIONS: ReadonlyArray<{ readonly id: HeartRateSplitModel; readonly label: string }> = [
  { id: 'hybrid', label: 'Hybrid' },
  { id: 'cardio_first', label: 'Cardio-first' },
  { id: 'strength_first', label: 'Strength-first' },
];

export function nativeHeartRateSettingsCard<M>(
  h: ThemedH<M>,
  model: WorkoutModel.WorkoutModelState,
  derived: DerivedWorkoutView,
  mapMsg: (msg: WorkoutModel.WorkoutMessage) => M,
) {
  const t = h.reads.theme;
  const { goals } = model;
  const { hrProfile, hrZones } = derived;
  const effectiveRhr = hrProfile.restingHrBpm;
  const effectiveMax = hrProfile.maxHrBpm;

  return h.view
    .style({
      backgroundColor: t.surface,
      borderRadius: m.radiusSurface,
      borderWidth: m.hairline,
      borderColor: t.line,
      paddingHorizontal: m.spacing * 4,
      paddingVertical: m.spacing * 4,
      gap: m.spacing * 3,
    })
    .children(
      h.view
        .style({ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' })
        .children(
          h.view
            .style({ flexDirection: 'row', alignItems: 'center', gap: m.spacing * 2 })
            .children(
              icon(h, { icon: HeartPulse, size: m.spacing * 5, color: t.accent }),
              Typography.h3(h).children('Heart Rate Zones'),
            ),
          badge(h, {
            variant: 'outline',
            label: `RHR ${effectiveRhr} · Max ${effectiveMax}`,
          }),
        ),
      Typography.muted(h).children(
        `Karvonen % HRR (${hrProfile.restingHrSource} RHR · ${hrProfile.maxHrSource} max HR)`,
      ),
      h.view.style({ gap: m.spacing * 2 }).children(
        h.view
          .style({ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' })
          .children(
            Typography.h4(h).children(`Age: ${goals.ageYears}`),
            h.view.style({ flexDirection: 'row', gap: m.spacing * 1.5 }).children(
              iconButton(h, {
                ariaLabel: 'Decrease age',
                variant: 'outline',
                size: 'sm',
                onPress: mapMsg(
                  Message.UpdatedGoals({
                    goals: { ...goals, ageYears: Math.max(16, goals.ageYears - 1) },
                  }),
                ),
              }).children(icon(h, { icon: Minus, size: m.spacing * 4, color: t.fg })),
              iconButton(h, {
                ariaLabel: 'Increase age',
                variant: 'outline',
                size: 'sm',
                onPress: mapMsg(
                  Message.UpdatedGoals({
                    goals: { ...goals, ageYears: Math.min(95, goals.ageYears + 1) },
                  }),
                ),
              }).children(icon(h, { icon: Plus, size: m.spacing * 4, color: t.fg })),
            ),
          ),
        h.view
          .style({ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' })
          .children(
            Typography.h4(h).children(`Resting HR: ${effectiveRhr} bpm`),
            h.view
              .style({ flexDirection: 'row', alignItems: 'center', gap: m.spacing * 1.5 })
              .children(
                goals.manualRestingHrBpm !== null &&
                  button(h, {
                    label: 'Auto',
                    accessibleName: 'Reset resting heart rate to Apple Health',
                    variant: 'ghost',
                    size: 'sm',
                    onPress: mapMsg(
                      Message.UpdatedGoals({
                        goals: { ...goals, manualRestingHrBpm: null },
                        notice: 'Resting HR reset to Apple Health baseline.',
                      }),
                    ),
                  }),
                iconButton(h, {
                  ariaLabel: 'Decrease resting heart rate',
                  variant: 'outline',
                  size: 'sm',
                  onPress: mapMsg(
                    Message.UpdatedGoals({
                      goals: { ...goals, manualRestingHrBpm: Math.max(35, effectiveRhr - 2) },
                    }),
                  ),
                }).children(icon(h, { icon: Minus, size: m.spacing * 4, color: t.fg })),
                iconButton(h, {
                  ariaLabel: 'Increase resting heart rate',
                  variant: 'outline',
                  size: 'sm',
                  onPress: mapMsg(
                    Message.UpdatedGoals({
                      goals: { ...goals, manualRestingHrBpm: Math.min(115, effectiveRhr + 2) },
                    }),
                  ),
                }).children(icon(h, { icon: Plus, size: m.spacing * 4, color: t.fg })),
              ),
          ),
      ),
      h.view.style({ gap: m.spacing * 1.5 }).children(
        Typography.h4(h).children('Weekly HR split'),
        h.view.style({ flexDirection: 'row', flexWrap: 'wrap', gap: m.spacing * 1.5 }).children(
          SPLIT_OPTIONS.map((item) => {
            const selected = goals.hrSplitModel === item.id;
            return button(h, {
              label: item.label,
              variant: selected ? 'outline' : 'ghost',
              size: 'sm',
              ...(selected ? { icon: Check } : {}),
              onPress: mapMsg(
                Message.UpdatedGoals({
                  goals: { ...goals, hrSplitModel: item.id },
                  notice: `Weekly HR balance set to ${item.label}.`,
                }),
              ),
            }).key(`hr-split-${item.id}`);
          }),
        ),
      ),
      h.view.style({ gap: m.spacing }).children(
        switchControl(h, {
          label: 'Auto-adapt from HRV & resting HR',
          checked: goals.hrAutoAdapt,
          onToggle: (checked) =>
            mapMsg(
              Message.UpdatedGoals({
                goals: { ...goals, hrAutoAdapt: checked },
              }),
            ),
        }),
        Typography.muted(h).children(
          'Dial hard days to Zone 2 or Zone 1 recovery when readiness drops.',
        ),
      ),
      h.view.style({ gap: m.spacing * 1.5 }).children(
        hrZones.map((band) =>
          h.view
            .key(`native-z-${band.zone}`)
            .style({
              flexDirection: 'row',
              justifyContent: 'space-between',
              alignItems: 'center',
              paddingVertical: m.spacing * 1.5,
              borderTopWidth: m.hairline,
              borderTopColor: t.line,
            })
            .children(
              Typography.h4(h).children(band.shortLabel),
              Typography.muted(h).children(`${band.minBpm}-${band.maxBpm} bpm`),
            ),
        ),
      ),
    );
}
