import { Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import * as UiAgentChatOptions from '@repo/design-system/ui/agent-chat-options';
import type { AgentChatOptions } from '@repo/design-system/ui/agent-chat-options';
import * as AgentChatState from '@repo/design-system/ui/agent-chat-state';
import type { ChatEntry } from '@repo/design-system/ui/agent-chat-state';
import { icon } from '@repo/design-system/ui/native/icon';
import { agentChat as styles } from '@repo/design-system/ui/native/styles/agent-chat';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { ArrowUp } from 'lucide';

const renderEntry = <M>(
  h: ThemedH<M>,
  s: ReturnType<typeof styles>,
  item: ChatEntry,
  resolving: boolean,
) => {
  if (item.role === 'user') {
    return h.view
      .key(`entry-${item.id}`)
      .style(s.userRow.view)
      .children(
        h.view
          .style(s.userBubble.view)
          .children(h.text.style(s.userBubble.text).children(item.text)),
      );
  }
  return h.view
    .key(`entry-${item.id}`)
    .style({ ...s.assistantBlock.view, ...(resolving && s.assistantResolving.view) })
    .children(
      item.label.length > 0 &&
        h.view
          .style(s.stepRow.view)
          .children(
            h.text.style(s.stepLabel.text).children(item.label),
            item.sub.length > 0 && h.text.style(s.stepSub.text).children(item.sub),
            item.meta.length > 0 && h.text.style(s.stepMeta.text).children(item.meta),
          ),
      h.text.style(s.assistantText.text).children(item.text),
    );
};

const Control = Native.component({
  ...AgentChatState.agentChatSpec,
  reads: Theme.nativeThemeReads,
}).make({
  ...AgentChatState.agentChatState,
  view: (h, model) => {
    const { theme } = h.reads;
    const s = styles(theme);
    const { tabs, placeholder, suggestions, className } = h.props;
    const { tab, draft, phase, thread } = model;
    const busy = AgentChatState.isBusy(phase);
    const ready = AgentChatState.canSend(model);
    const lastIndex = thread.length - 1;
    const root = h.view.style(s.root.view);
    return (className ? root.prop('className', className) : root).children(
      h.scroll
        .prop('nestedScrollEnabled', true)
        .prop('accessibilityLiveRegion', 'polite')
        .style(s.thread.view)
        .children(
          thread.map((item, index) =>
            renderEntry(h, s, item, index === lastIndex && phase === 'reply2'),
          ),
        ),
      tabs.length > 0 &&
        h.view.style(s.tabs.view).children(
          tabs.map((label, index) => {
            const active = tab === index;
            return Pressable(h, {
              onPress: AgentChatState.AgentChatMessage.TabSelected({ index }),
              props: { pressedStyle: { backgroundColor: theme.press } },
            })
              .key(`${label}-${index}`)
              .prop('accessible', true)
              .prop('accessibilityRole', 'button')
              .prop('accessibilityLabel', label)
              .prop('accessibilityState', { selected: active })
              .style({ ...s.tab.view, ...(active && s.tabActive.view) })
              .children(
                h.text.style({ ...s.tab.text, ...(active && s.tabActive.text) }).children(label),
              );
          }),
        ),
      suggestions.length > 0 &&
        h.view.style(s.suggestions.view).children(
          suggestions.map((text) =>
            Pressable(h, {
              onPress: AgentChatState.AgentChatMessage.Suggested({ text }),
              props: { disabled: busy, pressedStyle: { backgroundColor: theme.press } },
            })
              .key(text)
              .prop('accessible', true)
              .prop('accessibilityRole', 'button')
              .prop('accessibilityLabel', text)
              .prop('accessibilityState', { disabled: busy })
              .style({ ...s.suggestion.view, ...(busy && s.suggestionDisabled.view) })
              .children(h.text.style(s.suggestion.text).children(text)),
          ),
        ),
      h.view.style(s.composerWrap.view).children(
        h.view.style(s.composer.view).children(
          h.input
            .value(draft)
            .prop('placeholder', placeholder)
            .prop('placeholderTextColor', theme.fgMuted)
            .prop('accessibilityLabel', 'Chat prompt')
            .style({ ...s.input.view, ...s.input.text })
            .on('input', ({ value }: { readonly value: string }) =>
              AgentChatState.AgentChatMessage.Typed({ value }),
            ),
          h.view.style(s.composerFooter.view).children(
            h.text
              .prop('accessibilityLiveRegion', 'polite')
              .style(s.statusText.text)
              .children(busy ? 'Working on reply\u2026' : ''),
            Pressable(h, {
              onPress: AgentChatState.AgentChatMessage.Submitted(),
              props: { disabled: !ready, pressedStyle: { opacity: 0.85 } },
            })
              .prop('accessible', true)
              .prop('accessibilityRole', 'button')
              .prop('accessibilityLabel', 'Send')
              .prop('accessibilityState', { disabled: !ready })
              .style({ ...s.send.view, ...(!ready && s.sendDisabled.view) })
              .children(
                icon(h, {
                  icon: ArrowUp,
                  size: 15,
                  strokeWidth: 2,
                  color: ready ? theme.onAccent : theme.fgMuted,
                }),
              ),
          ),
        ),
      ),
    );
  },
});

/**
 * Interactive agent chat panel with optional topic tabs, a live message thread with
 * tool-step replies, prompt suggestions, and a composer.
 */
export function agentChat<M>(h: ThemedH<M>, options: AgentChatOptions<M> = {}) {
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
