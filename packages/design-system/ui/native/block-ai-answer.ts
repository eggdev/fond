import * as Native from '@effect/ui-native/Native';
import * as BlockAiAnswerBlocks from '@repo/design-system/ui/block-ai-answer-blocks';
import * as BlockAiAnswerData from '@repo/design-system/ui/block-ai-answer-data';
import { defaultAnswerWordMs } from '@repo/design-system/ui/block-ai-answer-options';
import type { BlockAiAnswerOptions } from '@repo/design-system/ui/block-ai-answer-options';
import * as BlockAiAnswerState from '@repo/design-system/ui/block-ai-answer-state';
import { icon } from '@repo/design-system/ui/native/icon';
import * as AgentKit from '@repo/design-system/ui/native/internal/agent-kit';
import * as BlockAnswerBlocks from '@repo/design-system/ui/native/internal/block-answer-blocks';
import * as BlockAnswerParts from '@repo/design-system/ui/native/internal/block-answer-parts';
import * as BlockReplyParts from '@repo/design-system/ui/native/internal/block-reply-parts';
import { agentKit } from '@repo/design-system/ui/native/styles/agent-kit';
import { blockAiAnswer as blockAiAnswerStyles } from '@repo/design-system/ui/native/styles/block-ai-answer';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { Sparkles, ThumbsDown, ThumbsUp } from 'lucide';

const Control = Native.component({
  ...BlockAiAnswerState.answerSpec,
  reads: Theme.nativeThemeReads,
}).make({
  ...BlockAiAnswerState.answerState,
  view: (h, model) => {
    const { theme } = h.reads;
    const kit = agentKit(theme);
    const st = blockAiAnswerStyles(theme);
    const v = BlockAiAnswerState.answerView(model);
    const answer = BlockAiAnswerData.answerFor(Math.max(0, model.topic), model.question);
    const blocks = BlockAiAnswerData.blocksOf(answer, model.variant);
    const finished = v.complete || model.stopped;

    const article = h.view.style(st.article.view).children(
      h.text
        .prop('accessibilityRole', 'header')
        .style({ ...st.question.view, ...st.question.text })
        .children(answer.question),
      BlockReplyParts.thought(h, {
        key: 'ai-answer-thought',
        label: v.thinking ? 'Thinking' : `Thought for ${answer.seconds} s`,
        open: model.thought,
        pending: v.thinking,
        onToggle: BlockAiAnswerState.AnswerMessage.ToggledThought(),
        text: answer.thought,
      }),
      BlockAnswerParts.strip(h, { open: model.sources, lit: model.lit, pending: v.thinking }),
      !v.thinking &&
        h.view.style(st.answer.view).children(
          h.view
            .style(st.spark.view)
            .children(icon(h, { icon: Sparkles, size: 16, color: theme.successFg })),
          h.view.style(st.blocks.view).children(
            ...BlockAnswerBlocks.renderAnswerBlocks(h, blocks, {
              key: 'ai-answer',
              count: v.count,
              caret: model.live,
              sources: BlockAiAnswerData.SOURCES,
              onCite: (n) => BlockAiAnswerState.AnswerMessage.Cited({ n }),
              onCopy: (id, value) => BlockAiAnswerState.AnswerMessage.Copy({ id, value }),
              copied: model.copied,
            }),
            model.live &&
              h.view.style({ alignItems: 'flex-start' }).children(
                AgentKit.textButton(h, {
                  label: 'Stop',
                  variant: 'outline',
                  onPress: BlockAiAnswerState.AnswerMessage.Stopped(),
                }).key('stop'),
              ),
          ),
        ),
      finished &&
        h.view.style(st.toolbar.view).children(
          BlockReplyParts.copyAction(h, {
            key: 'ai-answer-copy',
            label: 'Copy answer',
            copied: model.copied === 'answer',
            onPress: BlockAiAnswerState.AnswerMessage.Copy({
              id: 'answer',
              value: BlockAiAnswerBlocks.answerText(blocks),
            }),
          }),
          BlockReplyParts.iconAction(h, {
            key: 'up',
            label: 'Good answer',
            icon: ThumbsUp,
            pressed: model.rating === 'up',
            onPress: BlockAiAnswerState.AnswerMessage.Rated({ rating: 'up' }),
          }),
          BlockReplyParts.iconAction(h, {
            key: 'down',
            label: 'Poor answer',
            icon: ThumbsDown,
            pressed: model.rating === 'down',
            onPress: BlockAiAnswerState.AnswerMessage.Rated({ rating: 'down' }),
          }),
          BlockAnswerParts.regenerate(h),
          model.stopped && h.text.style(st.stoppedNote.text).children('Stopped'),
        ),
      !(model.live || !v.has) && BlockAnswerParts.related(h),
    );

    return h.view
      .prop('accessibilityLabel', 'Cited answer')
      .style(kit.surface.view)
      .children(
        BlockAnswerParts.header(h, model.copied),
        v.has ? article : BlockAnswerParts.empty(h),
        h.view.style(st.composer.view).children(
          BlockAnswerParts.field(h, v.has ? 'Ask a follow-up' : 'Ask a question', model.draft),
          BlockReplyParts.sendButton(h, {
            key: 'ai-answer-send',
            label: 'Send follow-up',
            busy: model.live,
            disabled: model.draft.trim() === '',
            onSend: BlockAiAnswerState.AnswerMessage.Submitted(),
            onStop: BlockAiAnswerState.AnswerMessage.Stopped(),
          }),
        ),
        h.text
          .prop('accessibilityLiveRegion', 'polite')
          .style({ height: 0, opacity: 0 })
          .children(v.status),
      );
  },
});

/**
 * Read an answer laid out like an article, check each citation against its
 * source, and regenerate, rate or share it. There is no model: the answers are
 * sample text, shown a word at a time on Effect sleeps. Stop ends the stream
 * and keeps the words that have arrived.
 */
export function blockAiAnswer<M>(h: ThemedH<M>, options: BlockAiAnswerOptions = {}) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      wordMs: options.wordMs ?? defaultAnswerWordMs,
      ...(options.className === undefined ? {} : { className: options.className }),
      ...(options.writeText === undefined ? {} : { writeText: options.writeText }),
    },
  });
}
