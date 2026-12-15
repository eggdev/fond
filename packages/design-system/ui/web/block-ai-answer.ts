import * as BlockAiAnswerBlocks from '@repo/design-system/ui/block-ai-answer-blocks';
import * as BlockAiAnswerData from '@repo/design-system/ui/block-ai-answer-data';
import { defaultAnswerWordMs } from '@repo/design-system/ui/block-ai-answer-options';
import type { BlockAiAnswerOptions } from '@repo/design-system/ui/block-ai-answer-options';
import * as BlockAiAnswerState from '@repo/design-system/ui/block-ai-answer-state';
import { agentKit as kit } from '@repo/design-system/ui/styles/agent-kit';
import { blockAiAnswer as styles } from '@repo/design-system/ui/styles/block-ai-answer';
import { icon } from '@repo/design-system/ui/web/icon';
import * as AgentKit from '@repo/design-system/ui/web/internal/agent-kit';
import { blockAiAnswerWeb as web } from '@repo/design-system/ui/web/internal/block-ai-answer.stylex';
import * as BlockAnswerBlocks from '@repo/design-system/ui/web/internal/block-answer-blocks';
import * as BlockAnswerParts from '@repo/design-system/ui/web/internal/block-answer-parts';
import * as BlockReplyParts from '@repo/design-system/ui/web/internal/block-reply-parts';
import { Html } from 'effect/ui/html';
import { Sparkles, ThumbsDown, ThumbsUp } from 'lucide';

const Control = Html.component(BlockAiAnswerState.answerSpec).make({
  ...BlockAiAnswerState.answerState,
  view: (h, model) => {
    const v = BlockAiAnswerState.answerView(model);
    const answer = BlockAiAnswerData.answerFor(Math.max(0, model.topic), model.question);
    const blocks = BlockAiAnswerData.blocksOf(answer, model.variant);
    const finished = v.complete || model.stopped;

    const article = h.article.class(AgentKit.css(styles.article)).children(
      h.h2.class(AgentKit.css(styles.question, web.tight)).children(answer.question),
      BlockReplyParts.thought(h, {
        key: 'ai-answer-thought',
        label: v.thinking ? 'Thinking' : `Thought for ${answer.seconds} s`,
        open: model.thought,
        pending: v.thinking,
        onToggle: BlockAiAnswerState.AnswerMessage.ToggledThought(),
        text: answer.thought,
      }),
      BlockAnswerParts.strip(h, { open: model.sources, lit: model.lit, pending: v.thinking }),
      v.thinking
        ? ''
        : h.div.class(AgentKit.css(styles.answer)).children(
            icon(h, {
              icon: Sparkles,
              size: 16,
              color: 'var(--success-fg)',
              className: AgentKit.css(styles.spark),
            }),
            h.div.class(AgentKit.css(styles.blocks)).children(
              ...BlockAnswerBlocks.renderAnswerBlocks(h, blocks, {
                key: 'ai-answer',
                count: v.count,
                caret: model.live,
                sources: BlockAiAnswerData.SOURCES,
                onCite: (n) => BlockAiAnswerState.AnswerMessage.Cited({ n }),
                onCopy: (id, value) => BlockAiAnswerState.AnswerMessage.Copy({ id, value }),
                copied: model.copied,
              }),
              model.live
                ? h.div.children(
                    AgentKit.agentButton(h, {
                      variant: 'outline',
                      height: 8,
                      pad: 3,
                      ink: true,
                      extra: [styles.square],
                    })
                      .attr('title', 'Stop (Escape)')
                      .on('click', BlockAiAnswerState.AnswerMessage.Stopped())
                      .children('Stop'),
                  )
                : '',
            ),
          ),
      finished
        ? h.div.class(AgentKit.css(styles.toolbar)).children(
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
            model.stopped ? h.span.class(AgentKit.css(styles.stoppedNote)).children('Stopped') : '',
          )
        : '',
      model.live || !v.has ? '' : BlockAnswerParts.related(h),
    );

    const composer = h.form
      .class(AgentKit.css(styles.composer))
      .on('submit', BlockAiAnswerState.AnswerMessage.Submitted(), { preventDefault: true })
      .children(
        BlockAnswerParts.field(
          h,
          v.has ? 'Ask a follow-up' : 'Ask a question',
          model.draft,
          model.live,
        ),
        BlockReplyParts.sendButton(h, {
          key: 'ai-answer-send',
          label: 'Send follow-up',
          busy: model.live,
          disabled: model.draft.trim() === '',
          onSend: BlockAiAnswerState.AnswerMessage.Submitted(),
          onStop: BlockAiAnswerState.AnswerMessage.Stopped(),
        }),
        h.p.attr('role', 'status').class(AgentKit.srOnly).children(v.status),
      );

    const escape = ({ key }: { readonly key: string }) =>
      key === 'Escape' && model.live ? BlockAiAnswerState.AnswerMessage.Stopped() : undefined;
    return h.section
      .class(AgentKit.css(kit.surface), h.props.className)
      .attr('aria-label', 'Cited answer')
      .on('keydown', escape, { preventDefault: false })
      .children(
        BlockAnswerParts.header(h, model.copied),
        v.has ? article : BlockAnswerParts.empty(h),
        composer,
      );
  },
});

/**
 * Read an answer laid out like an article, check each citation against its
 * source, and regenerate, rate or share it. There is no model: the answers are
 * sample text, shown a word at a time on Effect sleeps. Stop and Escape end
 * the stream and keep the words that have arrived.
 */
export function blockAiAnswer<M>(h: Html.H<M>, options: BlockAiAnswerOptions = {}) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      wordMs: options.wordMs ?? defaultAnswerWordMs,
      ...(options.className === undefined ? {} : { className: options.className }),
      ...(options.writeText === undefined ? {} : { writeText: options.writeText }),
    },
  });
}
