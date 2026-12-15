import * as BlockColors from '@repo/design-system/ui/block-colors';
import * as BlockSupportConversationData from '@repo/design-system/ui/block-support-conversation-data';
import type { ConvMessage } from '@repo/design-system/ui/block-support-conversation-data';
import type { BlockSupportConversationOptions } from '@repo/design-system/ui/block-support-conversation-options';
import * as BlockSupportConversationState from '@repo/design-system/ui/block-support-conversation-state';
import { blockChrome } from '@repo/design-system/ui/styles/block-chrome';
import { icon } from '@repo/design-system/ui/web/icon';
import { blockChromeWeb } from '@repo/design-system/ui/web/internal/block-chrome.stylex';
import * as BlockSupportConversationMount from '@repo/design-system/ui/web/internal/block-support-conversation-mount';
import { blockSupportConversationWeb as web } from '@repo/design-system/ui/web/internal/block-support-conversation.stylex';
import { textarea } from '@repo/design-system/ui/web/textarea';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';
import { CheckCheck, ChevronRight, CircleCheck, Paperclip, Send, X } from 'lucide';

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className;

const Control = Html.component(BlockSupportConversationState.blockSupportConversationSpec).make({
  ...BlockSupportConversationState.blockSupportConversationState,
  view: (h, model) => {
    const { lastMine, canSend, keep } =
      BlockSupportConversationState.blockSupportConversationView(model);
    const agentTone = BlockColors.hueColors[BlockSupportConversationData.AGENT.hue];
    const avatar = (large = false) =>
      h.span
        .attr('aria-hidden', 'true')
        .class(css(web.avatar, large && web.avatarLg))
        .style({
          backgroundColor: BlockColors.withAlpha(agentTone.fill, 0.2),
          color: agentTone.ink,
        })
        .children(BlockSupportConversationData.AGENT.initials);

    const outlineBtn = css(
      blockChrome.button,
      blockChrome.h8,
      blockChrome.outline,
      blockChrome.semibold,
      blockChromeWeb.interactive,
      blockChromeWeb.buttonReset,
      blockChromeWeb.hoverFill,
    );

    const item = (m: ConvMessage, i: number) => {
      const prev = model.messages[i - 1];
      if (m.from === 'note') {
        return h.li
          .key(m.id)
          .class(css(web.noteRow))
          .children(h.span.class(css(web.noteText)).children(m.text));
      }
      const mine = m.from === 'me';
      const first = prev === undefined || prev.from !== m.from;
      const sender = mine ? 'You' : BlockSupportConversationData.AGENT.name;
      return h.li
        .key(m.id)
        .class(css(web.msgRow, mine && web.msgMine, first ? web.msgFirst : web.msgNext))
        .children(
          h.span.class(css(web.avatarSlot)).children(!mine && first && avatar()),
          h.div.class(css(web.msgCol, mine ? web.msgColMine : web.msgColAgent)).children(
            first
              ? h.p
                  .class(css(web.senderLine))
                  .children(
                    h.span.class(css(web.senderName)).children(sender),
                    ` ${BlockSupportConversationData.hhmm(m.at)}`,
                  )
              : h.span
                  .class(css(blockChromeWeb.srOnly))
                  .children(`${sender}, ${BlockSupportConversationData.hhmm(m.at)}`),
            h.div
              .class(css(web.bubble, mine ? web.bubbleMine : web.bubbleAgent))
              .children(
                m.image !== '' &&
                  h.img
                    .attrs({ src: m.image, alt: 'Picture you sent' })
                    .class(css(web.msgImg, m.text !== '' && web.msgImgGap)),
                m.text,
              ),
            m.action !== '' &&
              h.button
                .attr('type', 'button')
                .class(outlineBtn)
                .on(
                  'click',
                  BlockSupportConversationState.BlockSupportConversationMessage.OpenedSessions(),
                )
                .children(m.action, icon(h, { icon: ChevronRight, size: 14 })),
            mine &&
              lastMine?.id === m.id &&
              model.seen &&
              !model.resolved &&
              h.span
                .class(css(web.seenLine))
                .children(
                  icon(h, { icon: CheckCheck, size: 14 }),
                  `Seen by ${BlockSupportConversationData.AGENT.first}`,
                ),
          ),
        );
    };

    return h.section
      .attr('aria-labelledby', 'support-conversation-title')
      .class(css(blockChrome.card), h.props.className)
      .children(
        h.header.class(css(blockChrome.header, web.headerWrap)).children(
          h.div
            .class(css(web.headerIdentity))
            .children(
              avatar(true),
              h.div
                .class(css(blockChrome.headerLead))
                .children(
                  h.h2
                    .attr('id', 'support-conversation-title')
                    .class(css(blockChrome.title, blockChromeWeb.truncate))
                    .children('Wrong clinic on Tuesday sessions'),
                  h.p
                    .class(css(blockChrome.subtitle, blockChromeWeb.truncate))
                    .children(
                      `${BlockSupportConversationData.AGENT.name}, Fernhill support. Usually replies in 4 minutes`,
                    ),
                ),
            ),
          model.resolved
            ? h.button
                .key('reopen')
                .attr('type', 'button')
                .class(outlineBtn)
                .on(
                  'click',
                  BlockSupportConversationState.BlockSupportConversationMessage.Resolved(),
                )
                .children('Reopen')
            : h.button
                .key('resolve')
                .attr('type', 'button')
                .class(
                  css(
                    blockChrome.button,
                    blockChrome.h8,
                    blockChrome.primary,
                    blockChrome.semibold,
                    blockChromeWeb.interactive,
                    blockChromeWeb.buttonReset,
                  ),
                )
                .on(
                  'click',
                  BlockSupportConversationState.BlockSupportConversationMessage.Resolved(),
                )
                .children(icon(h, { icon: CircleCheck, size: 16 }), 'Resolve'),
        ),
        h.div
          .attrs({ tabindex: '0', 'aria-label': 'Conversation' })
          .class(css(web.scrollArea, blockChromeWeb.noScrollbar))
          .onMount(
            BlockSupportConversationMount.stickToBottom({
              count: model.messages.length + (model.typing ? 1 : 0),
            }),
          )
          .children(
            h.div
              .attrs({ role: 'separator', 'aria-label': 'Today' })
              .class(css(web.daySep))
              .children(h.span.class(css(web.dayLine)), 'Today', h.span.class(css(web.dayLine))),
            h.div.attrs({ role: 'log', 'aria-label': 'Messages', 'aria-live': 'polite' }).children(
              h.ol.class(css(web.logList)).children(
                ...model.messages.map(item),
                model.typing &&
                  h.li
                    .key('typing')
                    .class(css(web.typingRow))
                    .children(
                      h.span.class(css(web.avatarSlot)).children(avatar()),
                      h.div
                        .attr('role', 'status')
                        .class(css(web.typingBubble))
                        .children(
                          h.span
                            .attr('aria-hidden', 'true')
                            .class(css(web.typingDots))
                            .children(
                              [0, 150, 300].map((delay) =>
                                h.span
                                  .key(`dot-${delay}`)
                                  .class(css(web.typingDot))
                                  .style({ animationDelay: `${delay}ms` }),
                              ),
                            ),
                          `${BlockSupportConversationData.AGENT.first} is writing`,
                        ),
                    ),
              ),
            ),
          ),
        !model.resolved &&
          h.ul
            .attr('aria-label', 'Quick replies')
            .class(css(web.quickList, blockChromeWeb.noScrollbar))
            .children(
              model.quick.map((q) =>
                h.li
                  .key(`q-${q}`)
                  .class(css(web.quickItem))
                  .children(
                    h.button
                      .attr('type', 'button')
                      .class(outlineBtn)
                      .on(
                        'click',
                        BlockSupportConversationState.BlockSupportConversationMessage.Quick({
                          text: q,
                        }),
                      )
                      .children(q),
                  ),
              ),
            ),
        h.form
          .class(css(web.composer))
          .on('submit', BlockSupportConversationState.BlockSupportConversationMessage.Sent(), {
            preventDefault: true,
          })
          .onMount(BlockSupportConversationMount.imagePicker({ url: model.url, keep }))
          .children(
            model.url !== '' &&
              h.div
                .key('preview')
                .class(css(web.preview))
                .children(
                  h.img
                    .attrs({ src: model.url, alt: `Preview of ${model.fileName}` })
                    .class(css(web.previewImg)),
                  h.div
                    .class(css(web.previewMeta))
                    .children(
                      h.span
                        .class(css(web.previewName, blockChromeWeb.truncate))
                        .children(model.fileName),
                      h.span
                        .class(css(web.previewSize))
                        .children(BlockSupportConversationData.kb(model.fileSize)),
                    ),
                  h.button
                    .attrs({ type: 'button', 'aria-label': `Remove ${model.fileName}` })
                    .class(
                      css(
                        blockChrome.button,
                        blockChrome.h8,
                        blockChrome.ghost,
                        blockChromeWeb.interactive,
                        blockChromeWeb.buttonReset,
                      ),
                    )
                    .on(
                      'click',
                      BlockSupportConversationState.BlockSupportConversationMessage.RemovedFile(),
                    )
                    .children(icon(h, { icon: X, size: 16 })),
                ),
            model.error !== '' &&
              h.p
                .key('error')
                .attr('role', 'alert')
                .class(css(web.errorText))
                .children(model.error),
            h.div.class(css(web.inputRow)).children(
              h.label
                .attr('for', 'support-conversation-file')
                .class(
                  css(
                    web.attachLabel,
                    blockChromeWeb.interactive,
                    model.resolved && blockChrome.disabled,
                    model.resolved && blockChromeWeb.disabled,
                  ),
                )
                .children(
                  icon(h, { icon: Paperclip, size: 16 }),
                  h.span.class(css(blockChromeWeb.srOnly)).children('Attach a picture'),
                  h.input
                    .attrs({
                      id: 'support-conversation-file',
                      type: 'file',
                      accept: 'image/*',
                    })
                    .disabled(model.resolved)
                    .class(css(blockChromeWeb.srOnly)),
                ),
              h.label
                .attr('for', 'support-conversation-reply')
                .class(css(blockChromeWeb.srOnly))
                .children('Reply to Fernhill support'),
              textarea(h, { disabled: model.resolved })
                .attrs({
                  id: 'support-conversation-reply',
                  rows: '1',
                  placeholder: model.resolved
                    ? 'Reopen the conversation to reply.'
                    : 'Write a reply',
                })
                .class(css(web.textarea))
                .value(model.draft)
                .on('input', ({ value }: { readonly value: string }) =>
                  BlockSupportConversationState.BlockSupportConversationMessage.Typed({ value }),
                )
                .onMount(BlockSupportConversationMount.enterToSend({ enabled: canSend })),
              h.button
                .attrs({ type: 'submit', 'aria-label': 'Send' })
                .disabled(!canSend)
                .class(
                  css(
                    blockChrome.button,
                    blockChrome.h9,
                    blockChrome.primary,
                    blockChromeWeb.interactive,
                    blockChromeWeb.buttonReset,
                    !canSend && blockChrome.disabled,
                    !canSend && blockChromeWeb.disabled,
                  ),
                )
                .children(icon(h, { icon: Send, size: 16 })),
            ),
            model.resolved &&
              h.p.class(css(web.resolvedHint)).children('Reopen the conversation to reply.'),
          ),
      );
  },
});

/**
 * Support conversation: reply to a support agent, attach a picture, and
 * resolve the thread once it is fixed.
 */
export function blockSupportConversation<M>(
  h: Html.H<M>,
  options: BlockSupportConversationOptions = {},
) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: options.className === undefined ? {} : { className: options.className },
  });
}
