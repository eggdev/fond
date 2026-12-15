import { Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import * as BlockColors from '@repo/design-system/ui/block-colors';
import * as BlockGoalTrackerData from '@repo/design-system/ui/block-goal-tracker-data';
import type { GoalKeyResult, GoalObjective } from '@repo/design-system/ui/block-goal-tracker-data';
import type { BlockGoalTrackerOptions } from '@repo/design-system/ui/block-goal-tracker-options';
import * as BlockGoalTrackerState from '@repo/design-system/ui/block-goal-tracker-state';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import { button } from '@repo/design-system/ui/native/button';
import { icon } from '@repo/design-system/ui/native/icon';
import { nativeColor } from '@repo/design-system/ui/native/internal/block-color';
import * as BlockGoalTrackerParts from '@repo/design-system/ui/native/internal/block-goal-tracker-parts';
import { rollingNumber } from '@repo/design-system/ui/native/rolling-number';
import { blockChrome } from '@repo/design-system/ui/native/styles/block-chrome';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { ChevronDown, ChevronLeft, ChevronRight } from 'lucide';

const Control = Native.component({
  ...BlockGoalTrackerState.blockGoalTrackerSpec,
  reads: Theme.nativeThemeReads,
}).make({
  ...BlockGoalTrackerState.blockGoalTrackerState,
  view: (h, model) => {
    const { theme } = h.reads;
    const chrome = blockChrome(theme);
    const sp = NativeTokens.nativeMetrics.spacing;
    const { quarter, current, valueOf, objPct, statusOf, overall } =
      BlockGoalTrackerState.blockGoalTrackerView(model);

    const mutedSmall = {
      fontFamily: NativeTokens.nativeMetrics.fontFamily,
      fontSize: NativeTokens.nativeMetrics.textCaption,
      lineHeight: sp * 4,
      color: theme.fgMuted,
    };

    const krRow = (kr: GoalKeyResult, obj: GoalObjective) => {
      const value = valueOf(kr);
      const editing = model.draft?.id === kr.id;
      const note = model.notes.find((n) => n.id === kr.id)?.note;
      return h.view
        .key(kr.id)
        .style({ flexDirection: 'column', gap: sp * 2 })
        .children(
          h.view
            .style({ flexDirection: 'row', alignItems: 'center', gap: sp * 3, flexWrap: 'wrap' })
            .children(
              h.text
                .style({
                  flex: 1,
                  fontFamily: NativeTokens.nativeMetrics.fontFamily,
                  fontSize: NativeTokens.nativeMetrics.textLabel,
                  color: theme.fg,
                })
                .children(kr.label),
              h.text
                .style({ ...mutedSmall, fontVariant: ['tabular-nums'] })
                .children(
                  `${BlockGoalTrackerData.fmtGoalValue(value)}${kr.unit} of ${BlockGoalTrackerData.fmtGoalValue(kr.target)}${kr.unit}`,
                ),
              current &&
                !editing &&
                button(h, {
                  variant: 'outline',
                  size: 'sm',
                  onPress: BlockGoalTrackerState.BlockGoalTrackerMessage.OpenedCheckIn({
                    id: kr.id,
                  }),
                })
                  .prop('accessibilityLabel', `Check in on ${kr.label}`)
                  .children('Check in'),
            ),
          editing && model.draft !== null
            ? BlockGoalTrackerParts.nativeGoalCheckInForm(h, theme, kr, model.draft, value)
            : h.view
                .style({ flexDirection: 'row' })
                .children(
                  BlockGoalTrackerParts.nativeGoalBar(
                    h,
                    BlockGoalTrackerData.goalKrPct(kr, value),
                    `${kr.label} progress`,
                    BlockGoalTrackerData.goalBarHue(kr.id, obj.hue),
                  ),
                ),
          note !== undefined &&
            !editing &&
            h.text.style(mutedSmall).children(`Last check-in: ${note}`),
        );
    };

    const objective = (o: GoalObjective, index: number, total: number) => {
      const open = model.open.includes(o.id);
      const status = statusOf(o);
      const toneHue =
        BlockGoalTrackerData.GOAL_TONE_HUE[BlockGoalTrackerData.GOAL_STATUS[status].tone];
      const ownerColor = BlockColors.hueColors[o.hue];
      return h.view
        .key(o.id)
        .style({
          borderWidth: 0,
          borderBottomWidth: index === total - 1 ? 0 : 1,
          borderStyle: 'solid',
          borderColor: theme.line,
        })
        .children(
          Pressable(h, {
            onPress: BlockGoalTrackerState.BlockGoalTrackerMessage.ToggledObjective({ id: o.id }),
            props: { pressedStyle: { backgroundColor: theme.panelTint } },
          })
            .prop('accessible', true)
            .prop('accessibilityRole', 'button')
            .prop(
              'accessibilityLabel',
              `${o.title}, ${BlockGoalTrackerData.GOAL_STATUS[status].label}`,
            )
            .prop('accessibilityState', { expanded: open })
            .style({
              flexDirection: 'column',
              gap: sp * 2,
              paddingHorizontal: sp * 5,
              paddingVertical: sp * 3,
            })
            .children(
              h.view.style({ flexDirection: 'row', alignItems: 'center', gap: sp * 3 }).children(
                icon(h, {
                  icon: open ? ChevronDown : ChevronRight,
                  size: 16,
                  color: theme.fgMuted,
                }),
                h.text
                  .style({
                    flex: 1,
                    fontFamily: NativeTokens.nativeMetrics.fontFamily,
                    fontSize: NativeTokens.nativeMetrics.textLabel,
                    fontWeight: '500',
                    color: theme.fg,
                  })
                  .children(o.title),
                h.view
                  .style({
                    width: sp * 7,
                    height: sp * 7,
                    borderRadius: NativeTokens.nativeMetrics.radiusPill,
                    borderWidth: 2,
                    borderStyle: 'solid',
                    borderColor: nativeColor(ownerColor.fill),
                    backgroundColor: nativeColor(BlockColors.withAlpha(ownerColor.fill, 0.2)),
                    alignItems: 'center',
                    justifyContent: 'center',
                  })
                  .children(
                    h.text
                      .style({
                        fontFamily: NativeTokens.nativeMetrics.fontFamily,
                        fontSize: NativeTokens.nativeMetrics.textCaption,
                        fontWeight: '600',
                        color: theme.fg,
                      })
                      .children(o.initials),
                  ),
                h.view
                  .style({
                    borderRadius: NativeTokens.nativeMetrics.radiusPill,
                    paddingHorizontal: sp * 2,
                    paddingVertical: 2,
                    backgroundColor: nativeColor(
                      BlockColors.withAlpha(BlockColors.hueColors[toneHue].fill, 0.15),
                    ),
                  })
                  .children(
                    h.text
                      .style({
                        fontFamily: NativeTokens.nativeMetrics.fontFamily,
                        fontSize: NativeTokens.nativeMetrics.textCaption,
                        fontWeight: '500',
                        color: nativeColor(BlockColors.hueColors[toneHue].ink),
                      })
                      .children(BlockGoalTrackerData.GOAL_STATUS[status].label),
                  ),
              ),
              h.view
                .style({
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: sp * 3,
                  paddingLeft: sp * 7,
                })
                .children(
                  BlockGoalTrackerParts.nativeGoalBar(
                    h,
                    objPct(o),
                    `${o.title} progress`,
                    BlockGoalTrackerData.goalBarHue(o.id, o.hue),
                  ),
                  h.view.style({ width: sp * 10, alignItems: 'flex-end' }).children(
                    rollingNumber(h, {
                      key: `pct-${o.id}`,
                      text: `${Math.round(objPct(o))}%`,
                    }),
                  ),
                ),
            ),
          open &&
            h.view
              .key(`panel-${o.id}`)
              .style({
                flexDirection: 'column',
                gap: sp * 3,
                paddingBottom: sp * 4,
                paddingLeft: sp * 12,
                paddingRight: sp * 5,
              })
              .children(o.krs.map((k) => krRow(k, o))),
        );
    };

    return h.view
      .prop('accessible', false)
      .prop('accessibilityLabel', 'Team goals')
      .style(chrome.card.view)
      .children(
        h.view
          .style({
            ...chrome.header.view,
            flexWrap: 'wrap',
            gap: sp * 3,
          })
          .children(
            h.view
              .style(chrome.headerLead.view)
              .children(
                h.view
                  .style({ flexDirection: 'row', alignItems: 'baseline', gap: sp * 2 })
                  .children(
                    h.text.style(chrome.title.text).children('Clinic growth goals'),
                    rollingNumber(h, { key: 'overall-pct', text: `${overall}%` }),
                  ),
                h.text.style(chrome.subtitle.text).children(quarter.sub),
              ),
            h.view.style({ flexDirection: 'row', alignItems: 'center', gap: sp }).children(
              button(h, {
                variant: 'ghost',
                size: 'icon-sm',
                disabled: model.quarter === 0,
                onPress: BlockGoalTrackerState.BlockGoalTrackerMessage.Stepped({ delta: -1 }),
              })
                .prop('accessibilityLabel', 'Previous quarter')
                .children(icon(h, { icon: ChevronLeft, size: 16 })),
              h.text
                .style({
                  minWidth: 80,
                  textAlign: 'center',
                  fontFamily: NativeTokens.nativeMetrics.fontFamily,
                  fontSize: NativeTokens.nativeMetrics.textLabel,
                  fontWeight: '500',
                  color: theme.fg,
                  fontVariant: ['tabular-nums'],
                })
                .children(quarter.label),
              button(h, {
                variant: 'ghost',
                size: 'icon-sm',
                disabled: model.quarter === BlockGoalTrackerData.GOAL_QUARTERS.length - 1,
                onPress: BlockGoalTrackerState.BlockGoalTrackerMessage.Stepped({ delta: 1 }),
              })
                .prop('accessibilityLabel', 'Next quarter')
                .children(icon(h, { icon: ChevronRight, size: 16 })),
            ),
          ),
        quarter.note !== null &&
          h.view
            .style({
              paddingHorizontal: sp * 5,
              paddingVertical: sp * 2,
              borderWidth: 0,
              borderBottomWidth: 1,
              borderStyle: 'solid',
              borderColor: theme.line,
            })
            .children(h.text.style(mutedSmall).children(quarter.note)),
        ...quarter.objectives.map((o, i) => objective(o, i, quarter.objectives.length)),
        h.view
          .style({
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: sp * 3,
            paddingHorizontal: sp * 5,
            paddingVertical: sp * 3,
            borderWidth: 0,
            borderTopWidth: 1,
            borderStyle: 'solid',
            borderColor: theme.line,
          })
          .children(
            h.text
              .style(mutedSmall)
              .children(
                current
                  ? 'Next check-in Monday, Nov 16'
                  : `${quarter.objectives.length} objectives`,
              ),
            current &&
              button(h, {
                onPress: BlockGoalTrackerState.BlockGoalTrackerMessage.OpenedNextCheckIn(),
              }).children('Check in'),
          ),
      );
  },
});

export function blockGoalTracker<M>(h: ThemedH<M>, options: BlockGoalTrackerOptions = {}) {
  return Control(h, {
    key: options.key,
    props: options.className === undefined ? {} : { className: options.className },
  });
}
