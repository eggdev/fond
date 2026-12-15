import * as BlockAiComposerState from '@repo/design-system/ui/block-ai-composer-state';
import type { ComposerModel, composerView } from '@repo/design-system/ui/block-ai-composer-state';
import * as BlockColors from '@repo/design-system/ui/block-colors';
import * as BlockReplyData from '@repo/design-system/ui/block-reply-data';
import { icon } from '@repo/design-system/ui/native/icon';
import * as AgentKit from '@repo/design-system/ui/native/internal/agent-kit';
import { nativeColor } from '@repo/design-system/ui/native/internal/block-color';
import { renderBlocks } from '@repo/design-system/ui/native/internal/block-reply-blocks';
import * as BlockReplyParts from '@repo/design-system/ui/native/internal/block-reply-parts';
import { blockAiComposer } from '@repo/design-system/ui/native/styles/block-ai-composer';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { Lightbulb, Sparkles } from 'lucide';

type H = ThemedH<typeof BlockAiComposerState.ComposerMessage.Type>;

/** The panel under the field: what was asked, the reply as it streams, and what to do with it. */
export const replyPanel = (h: H, model: ComposerModel, v: ReturnType<typeof composerView>) => {
  const s = blockAiComposer(h.reads.theme);
  const { theme } = h.reads;
  return h.view
    .key('reply')
    .style(s.reply.view)
    .children(
      h.text
        .style({ ...s.asked.view, ...s.asked.text })
        .children(h.text.style(s.askedLabel.text).children('You asked'), ` ${model.sent}`),
      h.view.style(s.row.view).children(
        h.view
          .prop('accessibilityElementsHidden', true)
          .style({
            ...s.disc.view,
            backgroundColor: nativeColor(BlockColors.withAlpha(BlockReplyData.SUCCESS, 0.15)),
          })
          .children(
            icon(h, { icon: Sparkles, size: 12, color: nativeColor(BlockReplyData.SUCCESS) }),
          ),
        h.view.style(s.body.view).children(
          v.thinking
            ? h.view
                .prop('accessibilityLabel', model.thinking ? 'Thinking it through' : 'Thinking')
                .style(s.thinking.view)
                .children(
                  icon(h, { icon: Lightbulb, size: 14, color: theme.fgMuted }),
                  h.text
                    .style(s.thinking.text)
                    .children(model.thinking ? 'Thinking it through' : 'Thinking'),
                )
            : h.view.style(s.body.view).children(
                ...renderBlocks(h, v.blocks, {
                  key: 'composer-reply',
                  count: v.count,
                  caret: v.busy,
                  onCopy: (id, value) => BlockAiComposerState.ComposerMessage.Copy({ id, value }),
                  copied: model.copied,
                }),
              ),
        ),
      ),
      (model.phase === 'done' || model.phase === 'stopped') &&
        h.view.style(s.actions.view).children(
          BlockReplyParts.copyAction(h, {
            key: 'copy',
            label: 'Copy reply',
            copied: model.copied === 'copy',
            onPress: BlockAiComposerState.ComposerMessage.Copy({
              id: 'copy',
              value: BlockReplyData.plainText(v.blocks),
            }),
          }),
          AgentKit.textButton(h, {
            label: 'New request',
            variant: 'ghost',
            onPress: BlockAiComposerState.ComposerMessage.Reset(),
          }).key('reset'),
        ),
      model.phase === 'stopped' && h.text.style(s.stopped.text).children('Stopped.'),
    );
};
