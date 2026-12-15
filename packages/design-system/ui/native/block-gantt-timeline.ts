import { Pan } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import * as BlockColors from '@repo/design-system/ui/block-colors';
import * as BlockGanttTimelineData from '@repo/design-system/ui/block-gantt-timeline-data';
import type { GanttTask } from '@repo/design-system/ui/block-gantt-timeline-data';
import type { BlockGanttTimelineOptions } from '@repo/design-system/ui/block-gantt-timeline-options';
import * as BlockGanttTimelineState from '@repo/design-system/ui/block-gantt-timeline-state';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import { button } from '@repo/design-system/ui/native/button';
import { icon } from '@repo/design-system/ui/native/icon';
import { nativeColor } from '@repo/design-system/ui/native/internal/block-color';
import * as BlockGanttTimelineParts from '@repo/design-system/ui/native/internal/block-gantt-timeline-parts';
import { ganttArrowsSvg } from '@repo/design-system/ui/native/internal/block-gantt-timeline-svg';
import { rollingNumber } from '@repo/design-system/ui/native/rolling-number';
import { blockChrome } from '@repo/design-system/ui/native/styles/block-chrome';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { toggleGroup } from '@repo/design-system/ui/native/toggle-group';
import { RotateCcw, Undo2 } from 'lucide';

const Control = Native.component({
  ...BlockGanttTimelineState.blockGanttTimelineSpec,
  reads: Theme.nativeThemeReads,
}).make({
  ...BlockGanttTimelineState.blockGanttTimelineState,
  view: (h, model) => {
    const { theme } = h.reads;
    const chrome = blockChrome(theme);
    const sp = NativeTokens.nativeMetrics.spacing;
    const z = BlockGanttTimelineData.GANTT_PX_PER_DAY[model.zoom];
    const width = BlockGanttTimelineData.GANTT_TOTAL_DAYS * z;
    const { hidden, at, byId, rows, rowOf, overall, ticks, canReset } =
      BlockGanttTimelineState.blockGanttTimelineView(model);
    const draggingId = model.drag?.id;
    const px = (days: number) => days * z;

    const mutedSmall = {
      fontFamily: NativeTokens.nativeMetrics.fontFamily,
      fontSize: NativeTokens.nativeMetrics.textCaption,
      color: theme.fgMuted,
    };

    const bar = (t: GanttTask) => {
      const p = at(t);
      const owner = BlockGanttTimelineData.GANTT_PEOPLE[t.owner];
      const color =
        owner === undefined ? BlockColors.hueColors.sky : BlockColors.hueColors[owner.hue];
      const dragging = draggingId === t.id;
      return h.view
        .key(`bar-${t.id}`)
        .style({ position: 'relative', height: BlockGanttTimelineData.GANTT_ROW_PX })
        .children(
          Pan(h, {
            onStart: () =>
              BlockGanttTimelineState.BlockGanttTimelineMessage.DragStarted({
                id: t.id,
                mode: 'move',
              }),
            onMove: (g) =>
              BlockGanttTimelineState.BlockGanttTimelineMessage.DragMoved({ days: g.dx / z }),
            onEnd: () => BlockGanttTimelineState.BlockGanttTimelineMessage.DragEnded(),
            onCancel: () => BlockGanttTimelineState.BlockGanttTimelineMessage.DragCancelled(),
          })
            .prop('accessible', true)
            .prop('accessibilityRole', 'button')
            .prop(
              'accessibilityLabel',
              `${t.name}, ${BlockGanttTimelineData.ganttTaskRange(BlockGanttTimelineData.ganttSnapped(p))}, ${t.pct}% done`,
            )
            .style({
              position: 'absolute',
              top: 6,
              left: px(p.start),
              width: px(p.dur),
              height: 24,
              flexDirection: 'row',
              alignItems: 'center',
              overflow: 'hidden',
              borderRadius: sp * 1.5,
              borderWidth: 1,
              borderStyle: 'solid',
              borderColor: nativeColor(BlockColors.withAlpha(color.fill, 0.8)),
              backgroundColor: nativeColor(
                BlockColors.withAlpha(color.fill, dragging ? 0.35 : 0.2),
              ),
            })
            .children(
              h.view.style({
                position: 'absolute',
                top: 0,
                bottom: 0,
                left: 0,
                width: `${t.pct}%`,
                backgroundColor: nativeColor(BlockColors.withAlpha(color.fill, 0.35)),
              }),
              h.text
                .prop('numberOfLines', 1)
                .style({
                  flex: 1,
                  paddingHorizontal: sp * 2,
                  fontFamily: NativeTokens.nativeMetrics.fontFamily,
                  fontSize: NativeTokens.nativeMetrics.textCaption,
                  fontWeight: '500',
                  color: theme.fg,
                })
                .children(t.name),
              h.text
                .style({
                  paddingRight: sp * 2,
                  fontFamily: NativeTokens.nativeMetrics.fontFamily,
                  fontSize: NativeTokens.nativeMetrics.textCaption,
                  fontVariant: ['tabular-nums'],
                  color: theme.fgMuted,
                })
                .children(`${t.pct}%`),
            ),
        );
    };

    const timelineCol = h.scroll
      .horizontal()
      .prop('showsHorizontalScrollIndicator', false)
      .style({ flex: 1 })
      .children(
        h.view.style({ width }).children(
          h.view
            .style({
              position: 'relative',
              height: 44,
              borderWidth: 0,
              borderBottomWidth: 1,
              borderStyle: 'solid',
              borderColor: theme.line,
            })
            .children(
              ...ticks.map((t) =>
                h.text
                  .key(`tick-${model.zoom}-${t.day}`)
                  .style({
                    position: 'absolute',
                    left: px(t.day),
                    bottom: 6,
                    ...mutedSmall,
                    fontVariant: ['tabular-nums'],
                  })
                  .children(t.label),
              ),
              h.text
                .style({
                  position: 'absolute',
                  left: 4,
                  top: 6,
                  fontFamily: NativeTokens.nativeMetrics.fontFamily,
                  fontSize: NativeTokens.nativeMetrics.textCaption,
                  fontWeight: '500',
                  color: theme.fg,
                })
                .children(BlockGanttTimelineData.ganttRangeLabel()),
              h.view
                .style({
                  position: 'absolute',
                  left: px(BlockGanttTimelineData.GANTT_TODAY) - 20,
                  top: 4,
                  borderRadius: NativeTokens.nativeMetrics.radiusPill,
                  paddingHorizontal: 6,
                  backgroundColor: theme.accent,
                })
                .children(
                  h.text
                    .style({
                      fontFamily: NativeTokens.nativeMetrics.fontFamily,
                      fontSize: NativeTokens.nativeMetrics.textCaption,
                      fontWeight: '600',
                      color: theme.onAccent,
                    })
                    .children('Today'),
                ),
            ),
          h.view.style({ position: 'relative' }).children(
            ...ticks.map((t) =>
              h.view.key(`line-${model.zoom}-${t.day}`).style({
                position: 'absolute',
                top: 0,
                bottom: 0,
                left: px(t.day),
                borderWidth: 0,
                borderLeftWidth: 1,
                borderStyle: 'solid',
                borderColor: theme.line,
              }),
            ),
            h.view.style({
              position: 'absolute',
              top: 0,
              bottom: 0,
              left: px(BlockGanttTimelineData.GANTT_TODAY),
              borderWidth: 0,
              borderLeftWidth: 2,
              borderStyle: 'solid',
              borderColor: nativeColor(BlockColors.hueColors.pink.fill),
            }),
            ganttArrowsSvg({
              tasks: model.tasks,
              byId,
              rowOf,
              at,
              pxPerDay: z,
              width,
              rowCount: rows.length,
              stroke: theme.fgMuted,
            }),
            ...rows.map((row) =>
              row.kind === 'task'
                ? bar(row.task)
                : BlockGanttTimelineParts.nativeGanttGroupBar(
                    h,
                    theme,
                    row.group,
                    model.tasks,
                    at,
                    px,
                  ),
            ),
          ),
        ),
      );

    return h.view
      .prop('accessible', false)
      .prop('accessibilityLabel', 'Evening hours launch')
      .style(chrome.card.view)
      .children(
        h.view.style({ ...chrome.header.view, flexWrap: 'wrap', gap: sp * 3 }).children(
          h.view
            .style({ flexDirection: 'row', alignItems: 'baseline', gap: sp * 2 })
            .children(
              h.text.style(chrome.title.text).children('Evening hours launch'),
              rollingNumber(h, { key: 'overall-pct', text: `${overall}%` }),
              h.text.style(chrome.subtitle.text).children('done'),
            ),
          h.view.style({ flexDirection: 'row', alignItems: 'center', gap: sp * 2 }).children(
            toggleGroup(h, {
              key: 'gantt-zoom',
              type: 'single',
              value: model.zoom,
              onValueChange: (value) =>
                value === 'day' || value === 'week' || value === 'month'
                  ? BlockGanttTimelineState.BlockGanttTimelineMessage.Zoomed({ zoom: value })
                  : undefined,
              attrs: { 'aria-label': 'Zoom' },
              view: (g) =>
                g
                  .root()
                  .children(
                    BlockGanttTimelineData.GANTT_ZOOMS.map((zoom) =>
                      g
                        .item(zoom, { label: BlockGanttTimelineData.GANTT_ZOOM_LABEL[zoom] })
                        .children(BlockGanttTimelineData.GANTT_ZOOM_LABEL[zoom]),
                    ),
                  ),
            }),
            button(h, {
              variant: 'outline',
              size: 'sm',
              label: 'Today',
              onPress: BlockGanttTimelineState.BlockGanttTimelineMessage.WentToday(),
            }).children('Today'),
          ),
        ),
        h.view
          .style({ flexDirection: 'row' })
          .children(
            BlockGanttTimelineParts.nativeGanttNamesCol(h, theme, rows, model.tasks, hidden),
            timelineCol,
          ),
        h.view
          .style({
            flexDirection: 'row',
            flexWrap: 'wrap',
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
            h.text.style(mutedSmall).children('Drag a bar to move it, or tap a group to fold it.'),
            h.view.style({ flexDirection: 'row', gap: sp }).children(
              button(h, {
                variant: 'ghost',
                size: 'sm',
                label: 'Undo',
                disabled: model.past.length === 0,
                onPress: BlockGanttTimelineState.BlockGanttTimelineMessage.Undone(),
              }).children(icon(h, { icon: Undo2, size: 16 }), 'Undo'),
              button(h, {
                variant: 'ghost',
                size: 'sm',
                label: 'Reset',
                disabled: !canReset,
                onPress: BlockGanttTimelineState.BlockGanttTimelineMessage.Reset(),
              }).children(icon(h, { icon: RotateCcw, size: 16 }), 'Reset'),
            ),
          ),
      );
  },
});

export function blockGanttTimeline<M>(h: ThemedH<M>, options: BlockGanttTimelineOptions = {}) {
  return Control(h, {
    key: options.key,
    props: options.className === undefined ? {} : { className: options.className },
  });
}
