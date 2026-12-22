import * as WorkoutModel from '@features/workout/model/workout';
import type { DerivedWorkoutView } from '@features/workout/model/workout-derive';
import { badge } from '@repo/design-system/ui/web/badge';
import { button } from '@repo/design-system/ui/web/button';
import * as WebCard from '@repo/design-system/ui/web/card';
import { icon } from '@repo/design-system/ui/web/icon';
import { iconButton } from '@repo/design-system/ui/web/icon-button';
import { switchControl } from '@repo/design-system/ui/web/switch';
import * as Typography from '@repo/design-system/ui/web/typography';
import type { HeartRateSplitModel } from '@repo/workout/types/heart-rate';
import type { Html } from 'effect/ui/html';
import { Check, HeartPulse, Minus, Plus } from 'lucide';

const { Message } = WorkoutModel;

const SPLIT_MODELS: ReadonlyArray<{
  readonly id: HeartRateSplitModel;
  readonly label: string;
  readonly detail: string;
}> = [
  { id: 'hybrid', label: 'Hybrid', detail: '2-3x strength · 2x Zone 2 · 1x Z4-5' },
  { id: 'cardio_first', label: 'Cardio-first', detail: '3x Zone 2 · 1x Z4-5 · 1x strength' },
  { id: 'strength_first', label: 'Strength-first', detail: '3x strength · 2x Zone 2' },
];

export function webHeartRateSettingsCard<M>(
  h: Html.H<M>,
  model: WorkoutModel.WorkoutModelState,
  derived: DerivedWorkoutView,
  mapMsg: (msg: WorkoutModel.WorkoutMessage) => M,
) {
  const { goals } = model;
  const { hrProfile, hrZones } = derived;
  const effectiveRhr = hrProfile.restingHrBpm;
  const effectiveMax = hrProfile.maxHrBpm;

  return WebCard.card(h, { flat: true }).children(
    WebCard.cardHeader(h).children(
      h.div.class('flex flex-wrap items-center justify-between gap-2').children(
        h.div
          .class('flex items-center gap-2')
          .children(
            icon(h, { icon: HeartPulse, size: 18 }),
            WebCard.cardTitle(h).children('Heart Rate Zones (Karvonen % HRR)'),
          ),
        badge(h, {
          variant: 'secondary',
          size: 'sm',
          label: `RHR ${effectiveRhr} · Max ${effectiveMax} bpm`,
        }),
      ),
      WebCard.cardDescription(h).children(
        `Tanaka/observed max HR (${hrProfile.maxHrSource}) + resting HR (${hrProfile.restingHrSource}) calibrate your Zone 1-5 BPM targets.`,
      ),
    ),
    WebCard.cardContent(h).children(
      h.div.class('flex flex-col gap-5').children(
        h.div.class('grid grid-cols-1 gap-3 @xl:grid-cols-3').children(
          h.div
            .class('flex items-center justify-between rounded-control border border-line px-3 py-2')
            .children(
              h.div
                .class('flex flex-col')
                .children(
                  Typography.small(h).children('Age'),
                  Typography.muted(h).children(`${goals.ageYears} yrs`),
                ),
              h.div.class('flex items-center gap-1.5').children(
                iconButton(h, {
                  ariaLabel: 'Decrease age',
                  variant: 'outline',
                  size: 'xl',
                  onPress: mapMsg(
                    Message.UpdatedGoals({
                      goals: { ...goals, ageYears: Math.max(16, goals.ageYears - 1) },
                    }),
                  ),
                }).children(icon(h, { icon: Minus, size: 14 })),
                iconButton(h, {
                  ariaLabel: 'Increase age',
                  variant: 'outline',
                  size: 'xl',
                  onPress: mapMsg(
                    Message.UpdatedGoals({
                      goals: { ...goals, ageYears: Math.min(95, goals.ageYears + 1) },
                    }),
                  ),
                }).children(icon(h, { icon: Plus, size: 14 })),
              ),
            ),
          h.div
            .class('flex items-center justify-between rounded-control border border-line px-3 py-2')
            .children(
              h.div
                .class('flex flex-col')
                .children(
                  Typography.small(h).children('Resting HR'),
                  Typography.muted(h).children(`${effectiveRhr} bpm`),
                ),
              h.div.class('flex items-center gap-1.5').children(
                iconButton(h, {
                  ariaLabel: 'Decrease resting heart rate',
                  variant: 'outline',
                  size: 'xl',
                  onPress: mapMsg(
                    Message.UpdatedGoals({
                      goals: { ...goals, manualRestingHrBpm: Math.max(35, effectiveRhr - 2) },
                    }),
                  ),
                }).children(icon(h, { icon: Minus, size: 14 })),
                iconButton(h, {
                  ariaLabel: 'Increase resting heart rate',
                  variant: 'outline',
                  size: 'xl',
                  onPress: mapMsg(
                    Message.UpdatedGoals({
                      goals: { ...goals, manualRestingHrBpm: Math.min(115, effectiveRhr + 2) },
                    }),
                  ),
                }).children(icon(h, { icon: Plus, size: 14 })),
              ),
            ),
          h.div
            .class('flex items-center justify-between rounded-control border border-line px-3 py-2')
            .children(
              h.div
                .class('flex flex-col')
                .children(
                  Typography.small(h).children('Max HR'),
                  Typography.muted(h).children(`${effectiveMax} bpm`),
                ),
              h.div.class('flex items-center gap-1.5').children(
                iconButton(h, {
                  ariaLabel: 'Decrease max heart rate',
                  variant: 'outline',
                  size: 'xl',
                  onPress: mapMsg(
                    Message.UpdatedGoals({
                      goals: { ...goals, manualMaxHrBpm: Math.max(130, effectiveMax - 2) },
                    }),
                  ),
                }).children(icon(h, { icon: Minus, size: 14 })),
                iconButton(h, {
                  ariaLabel: 'Increase max heart rate',
                  variant: 'outline',
                  size: 'xl',
                  onPress: mapMsg(
                    Message.UpdatedGoals({
                      goals: { ...goals, manualMaxHrBpm: Math.min(225, effectiveMax + 2) },
                    }),
                  ),
                }).children(icon(h, { icon: Plus, size: 14 })),
              ),
            ),
        ),
        h.div.class('flex flex-col gap-2').children(
          Typography.small(h).children('Weekly training balance'),
          h.div.class('flex flex-wrap gap-x-2 gap-y-3').children(
            SPLIT_MODELS.map((item) => {
              const selected = goals.hrSplitModel === item.id;
              return button(h, {
                label: item.label,
                variant: selected ? 'secondary' : 'outline',
                size: 'sm',
                ...(selected ? { icon: Check } : {}),
                onPress: mapMsg(
                  Message.UpdatedGoals({
                    goals: { ...goals, hrSplitModel: item.id },
                    notice: `Weekly HR balance set to ${item.label} (${item.detail}).`,
                  }),
                ),
              })
                .attr('aria-pressed', selected ? 'true' : 'false')
                .key(item.id);
            }),
          ),
        ),
        h.div.class('flex flex-col gap-1').children(
          switchControl(h, {
            label: 'Auto-adapt from daily HRV & resting HR',
            checked: goals.hrAutoAdapt,
            onToggle: (checked) =>
              mapMsg(
                Message.UpdatedGoals({
                  goals: { ...goals, hrAutoAdapt: checked },
                }),
              ),
          }),
          Typography.muted(h).children(
            'Automatically shifts hard days to Zone 2 or Zone 1 recovery when readiness drops.',
          ),
        ),
        h.div.class('grid grid-cols-1 gap-2 @xl:grid-cols-5').children(
          hrZones.map((band) =>
            h.div
              .key(`z-${band.zone}`)
              .class('flex flex-col gap-0.5 rounded-control border border-line bg-surface p-2.5')
              .children(
                Typography.small(h).children(band.shortLabel),
                Typography.h4(h).children(`${band.minBpm}-${band.maxBpm}`),
                Typography.muted(h).children('bpm'),
              ),
          ),
        ),
      ),
    ),
  );
}
