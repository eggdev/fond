import type { BlockSupportWidgetOptions } from '@repo/design-system/ui/block-support-widget-options';
import * as BlockSupportWidgetState from '@repo/design-system/ui/block-support-widget-state';
import { blockChrome } from '@repo/design-system/ui/styles/block-chrome';
import { icon } from '@repo/design-system/ui/web/icon';
import { blockChromeWeb } from '@repo/design-system/ui/web/internal/block-chrome.stylex';
import * as BlockSupportWidgetMount from '@repo/design-system/ui/web/internal/block-support-widget-mount';
import * as BlockSupportWidgetViews from '@repo/design-system/ui/web/internal/block-support-widget-views';
import { blockSupportWidgetWeb as web } from '@repo/design-system/ui/web/internal/block-support-widget.stylex';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';
import { ChevronLeft, MessageCircle, X } from 'lucide';

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className;

const Control = Html.component(BlockSupportWidgetState.blockSupportWidgetSpec).make({
  ...BlockSupportWidgetState.blockSupportWidgetState,
  view: (h, model) => {
    const { searching, hits, article } = BlockSupportWidgetState.blockSupportWidgetView(model);
    const activePane = () => {
      if (model.view === 'home') {
        return BlockSupportWidgetViews.widgetHomeView(h, {
          query: model.query,
          pick: model.pick,
          searching,
          hits,
          unread: model.unread,
        });
      }
      return model.view === 'article'
        ? BlockSupportWidgetViews.widgetArticleView(h, article, model.helpful)
        : BlockSupportWidgetViews.widgetChatView(h, {
            chat: model.chat,
            typing: model.typing,
            draft: model.draft,
          });
    };

    const panel = model.open
      ? h.div
          .key('panel')
          .attrs({ id: 'support-widget-panel', role: 'dialog', 'aria-label': 'Fernhill help' })
          .class(css(web.panel))
          .on(
            'keydown',
            ({ key }: { readonly key: string }) =>
              key === 'Escape'
                ? BlockSupportWidgetState.BlockSupportWidgetMessage.Closed()
                : undefined,
            { preventDefault: false },
          )
          .onMount(
            BlockSupportWidgetMount.scrollTopOnChange({ view: `${model.view}-${model.article}` }),
          )
          .children(
            model.view === 'home'
              ? h.div
                  .class(css(web.panelHeader))
                  .children(h.h2.class(css(web.panelTitle)).children('Fernhill help'))
              : h.div.class(css(web.panelHeader, web.panelHeaderBack)).children(
                  h.button
                    .attrs({ type: 'button', 'data-focus': 'back' })
                    .class(
                      css(
                        blockChrome.button,
                        blockChrome.h8,
                        blockChrome.ghostOnFg,
                        blockChrome.semibold,
                        blockChromeWeb.interactive,
                        blockChromeWeb.buttonReset,
                      ),
                    )
                    .on('click', BlockSupportWidgetState.BlockSupportWidgetMessage.Back())
                    .children(icon(h, { icon: ChevronLeft, size: 16 }), 'Back'),
                ),
            activePane(),
          )
      : null;

    return h.section
      .attr('aria-label', 'Fernhill with a help launcher')
      .class(css(web.shell), h.props.className)
      .onMount(
        BlockSupportWidgetMount.focusMover({ seq: model.focusSeq, target: model.focusTarget }),
      )
      .children(
        BlockSupportWidgetViews.widgetPageView(h),
        panel,
        h.button
          .attrs({
            type: 'button',
            'data-focus': 'launcher',
            'aria-label': model.unread > 0 ? `Help, ${model.unread} unread` : 'Help',
            'aria-expanded': model.open ? 'true' : 'false',
            'aria-controls': 'support-widget-panel',
          })
          .class(css(web.launcher))
          .on('click', BlockSupportWidgetState.BlockSupportWidgetMessage.Toggled())
          .children(
            icon(h, { icon: model.open ? X : MessageCircle, size: 20 }),
            model.unread > 0 &&
              !model.open &&
              h.span
                .attr('aria-hidden', 'true')
                .class(css(web.launcherBadge))
                .children(String(model.unread)),
          ),
      );
  },
});

/**
 * Help launcher: open help from the corner of an app page, search articles,
 * read one or chat with the team.
 */
export function blockSupportWidget<M>(h: Html.H<M>, options: BlockSupportWidgetOptions = {}) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: options.className === undefined ? {} : { className: options.className },
  });
}
