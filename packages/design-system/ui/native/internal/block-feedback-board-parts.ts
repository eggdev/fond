import { Pressable } from '@effect/ui-native/kit';
import * as BlockColors from '@repo/design-system/ui/block-colors';
import * as BlockFeedbackBoardData from '@repo/design-system/ui/block-feedback-board-data';
import * as BlockFeedbackBoardState from '@repo/design-system/ui/block-feedback-board-state';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import type { NativePalette } from '@repo/design-system/ui/native-tokens';
import { button } from '@repo/design-system/ui/native/button';
import { input } from '@repo/design-system/ui/native/input';
import { nativeColor } from '@repo/design-system/ui/native/internal/block-color';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export function nativeFeedbackForm(
  h: ThemedH<typeof BlockFeedbackBoardState.BlockFeedbackBoardMessage.Type>,
  theme: NativePalette,
  idea: string,
  selectedArea: string,
) {
  const sp = NativeTokens.nativeMetrics.spacing;
  return h.view
    .key('new-form')
    .style({
      flexDirection: 'column',
      gap: sp * 4,
      paddingHorizontal: sp * 5,
      paddingVertical: sp * 4,
      borderWidth: 0,
      borderTopWidth: 1,
      borderStyle: 'solid',
      borderColor: theme.line,
    })
    .children(
      h.view.style({ flexDirection: 'column', gap: 6 }).children(
        h.text
          .style({
            fontFamily: NativeTokens.nativeMetrics.fontFamily,
            fontSize: NativeTokens.nativeMetrics.textLabel,
            fontWeight: '500',
            color: theme.fg,
          })
          .children('Your idea'),
        input(h, {})
          .prop('accessibilityLabel', 'Your idea')
          .prop('placeholder', "For example, reminders in the patient's own language")
          .prop('value', idea)
          .on('input', ({ value }: { readonly value: string }) =>
            BlockFeedbackBoardState.BlockFeedbackBoardMessage.IdeaTyped({ value }),
          ),
      ),
      h.view.style({ flexDirection: 'column', gap: sp * 2 }).children(
        h.text
          .style({
            fontFamily: NativeTokens.nativeMetrics.fontFamily,
            fontSize: NativeTokens.nativeMetrics.textLabel,
            fontWeight: '500',
            color: theme.fg,
          })
          .children('Area'),
        h.view.style({ flexDirection: 'row', flexWrap: 'wrap', gap: sp * 2 }).children(
          ...BlockFeedbackBoardData.FEEDBACK_AREAS.map((area) => {
            const on = area.id === selectedArea;
            return Pressable(h, {
              onPress: BlockFeedbackBoardState.BlockFeedbackBoardMessage.AreaPicked({
                id: area.id,
                focus: false,
              }),
              props: { pressedStyle: { opacity: 0.85 } },
            })
              .key(`area-${area.id}`)
              .prop('accessible', true)
              .prop('accessibilityRole', 'radio')
              .prop('accessibilityLabel', area.label)
              .prop('accessibilityState', { checked: on })
              .style({
                flexDirection: 'row',
                alignItems: 'center',
                gap: sp * 2,
                height: sp * 9,
                paddingHorizontal: sp * 4,
                borderRadius: NativeTokens.nativeMetrics.radiusPill,
                borderWidth: 1,
                borderStyle: 'solid',
                borderColor: on ? theme.fg : theme.line,
              })
              .children(
                h.view.style({
                  width: 10,
                  height: 10,
                  borderRadius: 3,
                  backgroundColor: nativeColor(BlockColors.hueColors[area.hue].fill),
                }),
                h.text
                  .style({
                    fontFamily: NativeTokens.nativeMetrics.fontFamily,
                    fontSize: NativeTokens.nativeMetrics.textLabel,
                    color: on ? theme.fg : theme.fgMuted,
                  })
                  .children(area.label),
              );
          }),
        ),
      ),
      h.view.style({ flexDirection: 'row', justifyContent: 'flex-end', gap: sp * 2 }).children(
        button(h, {
          variant: 'ghost',
          label: 'Cancel',
          onPress: BlockFeedbackBoardState.BlockFeedbackBoardMessage.Cancelled(),
        }).children('Cancel'),
        button(h, {
          label: 'Post idea',
          disabled: idea.trim() === '',
          onPress: BlockFeedbackBoardState.BlockFeedbackBoardMessage.Posted(),
        }).children('Post idea'),
      ),
    );
}
