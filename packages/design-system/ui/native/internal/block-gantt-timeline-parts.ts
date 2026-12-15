import { Pressable } from '@effect/ui-native/kit';
import * as BlockColors from '@repo/design-system/ui/block-colors';
import * as BlockGanttTimelineData from '@repo/design-system/ui/block-gantt-timeline-data';
import type { GanttTask, GANTT_GROUPS } from '@repo/design-system/ui/block-gantt-timeline-data';
import * as BlockGanttTimelineState from '@repo/design-system/ui/block-gantt-timeline-state';
import type { GanttRow } from '@repo/design-system/ui/block-gantt-timeline-state';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import type { NativePalette } from '@repo/design-system/ui/native-tokens';
import { icon } from '@repo/design-system/ui/native/icon';
import { nativeColor } from '@repo/design-system/ui/native/internal/block-color';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { ChevronDown, ChevronRight } from 'lucide';

export function nativeGanttNamesCol(
  h: ThemedH<typeof BlockGanttTimelineState.BlockGanttTimelineMessage.Type>,
  theme: NativePalette,
  rows: ReadonlyArray<GanttRow>,
  tasks: ReadonlyArray<GanttTask>,
  hidden: (group: string) => boolean,
) {
  const sp = NativeTokens.nativeMetrics.spacing;
  const mutedSmall = {
    fontFamily: NativeTokens.nativeMetrics.fontFamily,
    fontSize: NativeTokens.nativeMetrics.textCaption,
    color: theme.fgMuted,
  };

  return h.view
    .style({
      width: 152,
      borderWidth: 0,
      borderRightWidth: 1,
      borderStyle: 'solid',
      borderColor: theme.line,
    })
    .children(
      h.view
        .style({
          height: 44,
          justifyContent: 'flex-end',
          paddingHorizontal: sp * 3,
          paddingBottom: 6,
          borderWidth: 0,
          borderBottomWidth: 1,
          borderStyle: 'solid',
          borderColor: theme.line,
        })
        .children(h.text.style(mutedSmall).children('Tasks')),
      ...rows.map((row) => {
        if (row.kind === 'task') {
          const owner = BlockGanttTimelineData.GANTT_PEOPLE[row.task.owner];
          const color =
            owner === undefined ? BlockColors.hueColors.sky : BlockColors.hueColors[owner.hue];
          return h.view
            .key(`name-${row.task.id}`)
            .style({
              flexDirection: 'row',
              alignItems: 'center',
              gap: sp * 2,
              height: BlockGanttTimelineData.GANTT_ROW_PX,
              paddingLeft: sp * 5,
              paddingRight: sp * 2,
            })
            .children(
              owner !== undefined &&
                h.view
                  .style({
                    width: 24,
                    height: 24,
                    borderRadius: NativeTokens.nativeMetrics.radiusPill,
                    borderWidth: 2,
                    borderStyle: 'solid',
                    borderColor: nativeColor(color.fill),
                    backgroundColor: nativeColor(BlockColors.withAlpha(color.fill, 0.2)),
                    alignItems: 'center',
                    justifyContent: 'center',
                  })
                  .children(
                    h.text
                      .style({
                        fontFamily: NativeTokens.nativeMetrics.fontFamily,
                        fontSize: 10,
                        fontWeight: '600',
                        color: theme.fg,
                      })
                      .children(owner.initials),
                  ),
              h.text
                .prop('numberOfLines', 1)
                .style({
                  flex: 1,
                  fontFamily: NativeTokens.nativeMetrics.fontFamily,
                  fontSize: NativeTokens.nativeMetrics.textCaption,
                  color: theme.fg,
                })
                .children(row.task.name),
            );
        }
        const count = tasks.filter((t) => t.group === row.group.id).length;
        const shown = !hidden(row.group.id);
        return Pressable(h, {
          onPress: BlockGanttTimelineState.BlockGanttTimelineMessage.Toggled({
            group: row.group.id,
          }),
          props: { pressedStyle: { backgroundColor: theme.panelTint } },
        })
          .key(`name-${row.group.id}`)
          .prop('accessible', true)
          .prop('accessibilityRole', 'button')
          .prop(
            'accessibilityLabel',
            `${row.group.name}, ${count} tasks, ${shown ? 'shown' : 'hidden'}`,
          )
          .style({
            flexDirection: 'row',
            alignItems: 'center',
            gap: 6,
            height: BlockGanttTimelineData.GANTT_ROW_PX,
            paddingHorizontal: sp * 2,
          })
          .children(
            icon(h, {
              icon: shown ? ChevronDown : ChevronRight,
              size: 16,
              color: theme.fgMuted,
            }),
            h.text
              .prop('numberOfLines', 1)
              .style({
                flex: 1,
                fontFamily: NativeTokens.nativeMetrics.fontFamily,
                fontSize: NativeTokens.nativeMetrics.textLabel,
                fontWeight: '500',
                color: theme.fg,
              })
              .children(row.group.name),
            h.text.style({ ...mutedSmall, fontVariant: ['tabular-nums'] }).children(String(count)),
          );
      }),
    );
}

export function nativeGanttGroupBar<M>(
  h: ThemedH<M>,
  theme: NativePalette,
  g: (typeof GANTT_GROUPS)[number],
  tasks: ReadonlyArray<GanttTask>,
  at: (t: GanttTask) => { readonly start: number; readonly dur: number },
  px: (days: number) => number,
) {
  const kids = tasks.filter((t) => t.group === g.id);
  const spans = kids.map((t) => ({ ...at(t), pct: t.pct }));
  const start = Math.min(...spans.map((s) => s.start));
  const end = Math.max(...spans.map((s) => s.start + s.dur));
  const pct = BlockGanttTimelineData.ganttWeighted(spans);
  return h.view
    .key(`bar-${g.id}`)
    .style({ position: 'relative', height: BlockGanttTimelineData.GANTT_ROW_PX })
    .children(
      h.view
        .style({
          position: 'absolute',
          top: 14,
          left: px(start),
          width: px(end - start),
          height: 8,
          overflow: 'hidden',
          borderRadius: NativeTokens.nativeMetrics.radiusPill,
          backgroundColor: nativeColor('color-mix(in oklch, #888 30%, transparent)'),
        })
        .children(
          h.view.style({
            height: 8,
            width: `${pct}%`,
            borderRadius: NativeTokens.nativeMetrics.radiusPill,
            backgroundColor: theme.fg,
            opacity: 0.7,
          }),
        ),
    );
}
