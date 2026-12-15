import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { thinkingIndicator } from '@repo/design-system/ui/native/thinking-indicator';
import { thinkingReasoning } from '@repo/design-system/ui/native/thinking-reasoning';
import { thinkingState } from '@repo/design-system/ui/native/thinking-state';

export function galleryThinkingBasic<M>(h: ThemedH<M>) {
  const wrap = () =>
    h.view.style({
      width: 360,
      maxWidth: '100%',
      gap: 16,
      padding: 24,
      backgroundColor: h.reads.theme.surface,
    });
  return {
    'thinking-indicator': () =>
      wrap().children(
        thinkingIndicator(h, { key: 'default' }),
        thinkingIndicator(h, {
          key: 'custom',
          words: ['Searching', 'Reading the docs', 'Writing'],
          intervalMs: 2500,
        }),
      ),
    'thinking-state': () => wrap().children(thinkingState(h)),
    'thinking-reasoning': () => wrap().children(thinkingReasoning(h, { key: 'reasoning' })),
  };
}
