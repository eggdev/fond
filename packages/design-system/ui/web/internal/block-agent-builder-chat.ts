import * as AgentKit from '@repo/design-system/ui/agent-kit';
import * as BlockAgentBuilderData from '@repo/design-system/ui/block-agent-builder-data';
import type { Live, Msg } from '@repo/design-system/ui/block-agent-builder-data';
import * as BlockAgentBuilderState from '@repo/design-system/ui/block-agent-builder-state';
import type { BuilderModel } from '@repo/design-system/ui/block-agent-builder-state';
import { blockAgentBuilder as styles } from '@repo/design-system/ui/styles/block-agent-builder';
import { textField } from '@repo/design-system/ui/styles/text-field';
import { icon } from '@repo/design-system/ui/web/icon';
import * as InternalAgentKit from '@repo/design-system/ui/web/internal/agent-kit';
import { blockAgentBuilderWeb as web } from '@repo/design-system/ui/web/internal/block-agent-builder.stylex';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';
import { ArrowUp, Check, Sparkles } from 'lucide';

type H = Html.H<typeof BlockAgentBuilderState.BuilderMessage.Type>;

/** A text field on the design system's field style, with the block's size. */
export const field = (h: H, ...extra: ReadonlyArray<stylex.StyleXStyles>) =>
  h.input.class(stylex.props(textField.field, ...extra).className ?? '');

const spark = (h: H) =>
  icon(h, {
    icon: Sparkles,
    size: 14,
    color: 'var(--accent)',
    className: InternalAgentKit.css(styles.replySpark),
  });

const toolChip = (h: H, tool: string, done: boolean) =>
  h.span
    .class(InternalAgentKit.css(styles.toolChip))
    .children(
      done
        ? icon(h, { icon: Check, size: 12, color: AgentKit.toneColors.green.solid })
        : InternalAgentKit.spinner(h, 12, 'muted'),
      done ? `Used ${tool}` : `Using ${tool}`,
    );

const bubble = (h: H, m: Msg, i: number) => {
  if (m.role === 'user') {
    return h.li
      .key(`msg-${i}`)
      .class(InternalAgentKit.css(styles.userRow))
      .children(h.p.class(InternalAgentKit.css(styles.userBubble)).children(m.text));
  }
  const empty = m.text === '';
  return h.li
    .key(`msg-${i}`)
    .class(InternalAgentKit.css(styles.agentRow))
    .children(
      m.tool !== undefined && toolChip(h, m.tool, true),
      h.div
        .class(InternalAgentKit.css(styles.replyRow))
        .children(
          spark(h),
          h.p
            .class(InternalAgentKit.css(styles.reply))
            .children(
              empty
                ? h.span
                    .class(InternalAgentKit.css(styles.replyMuted))
                    .children('Stopped before it answered.')
                : m.text,
              m.stopped &&
                !empty &&
                h.span.class(InternalAgentKit.css(styles.stoppedTag)).children('(stopped)'),
            ),
        ),
    );
};

const liveBubble = (h: H, live: Live) =>
  h.li
    .key('live')
    .class(InternalAgentKit.css(styles.agentRow))
    .children(
      live.tool !== undefined && toolChip(h, live.tool, live.phase !== 'tool'),
      live.phase === 'stream' &&
        h.div
          .class(InternalAgentKit.css(styles.replyRow))
          .children(
            spark(h),
            h.p
              .class(InternalAgentKit.css(styles.reply))
              .children(AgentKit.tokenize(live.text).slice(0, live.shown).join('')),
          ),
    );

const empty = (h: H, name: string) =>
  h.div
    .key('empty')
    .class(InternalAgentKit.css(styles.empty))
    .children(
      icon(h, { icon: Sparkles, size: 16, color: 'var(--accent)' }),
      h.p
        .class(InternalAgentKit.css(styles.emptyText))
        .children(`Ask ${name} what a patient would ask. It answers with the tools that are on.`),
      h.div.class(InternalAgentKit.css(styles.suggestions)).children(
        BlockAgentBuilderData.SUGGESTIONS.map((q) =>
          InternalAgentKit.agentButton(h, { variant: 'outline', height: 9, pad: 3.5, ink: true })
            .key(`suggest-${q}`)
            .on('click', BlockAgentBuilderState.BuilderMessage.Ask({ value: q }))
            .children(q),
        ),
      ),
    );

/** The Test tab: a conversation with the agent as it is configured, and a box to ask it. */
export const chat = (
  h: H,
  model: BuilderModel,
  escape: (e: {
    readonly key: string;
  }) => typeof BlockAgentBuilderState.BuilderMessage.Type | undefined,
) => {
  const { live } = model;
  return h.div
    .key('test')
    .class(InternalAgentKit.css(styles.chat))
    .children(
      model.msgs.length === 0 && live === null
        ? empty(h, model.config.name)
        : h.div.class(InternalAgentKit.css(styles.messages, web.messages)).children(
            h.ol
              .attr('aria-label', 'Test conversation')
              .class(InternalAgentKit.css(styles.thread))
              .children(
                model.msgs.map((m, i) => bubble(h, m, i)),
                live !== null && liveBubble(h, live),
              ),
          ),
      h.form
        .attr('aria-label', 'Ask the agent')
        .class(InternalAgentKit.css(styles.composer))
        .on('submit', BlockAgentBuilderState.BuilderMessage.Ask({ value: model.draft }), {
          preventDefault: true,
        })
        .children(
          field(h, styles.composerField)
            .attr('aria-label', `Message ${model.config.name}`)
            .attr('placeholder', 'Ask as a patient would')
            .attr('autocomplete', 'off')
            .value(model.draft)
            .on('input', ({ value }: { readonly value: string }) =>
              BlockAgentBuilderState.BuilderMessage.Draft({ value }),
            )
            .on('keydown', escape, { preventDefault: false }),
          live === null
            ? InternalAgentKit.agentButton(h, {
                variant: 'primary',
                height: 10,
                square: true,
                disabled: model.draft.trim() === '',
              })
                .key('send')
                .attr('type', 'submit')
                .attr('aria-label', 'Send')
                .attr('disabled', model.draft.trim() === '' ? '' : undefined)
                .children(icon(h, { icon: ArrowUp, size: 16 }))
            : InternalAgentKit.agentButton(h, { variant: 'outline', height: 10, square: true })
                .key('send')
                .attr('aria-label', 'Stop the answer')
                .attr('title', 'Stop (Escape)')
                .on('click', BlockAgentBuilderState.BuilderMessage.Stop())
                .on('keydown', escape, { preventDefault: false })
                .children(InternalAgentKit.stopGlyph(h, 12)),
        ),
    );
};
