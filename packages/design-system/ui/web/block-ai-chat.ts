import type { BlockAiChatOptions } from '@repo/design-system/ui/block-ai-chat-options';
import * as BlockAiChatState from '@repo/design-system/ui/block-ai-chat-state';
import type { ChatModel } from '@repo/design-system/ui/block-ai-chat-state';
import * as BlockColors from '@repo/design-system/ui/block-colors';
import * as BlockReplyData from '@repo/design-system/ui/block-reply-data';
import * as MenuNodes from '@repo/design-system/ui/menu-nodes';
import { agentKit } from '@repo/design-system/ui/styles/agent-kit';
import { blockAiChat as styles } from '@repo/design-system/ui/styles/block-ai-chat';
import { textField } from '@repo/design-system/ui/styles/text-field';
import { dropdownMenu } from '@repo/design-system/ui/web/dropdown-menu';
import { icon } from '@repo/design-system/ui/web/icon';
import * as AgentKit from '@repo/design-system/ui/web/internal/agent-kit';
import { chatMount } from '@repo/design-system/ui/web/internal/block-ai-chat-mount';
import { turnView } from '@repo/design-system/ui/web/internal/block-ai-chat-turn';
import { blockAiChatWeb as web } from '@repo/design-system/ui/web/internal/block-ai-chat.stylex';
import * as BlockReplyParts from '@repo/design-system/ui/web/internal/block-reply-parts';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';
import { ChevronDown, MessageSquare, Plus, Sparkles } from 'lucide';

type KeyInfo = { readonly key: string; readonly shift: boolean; readonly composing: boolean };

/** Enter sends when there is something to send and no reply is on its way; otherwise it only keeps the line from breaking. */
const enter = (model: ChatModel, busy: boolean) =>
  !busy && model.draft.trim() !== ''
    ? BlockAiChatState.ChatMessage.Submitted()
    : BlockAiChatState.ChatMessage.Typed({ value: model.draft });

/** What a key in the message field does: Escape stops a reply, Enter sends, Shift+Enter breaks the line. */
const formKey = (e: KeyInfo, model: ChatModel, busy: boolean) => {
  if (e.key === 'Escape' && busy) {
    return BlockAiChatState.ChatMessage.Stopped();
  }
  return e.key === 'Enter' && !e.shift && !e.composing ? enter(model, busy) : undefined;
};

const Control = Html.component(BlockAiChatState.chatSpec).make({
  ...BlockAiChatState.chatState,
  view: (h, model) => {
    const v = BlockAiChatState.chatView(model);
    const { chat, busy } = v;
    const current = BlockReplyData.modelOf(model.modelId);
    const controls = h.div.class(AgentKit.css(styles.composerTools)).children(
      dropdownMenu(h, {
        key: 'chats',
        align: 'start',
        className: AgentKit.css(styles.menuChats),
        trigger: h.button
          .attr('type', 'button')
          .class(AgentKit.css(styles.chatButton, web.picker))
          .children(
            icon(h, { icon: MessageSquare, size: 16, color: 'var(--fg-muted)' }),
            chat.title,
            h.span.class(AgentKit.srOnly).children(', switch chat'),
            icon(h, { icon: ChevronDown, size: 14, color: 'var(--fg-muted)' }),
          ),
        nodes: [
          MenuNodes.menuLabel({}, 'Your chats'),
          MenuNodes.menuRadioGroup(
            {
              value: chat.id,
              onValueChange: (id: string) => BlockAiChatState.ChatMessage.PickedChat({ id }),
            },
            ...model.chats.map((c) => MenuNodes.menuRadioItem({ value: c.id, label: c.title })),
          ),
        ],
      }),
      h.div.class(AgentKit.css(styles.pickers)).children(
        dropdownMenu(h, {
          key: 'models',
          align: 'end',
          className: AgentKit.css(styles.menuModels),
          trigger: h.button
            .attr('type', 'button')
            .attr('aria-label', `Model: ${current.name}`)
            .class(AgentKit.css(styles.modelButton, web.picker))
            .children(
              h.span
                .attr('aria-hidden', 'true')
                .class(AgentKit.css(styles.dot))
                .style({ backgroundColor: current.dot }),
              h.span.class(AgentKit.css(styles.modelName)).children(current.name),
              icon(h, { icon: ChevronDown, size: 14, color: 'var(--fg-muted)' }),
            ),
          nodes: [
            MenuNodes.menuLabel({}, 'Model'),
            MenuNodes.menuRadioGroup(
              {
                value: model.modelId,
                onValueChange: (id: string) => BlockAiChatState.ChatMessage.PickedModel({ id }),
              },
              ...BlockReplyData.MODELS.map((m) =>
                MenuNodes.menuRadioItem({ value: m.id, label: m.name }),
              ),
            ),
          ],
        }),
        AgentKit.agentButton(h, { variant: 'ghost', height: 9, square: true, extra: [web.square9] })
          .attr('aria-label', 'New chat')
          .on('click', BlockAiChatState.ChatMessage.NewChat())
          .children(icon(h, { icon: Plus, size: 16 })),
      ),
    );
    const empty = h.div.class(AgentKit.css(styles.empty)).children(
      h.span
        .attr('aria-hidden', 'true')
        .class(AgentKit.css(styles.emptyDisc))
        .style({ backgroundColor: BlockColors.withAlpha(BlockReplyData.SUCCESS, 0.15) })
        .children(icon(h, { icon: Sparkles, size: 16, color: BlockReplyData.SUCCESS })),
      h.p
        .class(AgentKit.css(styles.emptyTitle))
        .children('Ask Fern about bookings, rooms or patients'),
      h.p
        .class(AgentKit.css(styles.emptyText))
        .children('Replies are sample text, written for this demo.'),
    );
    return h.section
      .attr('aria-label', 'Assistant chat')
      .class(AgentKit.css(agentKit.surface, styles.section, web.section), h.props.className)
      .onMount(
        chatMount({
          count: chat.turns.length * 1000 + Math.floor((model.live?.tick ?? 0) / 8),
          edit: model.editing === null ? 0 : model.editing.turn,
        }),
      )
      .on(
        'keydown',
        ({ key }: { readonly key: string }) =>
          key === 'Escape' && busy ? BlockAiChatState.ChatMessage.Stopped() : undefined,
        {
          preventDefault: false,
        },
      )
      .children(
        h.div
          .attr('role', 'log')
          .attr('aria-label', `${chat.title}, conversation`)
          .attr('tabindex', '0')
          .class(AgentKit.css(styles.log, web.log))
          .children(
            h.div
              .class(AgentKit.css(styles.column, web.column))
              .children(
                chat.turns.length === 0
                  ? [empty]
                  : chat.turns.map((t) => turnView(h, model, t, busy)),
              ),
          ),
        controls,
        h.form
          .class(AgentKit.css(styles.form))
          .on('submit', BlockAiChatState.ChatMessage.Submitted(), { preventDefault: true })
          .children(
            h.textarea
              .class(
                stylex.props(textField.field, textField['multiline'], web.field, styles.field)
                  .className ?? '',
              )
              .attr('aria-label', 'Message Fern')
              .attr('placeholder', 'Ask about bookings, rooms or patients')
              .attr('rows', '1')
              .value(model.draft)
              .on('input', ({ value }: { readonly value: string }) =>
                BlockAiChatState.ChatMessage.Typed({ value }),
              )
              .on('keydown', (e: KeyInfo) => formKey(e, model, busy), { preventDefault: true }),
            BlockReplyParts.sendButton(h, {
              key: 'send',
              label: 'Send',
              busy,
              disabled: model.draft.trim() === '',
              onSend: BlockAiChatState.ChatMessage.Submitted(),
              onStop: BlockAiChatState.ChatMessage.Stopped(),
            }),
            h.p.attr('role', 'status').class(AgentKit.srOnly).children(v.status),
          ),
      );
  },
});

/**
 * A chat with an assistant: a log of questions and sample replies that stream
 * word by word, with a thought, the sources it read, citations that light a
 * source card, copy, retry and rating, editing of a question, a chat picker and
 * a model picker. Escape or Stop ends a reply early. The replies are canned
 * sample text, so nothing is sent anywhere.
 */
export function blockAiChat<M>(h: Html.H<M>, options: BlockAiChatOptions = {}) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      ...(options.className === undefined ? {} : { className: options.className }),
      ...(options.wordMs === undefined ? {} : { wordMs: options.wordMs }),
      ...(options.writeText === undefined ? {} : { writeText: options.writeText }),
    },
  });
}
