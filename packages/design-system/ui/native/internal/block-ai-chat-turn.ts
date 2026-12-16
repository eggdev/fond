import { Pressable } from '@effect/ui-native/kit';
import * as BlockAiChatData from '@repo/design-system/ui/block-ai-chat-data';
import type { Turn } from '@repo/design-system/ui/block-ai-chat-data';
import * as BlockAiChatState from '@repo/design-system/ui/block-ai-chat-state';
import type { ChatModel } from '@repo/design-system/ui/block-ai-chat-state';
import * as BlockReplyData from '@repo/design-system/ui/block-reply-data';
import { icon } from '@repo/design-system/ui/native/icon';
import * as AgentKit from '@repo/design-system/ui/native/internal/agent-kit';
import { renderBlocks } from '@repo/design-system/ui/native/internal/block-reply-blocks';
import * as BlockReplyParts from '@repo/design-system/ui/native/internal/block-reply-parts';
import { blockAiChat } from '@repo/design-system/ui/native/styles/block-ai-chat';
import { blockReply } from '@repo/design-system/ui/native/styles/block-reply';
import { textarea } from '@repo/design-system/ui/native/textarea';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { Pencil, RotateCw, Sparkles, ThumbsDown, ThumbsUp } from 'lucide';

type H = ThemedH<typeof BlockAiChatState.ChatMessage.Type>;

/** The editor that replaces a question while it is being edited. */
const editor = (h: H, text: string) => {
  const s = blockAiChat(h.reads.theme);
  return h.view
    .key('editor')
    .style(s.edit.view)
    .children(
      textarea(h)
        .style({ ...s.editField.view, ...s.editField.text })
        .prop('accessibilityLabel', 'Edit your message')
        .prop('autoFocus', true)
        .value(text)
        .on('input', ({ value }: { readonly value: string }) =>
          BlockAiChatState.ChatMessage.EditTyped({ value }),
        ),
      h.view.style(s.editButtons.view).children(
        AgentKit.textButton(h, {
          label: 'Cancel',
          variant: 'ghost',
          onPress: BlockAiChatState.ChatMessage.EditCancelled(),
        }).key('cancel'),
        AgentKit.textButton(h, {
          label: 'Send the edited message',
          text: 'Send',
          variant: 'primary',
          disabled: text.trim() === '',
          onPress: BlockAiChatState.ChatMessage.EditSent(),
        }).key('send'),
      ),
    );
};

const question = (h: H, t: Turn, editing: { readonly text: string } | null, busy: boolean) => {
  const s = blockAiChat(h.reads.theme);
  if (editing !== null) {
    return editor(h, editing.text);
  }
  return h.view.style(s.questionRow.view).children(
    Pressable(h, {
      onPress: busy ? undefined : BlockAiChatState.ChatMessage.EditStarted({ turn: t.id }),
      props: { disabled: busy, hitSlop: 8, pressedStyle: { opacity: 0.7 } },
    })
      .prop('accessible', true)
      .prop('accessibilityRole', 'button')
      .prop('accessibilityLabel', 'Edit message')
      .prop('accessibilityState', { disabled: busy })
      .style({ ...s.editButton.view, ...(busy ? { display: 'none' as const } : {}) })
      .children(icon(h, { icon: Pencil, size: 14, color: h.reads.theme.fgMuted })),
    h.view.style(s.bubble.view).children(h.text.style(s.bubble.text).children(t.q)),
  );
};

/** Copy, retry, the two ratings, and "Stopped" after a reply that was cut short. */
const actions = (h: H, model: ChatModel, t: Turn, busy: boolean) => {
  const r = blockReply(h.reads.theme);
  const copyId = `copy-${t.id}`;
  return h.view.style(r.actions.view).children(
    BlockReplyParts.copyAction(h, {
      key: copyId,
      label: 'Copy reply',
      copied: model.copied === copyId,
      onPress: BlockAiChatState.ChatMessage.Copy({
        id: copyId,
        value: BlockReplyData.plainText(BlockAiChatData.replyAt(t.reply).blocks),
      }),
    }),
    BlockReplyParts.iconAction(h, {
      key: `retry-${t.id}`,
      label: 'Retry',
      icon: RotateCw,
      onPress: BlockAiChatState.ChatMessage.Retried({ turn: t.id }),
      disabled: busy,
    }),
    BlockReplyParts.iconAction(h, {
      key: `up-${t.id}`,
      label: 'Good reply',
      icon: ThumbsUp,
      pressed: t.rating === 'up',
      onPress: BlockAiChatState.ChatMessage.Rated({ turn: t.id, rating: 'up' }),
    }),
    BlockReplyParts.iconAction(h, {
      key: `down-${t.id}`,
      label: 'Poor reply',
      icon: ThumbsDown,
      pressed: t.rating === 'down',
      onPress: BlockAiChatState.ChatMessage.Rated({ turn: t.id, rating: 'down' }),
    }),
    t.stopped && h.text.style(r.stopped.text).children('Stopped'),
  );
};

/** One question and its reply. */
export const turnView = (h: H, model: ChatModel, t: Turn, busy: boolean) => {
  const s = blockAiChat(h.reads.theme);
  const r = blockReply(h.reads.theme);
  const reply = BlockAiChatData.replyAt(t.reply);
  const live = model.live !== null && model.live.turn === t.id ? model.live : null;
  const thinking = live !== null && live.tick <= BlockAiChatData.LEAD;
  const units = BlockAiChatData.unitsOf(t.reply);
  const count = BlockAiChatData.arrived(live, t.shown, units);
  const complete = live === null && (t.shown < 0 || t.shown >= units);
  const editing = model.editing !== null && model.editing.turn === t.id ? model.editing : null;
  const settled = complete || (live === null && t.stopped);
  return h.view
    .key(`turn-${t.id}`)
    .style(s.turn.view)
    .children(
      question(h, t, editing, busy),
      h.view.style(s.reply.view).children(
        BlockReplyParts.assistantDisc(h, Sparkles),
        h.view.style(s.replyBody.view).children(
          BlockReplyParts.thought(h, {
            key: `thought-${t.id}`,
            label: thinking ? 'Thinking' : `Thought for ${reply.seconds} s`,
            open: t.thought,
            pending: thinking,
            onToggle: BlockAiChatState.ChatMessage.ToggledThought({ turn: t.id }),
            text: reply.thought,
          }),
          !thinking &&
            BlockReplyParts.sourceStrip(h, {
              key: `sources-${t.id}`,
              label: reply.strip,
              sources: reply.sources,
              open: t.sources,
              lit: t.lit,
              onToggle: BlockAiChatState.ChatMessage.ToggledSources({ turn: t.id }),
            }),
          !thinking &&
            h.view.style(r.blocks.view).children(
              ...renderBlocks(h, reply.blocks, {
                key: `reply-${t.id}`,
                count,
                caret: live !== null,
                sources: reply.sources,
                onCite: (n) => BlockAiChatState.ChatMessage.Cited({ turn: t.id, n }),
                onCopy: (id, value) => BlockAiChatState.ChatMessage.Copy({ id, value }),
                copied: model.copied,
              }),
            ),
          settled && actions(h, model, t, busy),
        ),
      ),
    );
};
