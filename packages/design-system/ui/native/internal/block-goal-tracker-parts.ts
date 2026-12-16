import * as BlockColors from '@repo/design-system/ui/block-colors';
import type { Hue } from '@repo/design-system/ui/block-colors';
import * as BlockGoalTrackerData from '@repo/design-system/ui/block-goal-tracker-data';
import type { GoalKeyResult } from '@repo/design-system/ui/block-goal-tracker-data';
import * as BlockGoalTrackerState from '@repo/design-system/ui/block-goal-tracker-state';
import type { BlockGoalTrackerModel } from '@repo/design-system/ui/block-goal-tracker-state';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import type { NativePalette } from '@repo/design-system/ui/native-tokens';
import { button } from '@repo/design-system/ui/native/button';
import { input } from '@repo/design-system/ui/native/input';
import { nativeColor } from '@repo/design-system/ui/native/internal/block-color';
import { textarea } from '@repo/design-system/ui/native/textarea';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { toggleGroup } from '@repo/design-system/ui/native/toggle-group';

export function nativeGoalBar<M>(h: ThemedH<M>, pct: number, label: string, hue: Hue) {
  return h.view
    .prop('accessible', true)
    .prop('accessibilityLabel', label)
    .prop('accessibilityRole', 'progressbar')
    .prop('accessibilityValue', { min: 0, max: 100, now: Math.round(pct) })
    .style({
      flex: 1,
      height: 6,
      overflow: 'hidden',
      borderRadius: NativeTokens.nativeMetrics.radiusPill,
      backgroundColor: nativeColor('color-mix(in oklch, #888 20%, transparent)'),
    })
    .children(
      h.view.style({
        width: `${pct}%`,
        height: 6,
        borderRadius: NativeTokens.nativeMetrics.radiusPill,
        backgroundColor: nativeColor(BlockColors.hueColors[hue].fill),
      }),
    );
}

export function nativeGoalCheckInForm(
  h: ThemedH<typeof BlockGoalTrackerState.BlockGoalTrackerMessage.Type>,
  theme: NativePalette,
  kr: GoalKeyResult,
  draft: NonNullable<BlockGoalTrackerModel['draft']>,
  currentValue: number,
) {
  const sp = NativeTokens.nativeMetrics.spacing;
  const mutedSmall = {
    fontFamily: NativeTokens.nativeMetrics.fontFamily,
    fontSize: NativeTokens.nativeMetrics.textCaption,
    lineHeight: sp * 4,
    color: theme.fgMuted,
  };
  const parsed = BlockGoalTrackerData.parseGoalDraft(draft.value);
  const now = BlockGoalTrackerData.goalKrPct(kr, currentValue);
  const next = parsed === null ? now : BlockGoalTrackerData.goalKrPct(kr, parsed);

  return h.view
    .key(`form-${kr.id}`)
    .style({
      flexDirection: 'column',
      gap: sp * 3,
      padding: sp * 3,
      borderRadius: sp * 2,
      borderWidth: 1,
      borderStyle: 'solid',
      borderColor: theme.line,
    })
    .children(
      h.view.style({ flexDirection: 'column', gap: sp * 3 }).children(
        h.view.style({ flexDirection: 'column', gap: sp }).children(
          h.text
            .style(mutedSmall)
            .children(
              `New value, target ${BlockGoalTrackerData.fmtGoalValue(kr.target)}${kr.unit}`,
            ),
          input(h, {})
            .prop('accessibilityLabel', `New value for ${kr.label}`)
            .prop('keyboardType', 'decimal-pad')
            .prop('value', draft.value)
            .style({ width: 112 })
            .on('input', ({ value }: { readonly value: string }) =>
              BlockGoalTrackerState.BlockGoalTrackerMessage.EditedValue({ value }),
            ),
        ),
        toggleGroup(h, {
          key: `ci-status-${kr.id}`,
          type: 'single',
          value: draft.status,
          onValueChange: (v) =>
            v === '' || globalThis.Array.isArray(v)
              ? undefined
              : BlockGoalTrackerState.BlockGoalTrackerMessage.PickedStatus({ status: v }),
          attrs: { 'aria-label': 'Status' },
          view: (g) =>
            g
              .root()
              .children(
                BlockGoalTrackerData.GOAL_STATUSES.map((s) =>
                  g.item(s).children(BlockGoalTrackerData.GOAL_STATUS[s].label),
                ),
              ),
        }),
      ),
      h.view.style({ flexDirection: 'column', gap: sp }).children(
        h.text.style(mutedSmall).children('Note for the team'),
        textarea(h, {})
          .prop('accessibilityLabel', 'Note for the team')
          .prop('placeholder', 'What moved this week, and what is in the way')
          .prop('value', draft.note)
          .on('input', ({ value }: { readonly value: string }) =>
            BlockGoalTrackerState.BlockGoalTrackerMessage.EditedNote({ value }),
          ),
      ),
      h.view
        .style({
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: sp * 3,
        })
        .children(
          h.text
            .style({
              fontFamily: NativeTokens.nativeMetrics.fontFamily,
              fontSize: NativeTokens.nativeMetrics.textLabel,
              color: theme.fgMuted,
              fontVariant: ['tabular-nums'],
            })
            .children(`${Math.round(now)}% to ${Math.round(next)}%`),
          h.view.style({ flexDirection: 'row', alignItems: 'center', gap: sp * 2 }).children(
            button(h, {
              variant: 'ghost',
              label: 'Cancel',
              onPress: BlockGoalTrackerState.BlockGoalTrackerMessage.Cancelled(),
            }).children('Cancel'),
            button(h, {
              disabled: parsed === null,
              label: 'Save check-in',
              onPress: BlockGoalTrackerState.BlockGoalTrackerMessage.Saved(),
            }).children('Save check-in'),
          ),
        ),
    );
}
