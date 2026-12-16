import * as Messages from '@features/fond/model/fond-messages';
import type { FondMessageType, FondModelType } from '@features/fond/model/fond-messages';
import type { FondViewState } from '@features/fond/model/pantry-state';
import * as TodayState from '@features/fond/model/today-state';
import type { ResolvedDayVitals, TodayTargets } from '@features/fond/model/today-state';
import * as WebAlert from '@repo/design-system/ui/web/alert';
import { badge } from '@repo/design-system/ui/web/badge';
import { button } from '@repo/design-system/ui/web/button';
import * as WebCard from '@repo/design-system/ui/web/card';
import { icon } from '@repo/design-system/ui/web/icon';
import { progress } from '@repo/design-system/ui/web/progress';
import { sectionHeader } from '@repo/design-system/ui/web/section-header';
import { sparklineChart } from '@repo/design-system/ui/web/sparkline-chart';
import * as Typography from '@repo/design-system/ui/web/typography';
import type { Html } from 'effect/ui/html';
import { Check, CircleAlert, Droplets, Footprints, Moon, Plus, Scale } from 'lucide';

type FondH = Html.H<FondMessageType>;

const WATER_GOAL_OZ = 96;

function vitalHeader(h: FondH, title: string, valueLabel: string, iconNode: typeof Scale) {
  return h.div
    .class('flex items-center justify-between gap-2')
    .children(
      h.div
        .class('flex items-center gap-1.5 text-caption text-fg-muted')
        .children(icon(h, { icon: iconNode, size: 14 }), h.span.children(title)),
      h.span.class('text-title font-medium text-fg tabular-nums').children(valueLabel),
    );
}

export function todayVitalsSection(
  h: FondH,
  model: FondModelType,
  state: FondViewState,
  vitals: ResolvedDayVitals,
  targets: TodayTargets,
) {
  const sparkPoints = TodayState.buildWeightSparkline({
    userId: state.userId,
    selectedDate: state.selectedDate,
    personalVitals: state.personalVitals,
    checkins: state.checkins,
    activeProfileId: state.activeProfileId,
    weightUnit: model.weightUnit,
  });
  const weightLabel = TodayState.formatWeightForUnit(vitals.weightLb, model.weightUnit);
  const stepsCount = vitals.steps ?? 0;
  const stepsText = vitals.steps === null ? 'Not logged' : stepsCount.toLocaleString('en-US');
  const sleepText =
    vitals.sleepHours === null ? 'Not logged' : `${vitals.sleepHours.toFixed(1)} hrs`;
  const sleepMeta =
    vitals.restingHrBpm !== null || vitals.hrvMs !== null
      ? [
          vitals.restingHrBpm === null ? null : `RHR ${vitals.restingHrBpm} bpm`,
          vitals.hrvMs === null ? null : `HRV ${vitals.hrvMs} ms`,
        ]
          .filter((part): part is string => part !== null)
          .join(' · ')
      : 'Recovery & rest';
  const waterOz = vitals.waterOz ?? 0;
  const waterLabel = vitals.waterOz === null ? '0 oz' : `${Math.round(waterOz)} oz`;

  return WebCard.card(h, { size: 'sm' }).children(
    h.div.class('flex flex-col gap-3').children(
      h.div.class('flex flex-wrap items-center justify-between gap-2').children(
        sectionHeader(h, {
          size: 'sm',
          title: 'Daily vitals',
          description: vitals.isPrivateRecord
            ? 'Private to your account.'
            : 'Sign in to sync vitals privately across devices.',
        }),
        h.div.class('flex flex-wrap items-center gap-2').children(
          badge(h, { label: 'Private to self', dot: true, variant: 'secondary', size: 'sm' }),
          model.healthAvailable &&
            button(h, {
              label: 'Sync Health',
              variant: 'secondary',
              size: 'sm',
              loading: model.syncingHealth,
              loadingLabel: 'Syncing',
              onPress: Messages.FondMessage.RequestedHealthSync({
                requestAccess: !model.healthAuthorized,
              }),
            }),
          button(h, {
            label: 'Log vitals',
            variant: 'secondary',
            size: 'sm',
            onPress: Messages.FondMessage.OpenedVitalsModal(),
          }),
        ),
      ),
      model.biometricsError !== null &&
        WebAlert.alert(h, {
          variant: 'destructive',
          size: 'sm',
          icon: CircleAlert,
          title: 'Could not update vitals',
          description: model.biometricsError,
        }),
      model.biometricsSaved !== null &&
        WebAlert.alert(h, {
          tone: 'accent',
          size: 'sm',
          icon: Check,
          title: 'Saved',
          description: model.biometricsSaved,
        }),
      h.div.class('grid grid-cols-1 gap-3 @md:grid-cols-2').children(
        h.div
          .class('flex flex-col gap-2 rounded-control border border-line bg-surface-raised p-3')
          .children(
            vitalHeader(h, 'Weight', weightLabel, Scale),
            sparkPoints.length > 0
              ? sparklineChart(h, {
                  title: '7-day weight',
                  kind: 'area',
                  data: sparkPoints,
                  height: 44,
                  color: '#c2410c',
                  endDot: true,
                  valueLabel: weightLabel,
                })
              : Typography.muted(h).children('Log morning weigh-ins to track your 7-day trend.'),
          ),
        h.div
          .class(
            'flex flex-col justify-between gap-2 rounded-control border border-line bg-surface-raised p-3',
          )
          .children(
            vitalHeader(h, 'Steps', stepsText, Footprints),
            progress(h, {
              value: Math.min(stepsCount, targets.stepsTarget),
              max: targets.stepsTarget,
              label: 'Daily step progress',
              size: 'md',
            }),
            h.span
              .class('text-caption text-fg-muted tabular-nums')
              .children(`Goal ${targets.stepsTarget.toLocaleString('en-US')} steps`),
          ),
        h.div
          .class(
            'flex flex-col justify-between gap-2 rounded-control border border-line bg-surface-raised p-3',
          )
          .children(
            vitalHeader(h, 'Sleep', sleepText, Moon),
            h.span.class('text-caption text-fg-muted tabular-nums').children(sleepMeta),
          ),
        h.div
          .class(
            'flex flex-col justify-between gap-2 rounded-control border border-line bg-surface-raised p-3',
          )
          .children(
            vitalHeader(h, 'Hydration', waterLabel, Droplets),
            progress(h, {
              value: Math.min(waterOz, WATER_GOAL_OZ),
              max: WATER_GOAL_OZ,
              label: 'Daily hydration progress',
              size: 'sm',
            }),
            h.div.class('flex items-center justify-between gap-2').children(
              h.span
                .class('text-caption text-fg-muted tabular-nums')
                .children(`Goal ${WATER_GOAL_OZ} oz`),
              button(h, {
                label: '+8 oz',
                variant: 'secondary',
                size: 'sm',
                icon: Plus,
                onPress: Messages.FondMessage.AddedWaterOz({ deltaOz: 8 }),
              }),
            ),
          ),
      ),
    ),
  );
}
