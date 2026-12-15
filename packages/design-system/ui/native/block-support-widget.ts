import { Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import type { BlockSupportWidgetOptions } from '@repo/design-system/ui/block-support-widget-options';
import * as BlockSupportWidgetState from '@repo/design-system/ui/block-support-widget-state';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import { icon } from '@repo/design-system/ui/native/icon';
import * as BlockSupportWidgetPanes from '@repo/design-system/ui/native/internal/block-support-widget-panes';
import * as BlockSupportWidgetViews from '@repo/design-system/ui/native/internal/block-support-widget-views';
import { blockChrome } from '@repo/design-system/ui/native/styles/block-chrome';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { ChevronLeft, MessageCircle, X } from 'lucide';

const Control = Native.component({
  ...BlockSupportWidgetState.blockSupportWidgetSpec,
  reads: Theme.nativeThemeReads,
}).make({
  ...BlockSupportWidgetState.blockSupportWidgetState,
  view: (h, model) => {
    const { theme } = h.reads;
    const chrome = blockChrome(theme);
    const { searching, hits, article } = BlockSupportWidgetState.blockSupportWidgetView(model);
    const sp = NativeTokens.nativeMetrics.spacing;

    const activePane = () => {
      if (model.view === 'home') {
        return BlockSupportWidgetViews.nativeWidgetHome(h, theme, {
          query: model.query,
          searching,
          hits,
          unread: model.unread,
        });
      }
      return model.view === 'article'
        ? BlockSupportWidgetPanes.nativeWidgetArticle(h, theme, article, model.helpful)
        : BlockSupportWidgetPanes.nativeWidgetChat(h, theme, {
            chat: model.chat,
            typing: model.typing,
            draft: model.draft,
          });
    };

    const panel = model.open
      ? h.view
          .key('panel')
          .prop('accessibilityLabel', 'Fernhill help')
          .style({
            position: 'absolute',
            right: sp * 4,
            bottom: 82,
            width: 340,
            height: 440,
            borderRadius: sp * 4,
            borderWidth: 1,
            borderColor: theme.line,
            backgroundColor: theme.surfaceRaised,
            overflow: 'hidden',
            flexDirection: 'column',
          })
          .children(
            model.view === 'home'
              ? h.view
                  .style({
                    height: sp * 12,
                    justifyContent: 'center',
                    paddingHorizontal: sp * 4,
                    borderBottomWidth: 1,
                    borderColor: theme.line,
                  })
                  .children(
                    h.text
                      .style({
                        fontFamily: NativeTokens.nativeMetrics.fontFamily,
                        fontSize: 14,
                        fontWeight: '600',
                        color: theme.fg,
                      })
                      .children('Fernhill help'),
                  )
              : h.view
                  .style({
                    height: sp * 12,
                    justifyContent: 'center',
                    paddingHorizontal: sp * 2,
                    borderBottomWidth: 1,
                    borderColor: theme.line,
                  })
                  .children(
                    Pressable(h, {
                      onPress: BlockSupportWidgetState.BlockSupportWidgetMessage.Back(),
                    })
                      .prop('accessible', true)
                      .prop('accessibilityRole', 'button')
                      .prop('accessibilityLabel', 'Back')
                      .style({
                        ...chrome.button.view,
                        ...chrome.h8.view,
                        alignSelf: 'flex-start',
                      })
                      .children(
                        icon(h, { icon: ChevronLeft, size: 16, color: theme.fg }),
                        h.text
                          .style({
                            fontFamily: NativeTokens.nativeMetrics.fontFamily,
                            fontSize: 14,
                            fontWeight: '600',
                            color: theme.fg,
                          })
                          .children('Back'),
                      ),
                  ),
            activePane(),
          )
      : null;

    return h.view
      .key('support-widget')
      .style({ ...chrome.card.view, height: 576, position: 'relative' })
      .children(
        BlockSupportWidgetViews.nativeWidgetPage(h, theme),
        panel,
        Pressable(h, {
          onPress: BlockSupportWidgetState.BlockSupportWidgetMessage.Toggled(),
          props: { pressedStyle: { opacity: 0.9 } },
        })
          .prop('accessible', true)
          .prop('accessibilityRole', 'button')
          .prop('accessibilityLabel', model.unread > 0 ? `Help, ${model.unread} unread` : 'Help')
          .prop('accessibilityState', { expanded: model.open })
          .style({
            position: 'absolute',
            right: sp * 4,
            bottom: sp * 4,
            width: sp * 12,
            height: sp * 12,
            borderRadius: NativeTokens.nativeMetrics.radiusPill,
            backgroundColor: theme.accent,
            alignItems: 'center',
            justifyContent: 'center',
          })
          .children(
            icon(h, { icon: model.open ? X : MessageCircle, size: 20, color: theme.onAccent }),
            model.unread > 0 &&
              !model.open &&
              h.view
                .style({
                  position: 'absolute',
                  top: -4,
                  right: -4,
                  width: sp * 5,
                  height: sp * 5,
                  borderRadius: NativeTokens.nativeMetrics.radiusPill,
                  backgroundColor: theme.errorTint,
                  alignItems: 'center',
                  justifyContent: 'center',
                })
                .children(
                  h.text
                    .style({
                      fontFamily: NativeTokens.nativeMetrics.fontFamily,
                      fontSize: 12,
                      fontWeight: '500',
                      color: theme.errorFg,
                    })
                    .children(String(model.unread)),
                ),
          ),
      );
  },
});

/**
 * Help launcher: open help from the corner of an app page, search articles,
 * read one or chat with the team.
 */
export function blockSupportWidget<M>(h: ThemedH<M>, options: BlockSupportWidgetOptions = {}) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: options.className === undefined ? {} : { className: options.className },
  });
}
