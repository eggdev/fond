import type { BlockEmptyAction } from '@repo/design-system/ui/block-labels';
import { button } from '@repo/design-system/ui/web/button';
import { emptyState } from '@repo/design-system/ui/web/empty-state';
import { icon } from '@repo/design-system/ui/web/icon';
import type { Html } from 'effect/ui/html';
import { CircleAlert } from 'lucide';

/**
 * A block's load error: what failed, in the caller's words, and a retry. It
 * is distinct from the block's empty state, as DESIGN.md rule 9 asks.
 */
export function blockErrorState<M>(
  h: Html.H<M>,
  options: { readonly message: string; readonly retryLabel: string; readonly onRetry: M },
) {
  return emptyState(h, {
    icon: icon(h, { icon: CircleAlert, size: 20, color: 'var(--error-fg)' }),
    title: options.message,
    action: button(h, { variant: 'outline', label: options.retryLabel, onPress: options.onRetry }),
  }).attr('role', 'alert');
}

/**
 * A block with nothing to show: the caller's message and, when given, its one
 * next action as a secondary button, such as `Create issue`.
 */
export function blockEmptyState<M>(
  h: Html.H<M>,
  options: { readonly message: string; readonly action?: BlockEmptyAction<M> | undefined },
) {
  const { action } = options;
  return emptyState(h, {
    title: options.message,
    action:
      action === undefined
        ? undefined
        : button(h, { variant: 'secondary', label: action.label, onPress: action.onPress }),
  });
}
