import * as Native from '@effect/ui-native/Native';
import type { BlockAiChatOptions } from '@repo/design-system/ui/block-ai-chat-options';
import * as BlockAiChatState from '@repo/design-system/ui/block-ai-chat-state';
import * as BlockColors from '@repo/design-system/ui/block-colors';
import * as BlockReplyData from '@repo/design-system/ui/block-reply-data';
import * as MenuNodes from '@repo/design-system/ui/menu-nodes';
import { dropdownMenu } from '@repo/design-system/ui/native/dropdown-menu';
import { icon } from '@repo/design-system/ui/native/icon';
import * as AgentKit from '@repo/design-system/ui/native/internal/agent-kit';
import { turnView } from '@repo/design-system/ui/native/internal/block-ai-chat-turn';
import { nativeColor } from '@repo/design-system/ui/native/internal/block-color';
import * as BlockReplyParts from '@repo/design-system/ui/native/internal/block-reply-parts';
import { agentKit } from '@repo/design-system/ui/native/styles/agent-kit';
import { blockAiChat as blockAiChatStyles } from '@repo/design-system/ui/native/styles/block-ai-chat';
import { textarea } from '@repo/design-system/ui/native/textarea';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { Plus, Sparkles } from 'lucide';

const Control = Native.component({
  ...BlockAiChatState.chatSpec,
  reads: Theme.nativeThemeReads,
}).make({
  ...BlockAiChatState.chatState,
  view: (h, model) => {
    const kit = agentKit(h.reads.theme);
    const s = blockAiChatStyles(h.reads.theme);
    const { theme } = h.reads;
    const v = BlockAiChatState.chatView(model);
    const { chat, busy } = v;
    const current = BlockReplyData.modelOf(model.modelId);
    const controls = h.view.style(s.composerTools.view).children(
      dropdownMenu(h, {
        key: 'chats',
        trigger: { label: `${chat.title}, switch chat`, variant: 'ghost' },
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
      h.view.style(s.pickers.view).children(
        dropdownMenu(h, {
          key: 'models',
          trigger: { label: `Model: ${current.name}`, variant: 'outline' },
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
        AgentKit.iconButton(h, {
          variant: 'ghost',
          px: 10,
          label: 'New chat',
          onPress: BlockAiChatState.ChatMessage.NewChat(),
        })
          .key('new')
          .children(icon(h, { icon: Plus, size: 16, color: theme.fgMuted })),
      ),
    );
    const empty = h.view.style(s.empty.view).children(
      h.view
        .prop('accessibilityElementsHidden', true)
        .style({
          ...s.emptyDisc.view,
          backgroundColor: nativeColor(BlockColors.withAlpha(BlockReplyData.SUCCESS, 0.15)),
        })
        .children(
          icon(h, { icon: Sparkles, size: 16, color: nativeColor(BlockReplyData.SUCCESS) }),
        ),
      h.text.style(s.emptyTitle.text).children('Ask Fern about bookings, rooms or patients'),
      h.text.style(s.emptyText.text).children('Replies are sample text, written for this demo.'),
    );
    return h.view
      .prop('accessibilityLabel', 'Assistant chat')
      .style({ ...kit.surface.view, ...s.section.view })
      .children(
        h.scroll
          .prop('nestedScrollEnabled', true)
          .prop('accessibilityLabel', `${chat.title}, conversation`)
          .style(s.log.view)
          .children(
            h.view
              .style(s.column.view)
              .children(
                chat.turns.length === 0
                  ? [empty]
                  : chat.turns.map((t) => turnView(h, model, t, busy)),
              ),
          ),
        controls,
        h.view.style(s.form.view).children(
          textarea(h)
            .style({ ...s.field.view, ...s.field.text })
            .prop('accessibilityLabel', 'Message Fern')
            .prop('placeholder', 'Ask about bookings, rooms or patients')
            .prop('returnKeyType', 'send')
            .prop('submitBehavior', 'submit')
            .value(model.draft)
            .on('input', ({ value }: { readonly value: string }) =>
              BlockAiChatState.ChatMessage.Typed({ value }),
            )
            .on('submit', () => BlockAiChatState.ChatMessage.Submitted()),
          BlockReplyParts.sendButton(h, {
            key: 'send',
            label: 'Send',
            busy,
            disabled: model.draft.trim() === '',
            onSend: BlockAiChatState.ChatMessage.Submitted(),
            onStop: BlockAiChatState.ChatMessage.Stopped(),
          }),
          h.text
            .prop('accessibilityLiveRegion', 'polite')
            .style({ position: 'absolute', width: 1, height: 1, opacity: 0 })
            .children(v.status),
        ),
      );
  },
});

/**
 * A chat with an assistant: a log of questions and sample replies that stream
 * word by word, with a thought, the sources it read, citations that light a
 * source card, copy, retry and rating, editing of a question, a chat picker and
 * a model picker. Stop ends a reply early. The replies are canned sample text,
 * so nothing is sent anywhere.
 */
export function blockAiChat<M>(h: ThemedH<M>, options: BlockAiChatOptions = {}) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      ...(options.className === undefined ? {} : { className: options.className }),
      ...(options.wordMs === undefined ? {} : { wordMs: options.wordMs }),
      ...(options.writeText === undefined ? {} : { writeText: options.writeText }),
    },
  });
}
