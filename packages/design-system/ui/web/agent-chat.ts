import * as UiAgentChatOptions from '@repo/design-system/ui/agent-chat-options';
import type { AgentChatOptions } from '@repo/design-system/ui/agent-chat-options';
import * as AgentChatState from '@repo/design-system/ui/agent-chat-state';
import type { ChatEntry } from '@repo/design-system/ui/agent-chat-state';
import { agentChat as styles } from '@repo/design-system/ui/styles/agent-chat';
import { icon } from '@repo/design-system/ui/web/icon';
import { agentChatWeb as web } from '@repo/design-system/ui/web/internal/agent-chat.stylex';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';
import { ArrowUp } from 'lucide';

const css = (...parts: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...parts).className ?? '';

const renderEntry = <M>(h: Html.H<M>, item: ChatEntry, resolving: boolean) => {
  if (item.role === 'user') {
    return h.div
      .key(`entry-${item.id}`)
      .class(css(styles.userRow, web.entryEnter))
      .children(h.div.class(css(styles.userBubble)).children(item.text));
  }
  return h.div
    .key(`entry-${item.id}`)
    .class(
      css(
        styles.assistantBlock,
        web.entryEnter,
        resolving && styles.assistantResolving,
        resolving && web.resolving,
      ),
    )
    .children(
      item.label.length > 0 &&
        h.div
          .class(css(styles.stepRow))
          .children(
            h.span.class(css(styles.stepLabel)).children(item.label),
            item.sub.length > 0 && h.span.class(css(styles.stepSub)).children(item.sub),
            item.meta.length > 0 && h.span.class(css(styles.stepMeta)).children(item.meta),
          ),
      h.p.class(css(styles.assistantText)).children(item.text),
    );
};

const Control = Html.component(AgentChatState.agentChatSpec).make({
  ...AgentChatState.agentChatState,
  view: (h, model) => {
    const { tabs, placeholder, suggestions, className } = h.props;
    const { tab, draft, phase, thread } = model;
    const busy = AgentChatState.isBusy(phase);
    const ready = AgentChatState.canSend(model);
    const lastIndex = thread.length - 1;
    return h.div.class(css(styles.root), className).children(
      h.div
        .attrs({
          role: 'log',
          'aria-live': 'polite',
          'aria-label': 'Chat messages',
          tabindex: '0',
        })
        .class(css(styles.thread, web.thread))
        .children(
          thread.map((item, index) =>
            renderEntry(h, item, index === lastIndex && phase === 'reply2'),
          ),
        ),
      tabs.length > 0 &&
        h.div.class(css(styles.tabs)).children(
          tabs.map((label, index) =>
            h.button
              .key(`${label}-${index}`)
              .attr('type', 'button')
              .attr('aria-pressed', tab === index ? 'true' : 'false')
              .class(css(styles.tab, web.tab, tab === index && styles.tabActive))
              .on('click', AgentChatState.AgentChatMessage.TabSelected({ index }))
              .children(label),
          ),
        ),
      suggestions.length > 0 &&
        h.div.class(css(styles.suggestions)).children(
          suggestions.map((text) =>
            h.button
              .key(text)
              .attr('type', 'button')
              .disabled(busy)
              .class(css(styles.suggestion, web.suggestion, busy && styles.suggestionDisabled))
              .on('click', AgentChatState.AgentChatMessage.Suggested({ text }))
              .children(text),
          ),
        ),
      h.div.class(css(styles.composerWrap)).children(
        h.div.class(css(styles.composer, web.composer)).children(
          h.input
            .value(draft)
            .attr('placeholder', placeholder)
            .attr('aria-label', 'Chat prompt')
            .class(css(styles.input, web.input))
            .on('input', ({ value }: { readonly value: string }) =>
              AgentChatState.AgentChatMessage.Typed({ value }),
            )
            .on('keydown', ({ key }: { readonly key: string }) =>
              key === 'Enter' ? AgentChatState.AgentChatMessage.Submitted() : undefined,
            ),
          h.div.class(css(styles.composerFooter)).children(
            h.span
              .attr('role', 'status')
              .attr('aria-live', 'polite')
              .class(css(styles.statusText))
              .children(busy ? 'Working on reply\u2026' : ''),
            h.button
              .attr('type', 'button')
              .attr('aria-label', 'Send')
              .disabled(!ready)
              .class(
                css(
                  styles.send,
                  web.send,
                  !ready && styles.sendDisabled,
                  !ready && web.sendDisabled,
                ),
              )
              .on('click', AgentChatState.AgentChatMessage.Submitted())
              .children(icon(h, { icon: ArrowUp, size: 15, strokeWidth: 2 })),
          ),
        ),
      ),
    );
  },
});

/**
 * Interactive agent chat panel with optional topic tabs, a live message thread with
 * tool-step replies, prompt suggestions, and a keyboard-accessible composer.
 */
export function agentChat<M>(h: Html.H<M>, options: AgentChatOptions<M> = {}) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      tabs: options.tabs ?? UiAgentChatOptions.defaultAgentChatTabs,
      placeholder: options.placeholder ?? UiAgentChatOptions.defaultAgentChatPlaceholder,
      suggestions: options.suggestions ?? UiAgentChatOptions.defaultAgentChatSuggestions,
      pace: options.pace ?? 1,
      ...(options.className === undefined ? {} : { className: options.className }),
    },
    onEmit: { Submitted: ({ value }) => options.onSubmit?.(value) },
  });
}
