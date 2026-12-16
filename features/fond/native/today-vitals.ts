import * as Messages from '@features/fond/model/fond-messages';
import type { FondModelType } from '@features/fond/model/fond-messages';
import type { FondViewState } from '@features/fond/model/pantry-state';
import * as TodayState from '@features/fond/model/today-state';
import type { ResolvedDayVitals, TodayTargets } from '@features/fond/model/today-state';
import * as Confirm from '@features/fond/native/confirm';
import type { NativeFondH } from '@features/fond/native/confirm';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import * as NativeAlert from '@repo/design-system/ui/native/alert';
import { badge } from '@repo/design-system/ui/native/badge';
import { button } from '@repo/design-system/ui/native/button';
import * as NativeCard from '@repo/design-system/ui/native/card';
import { progress } from '@repo/design-system/ui/native/progress';
import { sparklineChart } from '@repo/design-system/ui/native/sparkline-chart';
import { text } from '@repo/design-system/ui/native/text';
import * as Typography from '@repo/design-system/ui/native/typography';
import { Check, CircleAlert, Plus } from 'lucide';

const WATER_GOAL_OZ = 96;

export function nativeTodayVitalsSection(
  h: NativeFondH,
  model: FondModelType,
  state: FondViewState,
  vitals: ResolvedDayVitals,
  targets: TodayTargets,
) {
  const space = NativeTokens.nativeMetrics.spacing;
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

  return NativeCard.card(h, { size: 'sm' }).children(
    h.view.style({ gap: space * 2.5 }).children(
      h.view
        .style({
          flexDirection: 'row',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: space * 2,
        })
        .children(
          h.view
            .style({ gap: space })
            .children(
              Typography.h4(h).children('Daily vitals'),
              Typography.muted(h).children(
                vitals.isPrivateRecord
                  ? 'Private to your account.'
                  : 'Sign in to sync vitals privately across devices.',
              ),
            ),
          badge(h, { label: 'Private to self', dot: true, variant: 'secondary', size: 'sm' }),
        ),
      h.view.style({ flexDirection: 'row', flexWrap: 'wrap', gap: space * 2 }).children(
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
      model.biometricsError !== null &&
        NativeAlert.alert(h, {
          variant: 'destructive',
          size: 'sm',
          icon: CircleAlert,
          title: 'Could not update vitals',
          description: model.biometricsError,
        }),
      model.biometricsSaved !== null &&
        NativeAlert.alert(h, {
          variant: 'default',
          tone: 'accent',
          size: 'sm',
          icon: Check,
          title: 'Saved',
          description: model.biometricsSaved,
        }),
      h.view.style({ gap: space * 2 }).children(
        h.view
          .style({
            padding: space * 2.5,
            borderRadius: NativeTokens.nativeMetrics.radiusControl,
            borderWidth: 1,
            borderColor: h.reads.theme.line,
            backgroundColor: h.reads.theme.surfaceRaised,
            gap: space * 1.5,
          })
          .children(
            h.view
              .style({
                flexDirection: 'row',
                justifyContent: 'space-between',
                alignItems: 'center',
              })
              .children(Typography.muted(h).children('Weight'), text(h).children(weightLabel)),
            sparkPoints.length > 0
              ? sparklineChart(h, {
                  title: '7-day weight',
                  kind: 'area',
                  data: sparkPoints,
                  height: NativeTokens.nativeMetrics.spacing * 11,
                  color: '#c2410c',
                  endDot: true,
                  valueLabel: weightLabel,
                })
              : Typography.muted(h).children('Log weigh-ins to track your 7-day trend.'),
          ),
        h.view
          .style({
            padding: space * 2.5,
            borderRadius: NativeTokens.nativeMetrics.radiusControl,
            borderWidth: 1,
            borderColor: h.reads.theme.line,
            backgroundColor: h.reads.theme.surfaceRaised,
            gap: space * 1.5,
          })
          .children(
            h.view
              .style({
                flexDirection: 'row',
                justifyContent: 'space-between',
                alignItems: 'center',
              })
              .children(Typography.muted(h).children('Steps'), text(h).children(stepsText)),
            progress(h, {
              value: Math.min(stepsCount, targets.stepsTarget),
              max: targets.stepsTarget,
              label: 'Daily step progress',
              size: 'md',
            }),
            Confirm.mutedTabular(h, `Goal ${targets.stepsTarget.toLocaleString('en-US')} steps`),
          ),
        h.view
          .style({
            padding: space * 2.5,
            borderRadius: NativeTokens.nativeMetrics.radiusControl,
            borderWidth: 1,
            borderColor: h.reads.theme.line,
            backgroundColor: h.reads.theme.surfaceRaised,
            gap: space,
          })
          .children(
            h.view
              .style({
                flexDirection: 'row',
                justifyContent: 'space-between',
                alignItems: 'center',
              })
              .children(Typography.muted(h).children('Sleep'), text(h).children(sleepText)),
            Confirm.mutedTabular(h, sleepMeta),
          ),
        h.view
          .style({
            padding: space * 2.5,
            borderRadius: NativeTokens.nativeMetrics.radiusControl,
            borderWidth: 1,
            borderColor: h.reads.theme.line,
            backgroundColor: h.reads.theme.surfaceRaised,
            gap: space * 1.5,
          })
          .children(
            h.view
              .style({
                flexDirection: 'row',
                justifyContent: 'space-between',
                alignItems: 'center',
              })
              .children(Typography.muted(h).children('Hydration'), text(h).children(waterLabel)),
            progress(h, {
              value: Math.min(waterOz, WATER_GOAL_OZ),
              max: WATER_GOAL_OZ,
              label: 'Daily hydration progress',
              size: 'sm',
            }),
            h.view
              .style({
                flexDirection: 'row',
                justifyContent: 'space-between',
                alignItems: 'center',
              })
              .children(
                Confirm.mutedTabular(h, `Goal ${WATER_GOAL_OZ} oz`),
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
