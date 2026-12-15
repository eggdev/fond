import * as BlockAiComposerState from '@repo/design-system/ui/block-ai-composer-state';
import type { ComposerModel, composerView } from '@repo/design-system/ui/block-ai-composer-state';
import * as BlockColors from '@repo/design-system/ui/block-colors';
import * as BlockReplyData from '@repo/design-system/ui/block-reply-data';
import { blockAiComposer as styles } from '@repo/design-system/ui/styles/block-ai-composer';
import { icon } from '@repo/design-system/ui/web/icon';
import * as AgentKit from '@repo/design-system/ui/web/internal/agent-kit';
import { blockAiComposerWeb as web } from '@repo/design-system/ui/web/internal/block-ai-composer.stylex';
import { renderBlocks } from '@repo/design-system/ui/web/internal/block-reply-blocks';
import * as BlockReplyParts from '@repo/design-system/ui/web/internal/block-reply-parts';
import type { Html } from 'effect/ui/html';
import { Lightbulb, Sparkles } from 'lucide';

type H = Html.H<typeof BlockAiComposerState.ComposerMessage.Type>;

/** The panel under the field: what was asked, the reply as it streams, and what to do with it. */
export const replyPanel = (h: H, model: ComposerModel, v: ReturnType<typeof composerView>) =>
  h.div
    .key('reply')
    .class(AgentKit.css(styles.reply, web.replyBg))
    .children(
      h.p
        .class(AgentKit.css(styles.asked))
        .children(
          h.span.class(AgentKit.css(styles.askedLabel)).children('You asked'),
          ` ${model.sent}`,
        ),
      h.div.class(AgentKit.css(styles.row)).children(
        h.span
          .attr('aria-hidden', 'true')
          .class(AgentKit.css(styles.disc))
          .style({ backgroundColor: BlockColors.withAlpha(BlockReplyData.SUCCESS, 0.15) })
          .children(icon(h, { icon: Sparkles, size: 12, color: BlockReplyData.SUCCESS })),
        h.div
          .class(AgentKit.css(styles.body))
          .attr('aria-live', 'off')
          .children(
            v.thinking
              ? h.p
                  .attr('role', 'status')
                  .class(AgentKit.css(styles.thinking))
                  .children(
                    icon(h, { icon: Lightbulb, size: 14, className: AgentKit.css(web.pulse) }),
                    model.thinking ? 'Thinking it through' : 'Thinking',
                  )
              : h.div.class(AgentKit.css(styles.body)).children(
                  ...renderBlocks(h, v.blocks, {
                    key: 'composer-reply',
                    count: v.count,
                    caret: v.busy,
                    onCopy: (id, value) => BlockAiComposerState.ComposerMessage.Copy({ id, value }),
                    copied: model.copied,
                  }),
                ),
          ),
        (model.phase === 'done' || model.phase === 'stopped') &&
          h.div.class(AgentKit.css(styles.actions)).children(
            BlockReplyParts.copyAction(h, {
              key: 'copy',
              label: 'Copy reply',
              copied: model.copied === 'copy',
              onPress: BlockAiComposerState.ComposerMessage.Copy({
                id: 'copy',
                value: BlockReplyData.plainText(v.blocks),
              }),
            }),
            AgentKit.agentButton(h, { variant: 'ghost', height: 8, pad: 3, ink: true })
              .on('click', BlockAiComposerState.ComposerMessage.Reset())
              .children('New request'),
          ),
      ),
      model.phase === 'stopped' && h.p.class(AgentKit.css(styles.stopped)).children('Stopped.'),
    );
