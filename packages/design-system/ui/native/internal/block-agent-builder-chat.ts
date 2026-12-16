import * as AgentKit from '@repo/design-system/ui/agent-kit';
import * as BlockAgentBuilderData from '@repo/design-system/ui/block-agent-builder-data';
import type { Live, Msg } from '@repo/design-system/ui/block-agent-builder-data';
import * as BlockAgentBuilderState from '@repo/design-system/ui/block-agent-builder-state';
import type { BuilderModel } from '@repo/design-system/ui/block-agent-builder-state';
import { button } from '@repo/design-system/ui/native/button';
import { icon } from '@repo/design-system/ui/native/icon';
import * as InternalAgentKit from '@repo/design-system/ui/native/internal/agent-kit';
import { blockAgentBuilder } from '@repo/design-system/ui/native/styles/block-agent-builder';
import { textField } from '@repo/design-system/ui/native/styles/text-field';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { ArrowUp, Check, LoaderCircle, Sparkles } from 'lucide';

type H = ThemedH<typeof BlockAgentBuilderState.BuilderMessage.Type>;
type Style = Parameters<H['input']['style']>[0];

/** A text field on the design system's field style, with the block's size. */
export const field = (h: H, extra: Style, multiline = false) => {
  const tf = textField(h.reads.theme);
  const base = h.input.prop('placeholderTextColor', tf.field.placeholderTextColor).style({
    ...tf.field.view,
    ...tf.field.text,
    ...(multiline ? tf.multiline.view : tf.regular.view),
    ...extra,
  });
  return multiline ? base.prop('multiline', true).style({ textAlignVertical: 'top' }) : base;
};

const spark = (h: H) => {
  const s = blockAgentBuilder(h.reads.theme);
  return h.view
    .style(s.replySpark.view)
    .children(icon(h, { icon: Sparkles, size: 14, color: h.reads.theme.accent }));
};

const toolChip = (h: H, tool: string, done: boolean) => {
  const s = blockAgentBuilder(h.reads.theme);
  const { theme } = h.reads;
  return h.view
    .style(s.toolChip.view)
    .children(
      done
        ? icon(h, { icon: Check, size: 12, color: AgentKit.toneColors.green.solid })
        : icon(h, { icon: LoaderCircle, size: 12, color: theme.fgMuted }),
      h.text.style(s.toolChip.text).children(done ? `Used ${tool}` : `Using ${tool}`),
    );
};

const bubble = (h: H, m: Msg, i: number) => {
  const s = blockAgentBuilder(h.reads.theme);
  if (m.role === 'user') {
    return h.view
      .key(`msg-${i}`)
      .style(s.userRow.view)
      .children(
        h.view.style(s.userBubble.view).children(h.text.style(s.userBubble.text).children(m.text)),
      );
  }
  const empty = m.text === '';
  return h.view
    .key(`msg-${i}`)
    .style(s.agentRow.view)
    .children(
      m.tool !== undefined && toolChip(h, m.tool, true),
      h.view
        .style(s.replyRow.view)
        .children(
          spark(h),
          h.view
            .style(s.reply.view)
            .children(
              h.text
                .style({ ...s.reply.text, ...(empty && s.replyMuted.text) })
                .children(empty ? 'Stopped before it answered.' : m.text),
              m.stopped && !empty && h.text.style(s.stoppedTag.text).children(' (stopped)'),
            ),
        ),
    );
};

const liveBubble = (h: H, live: Live) => {
  const s = blockAgentBuilder(h.reads.theme);
  return h.view
    .key('live')
    .style(s.agentRow.view)
    .children(
      live.tool !== undefined && toolChip(h, live.tool, live.phase !== 'tool'),
      live.phase === 'stream' &&
        h.view
          .style(s.replyRow.view)
          .children(
            spark(h),
            h.view
              .style(s.reply.view)
              .children(
                h.text
                  .style(s.reply.text)
                  .children(AgentKit.tokenize(live.text).slice(0, live.shown).join('')),
              ),
          ),
    );
};

const empty = (h: H, name: string) => {
  const s = blockAgentBuilder(h.reads.theme);
  return h.view
    .key('empty')
    .style(s.empty.view)
    .children(
      icon(h, { icon: Sparkles, size: 16, color: h.reads.theme.accent }),
      h.text
        .style(s.emptyText.text)
        .children(`Ask ${name} what a patient would ask. It answers with the tools that are on.`),
      h.view.style(s.suggestions.view).children(
        BlockAgentBuilderData.SUGGESTIONS.map((q) =>
          button(h, {
            variant: 'outline',
            onPress: BlockAgentBuilderState.BuilderMessage.Ask({ value: q }),
            label: q,
          }).key(`suggest-${q}`),
        ),
      ),
    );
};

/** The Test tab: a conversation with the agent as it is configured, and a box to ask it. */
export const chat = (h: H, model: BuilderModel) => {
  const s = blockAgentBuilder(h.reads.theme);
  const { theme } = h.reads;
  const { live } = model;
  return h.view
    .key('test')
    .style(s.chat.view)
    .children(
      model.msgs.length === 0 && live === null
        ? empty(h, model.config.name)
        : h.view.style(s.messages.view).children(
            h.view
              .prop('accessibilityLabel', 'Test conversation')
              .style(s.thread.view)
              .children(
                model.msgs.map((m, i) => bubble(h, m, i)),
                live !== null && liveBubble(h, live),
              ),
          ),
      h.view.style(s.composer.view).children(
        field(h, s.composerField.view)
          .prop('accessibilityLabel', `Message ${model.config.name}`)
          .prop('placeholder', 'Ask as a patient would')
          .prop('returnKeyType', 'send')
          .prop('submitBehavior', 'submit')
          .value(model.draft)
          .on('input', ({ value }: { readonly value: string }) =>
            BlockAgentBuilderState.BuilderMessage.Draft({ value }),
          )
          .on('submit', () => BlockAgentBuilderState.BuilderMessage.Ask({ value: model.draft })),
        live === null
          ? InternalAgentKit.iconButton(h, {
              variant: 'primary',
              px: 10,
              label: 'Send',
              disabled: model.draft.trim() === '',
              onPress: BlockAgentBuilderState.BuilderMessage.Ask({ value: model.draft }),
            })
              .key('send')
              .children(icon(h, { icon: ArrowUp, size: 16, color: theme.onAccent }))
          : InternalAgentKit.iconButton(h, {
              variant: 'outline',
              px: 10,
              label: 'Stop the answer',
              onPress: BlockAgentBuilderState.BuilderMessage.Stop(),
            })
              .key('send')
              .children(InternalAgentKit.stopGlyph(h, theme.fg, 12)),
      ),
    );
};
