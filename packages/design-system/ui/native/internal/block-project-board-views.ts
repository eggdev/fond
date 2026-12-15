import { Pressable } from '@effect/ui-native/kit';
import * as BlockColors from '@repo/design-system/ui/block-colors';
import * as BlockProjectBoardData from '@repo/design-system/ui/block-project-board-data';
import type { BoardPerson, BoardTask } from '@repo/design-system/ui/block-project-board-data';
import * as BlockProjectBoardState from '@repo/design-system/ui/block-project-board-state';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import type { NativePalette } from '@repo/design-system/ui/native-tokens';
import { button } from '@repo/design-system/ui/native/button';
import { icon } from '@repo/design-system/ui/native/icon';
import { input } from '@repo/design-system/ui/native/input';
import { nativeColor } from '@repo/design-system/ui/native/internal/block-color';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { ArrowLeft, ArrowRight, Calendar, MessageSquare } from 'lucide';

export type BoardMessage = typeof BlockProjectBoardState.BlockProjectBoardMessage.Type;

function nativeInitials<M>(
  h: ThemedH<M>,
  theme: NativePalette,
  person: BoardPerson,
  overlap = false,
) {
  const sp = NativeTokens.nativeMetrics.spacing;
  const toneColor = BlockProjectBoardData.TONE_COLOR[person.tone];
  return h.view
    .prop('accessible', true)
    .prop('accessibilityLabel', person.name)
    .style({
      width: sp * 7,
      height: sp * 7,
      borderRadius: NativeTokens.nativeMetrics.radiusPill,
      borderWidth: 2,
      borderStyle: 'solid',
      borderColor: nativeColor(toneColor),
      backgroundColor: nativeColor(BlockColors.withAlpha(toneColor, 0.18)),
      alignItems: 'center',
      justifyContent: 'center',
      marginLeft: overlap ? -6 : 0,
    })
    .children(
      h.text
        .style({
          fontFamily: NativeTokens.nativeMetrics.fontFamily,
          fontSize: NativeTokens.nativeMetrics.textCaption,
          fontWeight: '600',
          color: theme.fg,
        })
        .children(person.initials),
    );
}

export function nativeAvatarRow<M>(h: ThemedH<M>, theme: NativePalette) {
  const sp = NativeTokens.nativeMetrics.spacing;
  const shown = BlockProjectBoardData.TEAM.slice(0, 4);
  const more = BlockProjectBoardData.TEAM.length - 4;
  return h.view
    .prop('accessible', true)
    .prop('accessibilityLabel', BlockProjectBoardData.TEAM.map((p) => p.name).join(', '))
    .style({ flexDirection: 'row', alignItems: 'center' })
    .children(
      shown.map((p, index) => nativeInitials(h, theme, p, index > 0).key(`row-${p.id}`)),
      more > 0 &&
        h.view
          .key('row-more')
          .style({
            width: sp * 7,
            height: sp * 7,
            borderRadius: NativeTokens.nativeMetrics.radiusPill,
            borderWidth: 2,
            borderStyle: 'solid',
            borderColor: theme.line,
            backgroundColor: theme.surface,
            alignItems: 'center',
            justifyContent: 'center',
            marginLeft: -6,
          })
          .children(
            h.text
              .style({
                fontFamily: NativeTokens.nativeMetrics.fontFamily,
                fontSize: NativeTokens.nativeMetrics.textCaption,
                fontWeight: '500',
                color: theme.fgMuted,
              })
              .children(`+${more}`),
          ),
    );
}

export function nativePillSwitch<M>(
  h: ThemedH<M>,
  theme: NativePalette,
  value: string,
  onChange: (next: string) => M,
) {
  const sp = NativeTokens.nativeMetrics.spacing;
  const options = [
    { value: 'all', label: 'All work' },
    { value: 'mine', label: 'My work' },
  ] as const;

  return h.view
    .prop('accessibilityRole', 'radiogroup')
    .prop('accessibilityLabel', 'Show')
    .style({
      flexDirection: 'row',
      alignItems: 'center',
      padding: 2,
      borderRadius: NativeTokens.nativeMetrics.radiusPill,
      backgroundColor: theme.press,
    })
    .children(
      options.map((o) => {
        const on = value === o.value;
        return Pressable(h, { onPress: onChange(o.value) })
          .key(o.value)
          .prop('accessible', true)
          .prop('accessibilityRole', 'radio')
          .prop('accessibilityLabel', o.label)
          .prop('accessibilityState', { checked: on })
          .style({
            paddingHorizontal: sp * 3.5,
            paddingVertical: sp * 1.5,
            borderRadius: NativeTokens.nativeMetrics.radiusPill,
            backgroundColor: on ? theme.bg : 'transparent',
          })
          .children(
            h.text
              .style({
                fontFamily: NativeTokens.nativeMetrics.fontFamily,
                fontSize: NativeTokens.nativeMetrics.textLabel,
                fontWeight: '500',
                color: on ? theme.fg : theme.fgMuted,
              })
              .children(o.label),
          );
      }),
    );
}

function nativeMoveButton(
  h: ThemedH<BoardMessage>,
  theme: NativePalette,
  task: BoardTask,
  dir: -1 | 1,
) {
  const target = task.stage + dir;
  const disabled = target < 0 || target >= BlockProjectBoardData.STAGES.length;
  let label = `Move "${task.title}" to ${BlockProjectBoardData.STAGES[target]}`;
  if (disabled) {
    label = dir < 0 ? 'Already in the first stage' : 'Already done';
  }
  return button(h, {
    variant: 'ghost',
    size: 'icon-sm',
    disabled,
    onPress: BlockProjectBoardState.BlockProjectBoardMessage.Moved({ id: task.id, dir }),
  })
    .key(`${task.id}-${dir}`)
    .prop('accessibilityLabel', label)
    .children(
      icon(h, {
        icon: dir < 0 ? ArrowLeft : ArrowRight,
        size: 16,
        color: disabled ? theme.fgMuted : theme.fg,
      }),
    );
}

export function nativeTaskCard(h: ThemedH<BoardMessage>, theme: NativePalette, task: BoardTask) {
  const sp = NativeTokens.nativeMetrics.spacing;
  const tone = BlockProjectBoardData.TAGS[task.tag] ?? 'blue';
  const doneTask = task.stage === BlockProjectBoardData.STAGES.length - 1;
  const owner = BlockProjectBoardData.PEOPLE[task.owner];

  return h.view
    .key(task.id)
    .style({
      flexDirection: 'column',
      gap: sp * 2,
      borderRadius: sp * 3,
      borderWidth: 1,
      borderStyle: 'solid',
      borderColor: theme.line,
      backgroundColor: theme.surface,
      padding: sp * 3,
    })
    .children(
      h.view
        .style({ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' })
        .children(
          h.view.style({ flexDirection: 'row', alignItems: 'center', gap: 6 }).children(
            h.view.style({
              width: sp * 2,
              height: sp * 2,
              borderRadius: NativeTokens.nativeMetrics.radiusPill,
              backgroundColor: nativeColor(BlockProjectBoardData.TONE_COLOR[tone]),
            }),
            h.text
              .style({
                fontFamily: NativeTokens.nativeMetrics.fontFamily,
                fontSize: NativeTokens.nativeMetrics.textCaption,
                color: theme.fgMuted,
              })
              .children(task.tag),
          ),
          h.view.style({ flexDirection: 'row', alignItems: 'center', gap: sp }).children(
            icon(h, { icon: Calendar, size: 14, color: theme.fgMuted }),
            h.text
              .style({
                fontFamily: NativeTokens.nativeMetrics.fontFamily,
                fontSize: NativeTokens.nativeMetrics.textCaption,
                color: theme.fgMuted,
              })
              .children(task.date),
          ),
        ),
      h.text
        .style({
          fontFamily: NativeTokens.nativeMetrics.fontFamily,
          fontSize: NativeTokens.nativeMetrics.textLabel,
          fontWeight: '500',
          color: doneTask ? theme.fgMuted : theme.fg,
          ...(doneTask ? { textDecorationLine: 'line-through' } : {}),
        })
        .children(task.title),
      h.view.style({ flexDirection: 'row', alignItems: 'center', gap: sp * 2 }).children(
        owner && nativeInitials(h, theme, owner),
        h.view.style({ flexDirection: 'row', alignItems: 'center', gap: sp }).children(
          icon(h, { icon: MessageSquare, size: 14, color: theme.fgMuted }),
          h.text
            .style({
              fontFamily: NativeTokens.nativeMetrics.fontFamily,
              fontSize: NativeTokens.nativeMetrics.textCaption,
              color: theme.fgMuted,
            })
            .children(String(task.comments)),
        ),
        h.view
          .style({ marginLeft: 'auto', flexDirection: 'row', gap: 2 })
          .children(nativeMoveButton(h, theme, task, -1), nativeMoveButton(h, theme, task, 1)),
      ),
    );
}

export function nativeAddForm(h: ThemedH<BoardMessage>, theme: NativePalette, draft: string) {
  const sp = NativeTokens.nativeMetrics.spacing;
  return h.view
    .key('add-form')
    .style({
      flexDirection: 'column',
      gap: sp * 2,
      borderRadius: sp * 3,
      borderWidth: 1,
      borderStyle: 'dashed',
      borderColor: theme.line,
      padding: sp * 2,
    })
    .children(
      input(h, {})
        .prop('accessibilityLabel', 'New task title')
        .prop('placeholder', 'What needs doing?')
        .value(draft)
        .on('input', ({ value }) =>
          BlockProjectBoardState.BlockProjectBoardMessage.EditedDraft({ value }),
        ),
      h.view.style({ flexDirection: 'row', justifyContent: 'flex-end', gap: sp * 2 }).children(
        button(h, {
          variant: 'ghost',
          size: 'sm',
          onPress: BlockProjectBoardState.BlockProjectBoardMessage.ClosedAdd(),
        }).children('Done'),
        button(h, {
          size: 'sm',
          disabled: draft.trim() === '',
          onPress: BlockProjectBoardState.BlockProjectBoardMessage.Added(),
        })
          .prop('accessibilityLabel', 'Add')
          .children('Add'),
      ),
    );
}
