import { Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import * as BlockTaskBreakdownData from '@repo/design-system/ui/block-task-breakdown-data';
import type { BlockTaskBreakdownOptions } from '@repo/design-system/ui/block-task-breakdown-options';
import * as BlockTaskBreakdownState from '@repo/design-system/ui/block-task-breakdown-state';
import type { BreakdownTask } from '@repo/design-system/ui/block-task-breakdown-state';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import { button } from '@repo/design-system/ui/native/button';
import { icon } from '@repo/design-system/ui/native/icon';
import { input } from '@repo/design-system/ui/native/input';
import { nativeColor } from '@repo/design-system/ui/native/internal/block-color';
import { blockChrome } from '@repo/design-system/ui/native/styles/block-chrome';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import {
  ArrowDown,
  ArrowUp,
  CircleCheck,
  CornerDownRight,
  Pencil,
  RotateCcw,
  Sparkles,
} from 'lucide';

const Control = Native.component({
  ...BlockTaskBreakdownState.blockTaskBreakdownSpec,
  reads: Theme.nativeThemeReads,
}).make({
  ...BlockTaskBreakdownState.blockTaskBreakdownState,
  view: (h, model) => {
    const { theme } = h.reads;
    const chrome = blockChrome(theme);
    const sp = NativeTokens.nativeMetrics.spacing;
    const { streaming, busy, written, effort, workDays, spare, scale, late, sentAll, hasPlan } =
      BlockTaskBreakdownState.blockTaskBreakdownView(model);

    let spareCopy = `, ${BlockTaskBreakdownData.plural(spare, 'working day', 'working days')} to spare`;
    if (late) {
      spareCopy = `, ${BlockTaskBreakdownData.plural(-spare, 'working day', 'working days')} after the deadline`;
    } else if (spare === 0) {
      spareCopy = ', right on the deadline';
    }

    const metaText = {
      fontFamily: NativeTokens.nativeMetrics.fontFamily,
      fontSize: sp * 3,
      color: theme.fgMuted,
    };

    const rowStatus = (index: number) => {
      if (!model.sending && model.sent === 0) {
        return null;
      }
      if (model.sent > index) {
        return h.view
          .key('status')
          .style({ flexDirection: 'row', alignItems: 'center', gap: sp })
          .children(
            icon(h, { icon: CircleCheck, size: 14, color: theme.successFg }),
            h.text
              .style({ ...metaText, color: theme.successFg })
              .children(`Created FH-${301 + index}`),
          );
      }
      return h.text.key('status').style(metaText).children('Waiting');
    };

    const rowMeta = (task: BreakdownTask, index: number) => {
      const owner = BlockTaskBreakdownData.PEOPLE[task.owner];
      const depIndex = task.after === null ? -1 : model.tasks.findIndex((t) => t.id === task.after);
      const later = depIndex > index;
      return h.view
        .style({ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: sp * 2.5 })
        .children(
          depIndex >= 0 &&
            h.view
              .key('dep')
              .style({ flexDirection: 'row', alignItems: 'center', gap: sp })
              .children(
                icon(h, {
                  icon: CornerDownRight,
                  size: 14,
                  color: later ? theme.warningFg : theme.fgMuted,
                }),
                h.text
                  .style({ ...metaText, color: later ? theme.warningFg : theme.fgMuted })
                  .children(`After ${depIndex + 1}${later ? ', which now comes later' : ''}`),
              ),
          h.text
            .key('days')
            .style(metaText)
            .children(BlockTaskBreakdownData.plural(task.days, 'day', 'days')),
          owner !== undefined &&
            h.view
              .key('owner')
              .style({ flexDirection: 'row', alignItems: 'center', gap: sp * 1.5 })
              .children(
                h.view
                  .prop('accessible', false)
                  .style({
                    width: sp * 5,
                    height: sp * 5,
                    borderRadius: NativeTokens.nativeMetrics.radiusPill,
                    borderWidth: 2,
                    borderColor: nativeColor(BlockTaskBreakdownData.PERSON_COLOR[owner.color]),
                    alignItems: 'center',
                    justifyContent: 'center',
                  })
                  .children(
                    h.text
                      .style({ ...metaText, fontSize: 9, fontWeight: '600', color: theme.fg })
                      .children(owner.initials),
                  ),
                h.text.style(metaText).children(owner.first),
              ),
          rowStatus(index),
        );
    };

    const rowActions = (task: BreakdownTask, index: number) =>
      h.view.style({ flexDirection: 'row', alignItems: 'center', gap: sp }).children(
        Pressable(h, {
          onPress: BlockTaskBreakdownState.BlockTaskBreakdownMessage.Stepped({
            id: task.id,
            delta: -1,
          }),
        })
          .prop('accessible', true)
          .prop('accessibilityRole', 'button')
          .prop('accessibilityLabel', `Move task ${index + 1} up`)
          .style({ padding: sp })
          .children(icon(h, { icon: ArrowUp, size: 14, color: theme.fgMuted })),
        Pressable(h, {
          onPress: BlockTaskBreakdownState.BlockTaskBreakdownMessage.Stepped({
            id: task.id,
            delta: 1,
          }),
        })
          .prop('accessible', true)
          .prop('accessibilityRole', 'button')
          .prop('accessibilityLabel', `Move task ${index + 1} down`)
          .style({ padding: sp })
          .children(icon(h, { icon: ArrowDown, size: 14, color: theme.fgMuted })),
        Pressable(h, {
          onPress: BlockTaskBreakdownState.BlockTaskBreakdownMessage.EditStarted({ id: task.id }),
        })
          .prop('accessible', true)
          .prop('accessibilityRole', 'button')
          .prop('accessibilityLabel', `Edit task ${index + 1}, ${task.title}`)
          .style({ padding: sp })
          .children(icon(h, { icon: Pencil, size: 14, color: theme.fg })),
        Pressable(h, {
          onPress: BlockTaskBreakdownState.BlockTaskBreakdownMessage.Redrafted({ id: task.id }),
        })
          .prop('accessible', true)
          .prop('accessibilityRole', 'button')
          .prop('accessibilityLabel', `Draft task ${index + 1} again`)
          .style({ padding: sp })
          .children(icon(h, { icon: RotateCcw, size: 14, color: theme.fg })),
      );

    const row = (
      entry: { readonly task: BreakdownTask; readonly words: number },
      index: number,
    ) => {
      const { task } = entry;
      const words = BlockTaskBreakdownData.wordsOf(task.title);
      const typing = model.redraft !== null && model.redraft.id === task.id;
      const shownWords =
        typing && model.redraft !== null
          ? BlockTaskBreakdownData.wordsOf(model.redraft.title)
              .slice(0, model.redraft.words)
              .join(' ')
          : words.slice(0, entry.words).join(' ');
      const complete = !typing && entry.words === words.length;
      const editing = model.editing !== null && model.editing.id === task.id;
      const showActions = complete && !model.sending && !streaming;

      return h.view
        .key(`task-${task.id}`)
        .style({
          flexDirection: 'row',
          alignItems: 'flex-start',
          gap: sp * 2,
          borderRadius: NativeTokens.nativeMetrics.radiusSurface,
          borderWidth: 1,
          borderColor: theme.line,
          backgroundColor: theme.surface,
          padding: sp * 2.5,
        })
        .children(
          h.text
            .style({ ...metaText, width: sp * 5, fontWeight: '500' })
            .children(String(index + 1)),
          h.view.style({ flex: 1, minWidth: 0, gap: sp * 1.5 }).children(
            editing && model.editing !== null
              ? h.view.style({ gap: sp * 1.5 }).children(
                  input(h, { size: 'sm' })
                    .prop('accessibilityLabel', `Task ${index + 1} title`)
                    .value(model.editing.draft)
                    .on('input', ({ value }: { readonly value: string }) =>
                      BlockTaskBreakdownState.BlockTaskBreakdownMessage.EditTyped({ value }),
                    )
                    .on('blur', BlockTaskBreakdownState.BlockTaskBreakdownMessage.EditCommitted()),
                  h.view.style({ flexDirection: 'row', gap: sp * 2 }).children(
                    button(h, {
                      size: 'sm',
                      label: 'Save',
                      onPress: BlockTaskBreakdownState.BlockTaskBreakdownMessage.EditCommitted(),
                    }),
                    button(h, {
                      variant: 'outline',
                      size: 'sm',
                      label: 'Cancel',
                      onPress: BlockTaskBreakdownState.BlockTaskBreakdownMessage.EditCancelled(),
                    }),
                  ),
                )
              : h.text
                  .style({
                    fontFamily: NativeTokens.nativeMetrics.fontFamily,
                    fontSize: sp * 3.5,
                    fontWeight: '500',
                    color: theme.fg,
                  })
                  .children(shownWords),
            complete && !editing && rowMeta(task, index),
          ),
          showActions && rowActions(task, index),
        );
    };

    return h.view
      .key('task-breakdown')
      .style(chrome.card.view)
      .children(
        h.view
          .style({
            flexDirection: 'column',
            gap: sp * 3,
            paddingHorizontal: sp * 5,
            paddingVertical: sp * 4,
            borderBottomWidth: 1,
            borderBottomColor: theme.line,
          })
          .children(
            h.text.style(chrome.title.text).children('Plan a goal'),
            h.view.style({ flexDirection: 'row', alignItems: 'center', gap: sp * 2 }).children(
              h.view.style({ flex: 1 }).children(
                input(h, { disabled: streaming })
                  .prop('accessibilityLabel', 'Goal')
                  .value(model.goal)
                  .on('input', ({ value }: { readonly value: string }) =>
                    BlockTaskBreakdownState.BlockTaskBreakdownMessage.GoalEdited({ value }),
                  ),
              ),
              streaming
                ? button(h, {
                    variant: 'outline',
                    label: 'Stop',
                    onPress: BlockTaskBreakdownState.BlockTaskBreakdownMessage.Stopped(),
                  })
                : button(h, {
                    label: 'Break it down',
                    onPress: BlockTaskBreakdownState.BlockTaskBreakdownMessage.Submitted(),
                  }),
            ),
          ),
        hasPlan
          ? h.view
              .style({
                flexDirection: 'column',
                gap: sp * 4,
                paddingHorizontal: sp * 5,
                paddingVertical: sp * 4,
              })
              .children(
                h.view.style({ flexDirection: 'row', gap: sp * 4 }).children(
                  h.view.style({ flex: 1 }).children(
                    h.text
                      .style({
                        fontFamily: NativeTokens.nativeMetrics.fontFamily,
                        fontSize: sp * 3,
                        color: theme.fgMuted,
                      })
                      .children('Tasks'),
                    h.text
                      .style({
                        fontFamily: NativeTokens.nativeMetrics.fontFamily,
                        fontSize: sp * 4.5,
                        fontWeight: '600',
                        color: theme.fg,
                      })
                      .children(String(model.tasks.length)),
                  ),
                  h.view.style({ flex: 1 }).children(
                    h.text
                      .style({
                        fontFamily: NativeTokens.nativeMetrics.fontFamily,
                        fontSize: sp * 3,
                        color: theme.fgMuted,
                      })
                      .children('Effort'),
                    h.text
                      .style({
                        fontFamily: NativeTokens.nativeMetrics.fontFamily,
                        fontSize: sp * 4.5,
                        fontWeight: '600',
                        color: theme.fg,
                      })
                      .children(
                        `${BlockTaskBreakdownData.plural(effort, 'day', 'days')} across ${BlockTaskBreakdownData.TEAM} people`,
                      ),
                  ),
                ),
                h.view.style({ gap: sp * 2 }).children(
                  h.text
                    .style({
                      fontFamily: NativeTokens.nativeMetrics.fontFamily,
                      fontSize: sp * 3.5,
                      color: late ? theme.warningFg : theme.successFg,
                    })
                    .children(
                      workDays === 0
                        ? 'Drafting the plan'
                        : `Ships ${BlockTaskBreakdownData.workingDay(workDays)}${spareCopy}`,
                    ),
                  h.view
                    .prop('accessible', false)
                    .style({
                      height: sp * 2,
                      borderRadius: NativeTokens.nativeMetrics.radiusPill,
                      backgroundColor: theme.press,
                      overflow: 'hidden',
                    })
                    .children(
                      h.view.style({
                        height: '100%',
                        width: `${Math.min(100, (workDays / scale) * 100)}%`,
                        borderRadius: NativeTokens.nativeMetrics.radiusPill,
                        backgroundColor: late ? theme.warningFill : theme.successFill,
                      }),
                    ),
                  h.text
                    .style({
                      fontFamily: NativeTokens.nativeMetrics.fontFamily,
                      fontSize: sp * 3,
                      color: theme.fgMuted,
                    })
                    .children(
                      `${BlockTaskBreakdownData.workingDay(1)} · Deadline ${BlockTaskBreakdownData.workingDay(BlockTaskBreakdownData.DEADLINE_DAY)}`,
                    ),
                ),
                h.view.style({ flexDirection: 'column', gap: sp * 2 }).children(written.map(row)),
                h.view
                  .style({
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    borderTopWidth: 1,
                    borderTopColor: theme.line,
                    paddingTop: sp * 3,
                    gap: sp * 2,
                  })
                  .children(
                    h.view
                      .style({ flexDirection: 'row', alignItems: 'center', gap: sp * 1.5 })
                      .children(
                        icon(h, { icon: Sparkles, size: 14, color: theme.fgMuted }),
                        h.text
                          .style({
                            fontFamily: NativeTokens.nativeMetrics.fontFamily,
                            fontSize: sp * 3,
                            color: theme.fgMuted,
                          })
                          .children('Drafted by Fernhill Planner 2'),
                      ),
                    button(h, {
                      variant: 'outline',
                      label: 'Send to tracker',
                      disabled: busy || sentAll || model.tasks.length === 0,
                      onPress: BlockTaskBreakdownState.BlockTaskBreakdownMessage.Sent(),
                    }),
                  ),
              )
          : h.text
              .style({
                paddingHorizontal: sp * 5,
                paddingVertical: sp * 6,
                textAlign: 'center',
                fontFamily: NativeTokens.nativeMetrics.fontFamily,
                fontSize: sp * 3.5,
                color: theme.fgMuted,
              })
              .children('Write a goal and press Enter to draft the tasks.'),
      );
  },
});

/** Goal-to-task planner with streamed plan drafting, task reordering, inline editing, redrafting and tracker export. */
export function blockTaskBreakdown<M>(h: ThemedH<M>, options: BlockTaskBreakdownOptions = {}) {
  return Control(h, {
    key: options.key,
    props: options.className === undefined ? {} : { className: options.className },
  });
}
