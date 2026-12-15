import { thinkingState as thinkingStateStyles } from '@repo/design-system/ui/styles/thinking-state';
import type { ThinkingStateOptions } from '@repo/design-system/ui/thinking-state-options';
import { motion } from '@repo/design-system/ui/web/internal/thinking-motion.stylex';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';

export function thinkingState<M>(h: Html.H<M>, _options: ThinkingStateOptions = {}) {
  return h.span
    .class(stylex.props(thinkingStateStyles.label, motion.shimmer).className)
    .children('Thinking');
}
