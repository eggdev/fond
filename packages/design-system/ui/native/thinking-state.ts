import { thinkingState as thinkingStateStyles } from '@repo/design-system/ui/native/styles/thinking-state';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import type { ThinkingStateOptions } from '@repo/design-system/ui/thinking-state-options';

export function thinkingState<M>(h: ThemedH<M>, _options: ThinkingStateOptions = {}) {
  return h.text.style(thinkingStateStyles(h.reads.theme).label.text).children('Thinking');
}
