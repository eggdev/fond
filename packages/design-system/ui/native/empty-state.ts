import type * as Native from '@effect/ui-native/Native';
import { icon as uiIcon } from '@repo/design-system/ui/native/icon';
import { emptyState as emptyStateStyles } from '@repo/design-system/ui/native/styles/empty-state';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import type { EmptyOptions } from '@repo/design-system/ui/options';
import { CircleAlert } from 'lucide';

/**
 * The state of a list, a section or a screen with nothing to show. `tone:
 * 'error'` is a load that failed: the error colors, read at once.
 */
export function emptyState<M, R = never>(
  h: ThemedH<M>,
  options: EmptyOptions<Native.NoTextInput<M, R>>,
) {
  const styles = emptyStateStyles(h.reads.theme);
  const error = options.tone === 'error';
  // An error carries three signals, so it draws the alert icon when the caller gives none.
  const icon =
    options.icon ??
    (error ? uiIcon(h, { icon: CircleAlert, size: 24, color: h.reads.theme.errorFg }) : undefined);
  return h.view
    .prop('accessibilityLiveRegion', error ? 'assertive' : 'polite')
    .style({ ...styles.root.view, ...(error && styles.errorRoot.view) })
    .children(
      icon !== undefined &&
        icon !== null &&
        h.view
          .style({ ...styles.iconBox.view, ...(error && styles.errorBox.view) })
          .children(h.view.style(styles.icon.view).children(icon)),
      h.view.style(styles.copy.view).children(
        h.text
          .prop('accessibilityRole', options.headingLevel === undefined ? undefined : 'header')
          .style({ ...styles.title.text, ...(error && styles.errorTitle.text) })
          .children(options.title),
        Boolean(options.description) &&
          h.text.style(styles.description.text).children(options.description),
      ),
      options.action !== undefined &&
        options.action !== null &&
        h.view.style(styles.action.view).children(options.action),
    );
}
