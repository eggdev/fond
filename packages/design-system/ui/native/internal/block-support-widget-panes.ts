import { Pressable } from '@effect/ui-native/kit';
import * as BlockSupportWidgetData from '@repo/design-system/ui/block-support-widget-data';
import type { ExportArticle } from '@repo/design-system/ui/block-support-widget-data';
import * as BlockSupportWidgetState from '@repo/design-system/ui/block-support-widget-state';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import type { NativePalette } from '@repo/design-system/ui/native-tokens';
import { icon } from '@repo/design-system/ui/native/icon';
import { input } from '@repo/design-system/ui/native/input';
import * as BlockSupportWidgetViews from '@repo/design-system/ui/native/internal/block-support-widget-views';
import { blockChrome } from '@repo/design-system/ui/native/styles/block-chrome';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { Send, ThumbsDown, ThumbsUp } from 'lucide';

type H = ThemedH<typeof BlockSupportWidgetState.BlockSupportWidgetMessage.Type>;
const sp = NativeTokens.nativeMetrics.spacing;

export function nativeWidgetArticle(
  h: H,
  theme: NativePalette,
  article: ExportArticle | undefined,
  helpful: string,
) {
  if (!article) {
    return null;
  }
  const chrome = blockChrome(theme);
  return h.view
    .key('article')
    .style({ flex: 1, flexDirection: 'column' })
    .children(
      h.scroll
        .style({ flex: 1 })
        .prop('contentContainerStyle', { padding: sp * 4, gap: sp * 2 })
        .children(
          h.text
            .style({
              fontFamily: NativeTokens.nativeMetrics.fontFamily,
              fontSize: 16,
              fontWeight: '600',
              color: theme.fg,
            })
            .children(article.title),
          ...article.sections
            .flatMap((s) => s.body)
            .map((p, i) =>
              h.text
                .key(`p${i}`)
                .style({
                  fontFamily: NativeTokens.nativeMetrics.fontFamily,
                  fontSize: 14,
                  lineHeight: 20,
                  color: theme.fg,
                })
                .children(p),
            ),
        ),
      h.view
        .style({
          marginHorizontal: sp * 4,
          paddingVertical: sp * 3,
          borderTopWidth: 1,
          borderColor: theme.line,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
        })
        .children(
          helpful === ''
            ? h.view
                .key('ask')
                .style({
                  flex: 1,
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                })
                .children(
                  h.text
                    .style({
                      fontFamily: NativeTokens.nativeMetrics.fontFamily,
                      fontSize: 14,
                      color: theme.fgMuted,
                    })
                    .children('Did this help?'),
                  h.view.style({ flexDirection: 'row', gap: sp * 2 }).children(
                    Pressable(h, {
                      onPress: BlockSupportWidgetState.BlockSupportWidgetMessage.Helpful({
                        value: 'yes',
                      }),
                    })
                      .prop('accessible', true)
                      .prop('accessibilityRole', 'button')
                      .prop('accessibilityLabel', 'Yes')
                      .style({ ...chrome.button.view, ...chrome.h8.view, ...chrome.outline.view })
                      .children(
                        icon(h, { icon: ThumbsUp, size: 16, color: theme.fg }),
                        h.text.style(chrome.outline.text).children('Yes'),
                      ),
                    Pressable(h, {
                      onPress: BlockSupportWidgetState.BlockSupportWidgetMessage.Helpful({
                        value: 'no',
                      }),
                    })
                      .prop('accessible', true)
                      .prop('accessibilityRole', 'button')
                      .prop('accessibilityLabel', 'No')
                      .style({ ...chrome.button.view, ...chrome.h8.view, ...chrome.outline.view })
                      .children(
                        icon(h, { icon: ThumbsDown, size: 16, color: theme.fg }),
                        h.text.style(chrome.outline.text).children('No'),
                      ),
                  ),
                )
            : h.text
                .key('thanks')
                .prop('accessibilityLiveRegion', 'polite')
                .style({
                  fontFamily: NativeTokens.nativeMetrics.fontFamily,
                  fontSize: 14,
                  color: theme.fgMuted,
                })
                .children(
                  helpful === 'yes'
                    ? 'Thanks. Glad it helped.'
                    : 'Thanks. Chat with the team if you are still stuck.',
                ),
        ),
    );
}

export function nativeWidgetChat(
  h: H,
  theme: NativePalette,
  opts: {
    readonly chat: ReadonlyArray<{
      readonly id: string;
      readonly from: string;
      readonly text: string;
    }>;
    readonly typing: boolean;
    readonly draft: string;
  },
) {
  const chrome = blockChrome(theme);
  const canSend = opts.draft.trim() !== '';
  return h.view
    .key('chat')
    .style({ flex: 1, flexDirection: 'column' })
    .children(
      h.scroll
        .style({ flex: 1 })
        .prop('contentContainerStyle', { padding: sp * 3, gap: sp * 2 })
        .children(
          ...opts.chat.map((c) => {
            const mine = c.from === 'me';
            return h.view
              .key(c.id)
              .style({
                flexDirection: 'row',
                alignItems: 'flex-end',
                justifyContent: mine ? 'flex-end' : 'flex-start',
                gap: sp * 2,
              })
              .children(
                !mine && BlockSupportWidgetViews.nativeAgentAvatar(h, true),
                h.view
                  .style({
                    maxWidth: '80%',
                    borderRadius: sp * 4,
                    paddingHorizontal: sp * 3.5,
                    paddingVertical: sp * 2,
                    ...(mine
                      ? { backgroundColor: theme.accent, borderTopRightRadius: sp * 1.5 }
                      : {
                          backgroundColor: theme.bg,
                          borderWidth: 1,
                          borderColor: theme.line,
                          borderTopLeftRadius: sp * 1.5,
                        }),
                  })
                  .children(
                    h.text
                      .style({
                        fontFamily: NativeTokens.nativeMetrics.fontFamily,
                        fontSize: 14,
                        color: mine ? theme.onAccent : theme.fg,
                      })
                      .children(c.text),
                  ),
              );
          }),
          opts.typing &&
            h.view
              .key('typing')
              .prop('accessibilityLiveRegion', 'polite')
              .style({ flexDirection: 'row', alignItems: 'flex-end', gap: sp * 2 })
              .children(
                BlockSupportWidgetViews.nativeAgentAvatar(h, true),
                h.view
                  .style({
                    borderRadius: sp * 4,
                    borderTopLeftRadius: sp * 1.5,
                    borderWidth: 1,
                    borderColor: theme.line,
                    backgroundColor: theme.bg,
                    paddingHorizontal: sp * 3,
                    paddingVertical: sp * 2,
                  })
                  .children(
                    h.text
                      .style({
                        fontFamily: NativeTokens.nativeMetrics.fontFamily,
                        fontSize: 12,
                        color: theme.fgMuted,
                      })
                      .children(`${BlockSupportWidgetData.AGENT.first} is writing`),
                  ),
              ),
        ),
      h.view
        .style({
          flexDirection: 'row',
          alignItems: 'center',
          gap: sp * 2,
          padding: sp * 3,
          borderTopWidth: 1,
          borderColor: theme.line,
        })
        .children(
          input(h, {})
            .prop('accessibilityLabel', 'Message the team')
            .prop('placeholder', 'Write a message')
            .prop('value', opts.draft)
            .style({ flex: 1, backgroundColor: theme.bg })
            .on('input', ({ value }) =>
              BlockSupportWidgetState.BlockSupportWidgetMessage.ChatTyped({ value }),
            ),
          (canSend
            ? Pressable(h, {
                onPress: BlockSupportWidgetState.BlockSupportWidgetMessage.ChatSent(),
              })
            : h.view
          )
            .prop('accessible', true)
            .prop('accessibilityRole', 'button')
            .prop('accessibilityLabel', 'Send')
            .prop('accessibilityState', { disabled: !canSend })
            .style({
              ...chrome.button.view,
              ...chrome.h9.view,
              ...chrome.primary.view,
              ...(!canSend && chrome.disabled.view),
            })
            .children(icon(h, { icon: Send, size: 16, color: theme.onAccent })),
        ),
    );
}
