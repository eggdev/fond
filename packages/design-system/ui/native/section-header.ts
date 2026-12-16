import type * as Native from '@effect/ui-native/Native';
import { section } from '@repo/design-system/ui/native/styles/section-header';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import type { SectionHeaderOptions } from '@repo/design-system/ui/options';

export function sectionHeader<M, R = never>(
  h: ThemedH<M>,
  options: SectionHeaderOptions<Native.NoTextInput<M, R>>,
) {
  const styles = section(h.reads.theme);
  const size = options.size ?? 'md';
  return h.view
    .style(styles.root.view)
    .children(
      h.view
        .style(styles.copy.view)
        .children(
          h.text
            .prop('accessibilityRole', 'header')
            .style(styles[size].text)
            .children(options.title),
          Boolean(options.description) &&
            h.text
              .style(size === 'lg' ? styles.largeDescription.text : styles.description.text)
              .children(options.description),
        ),
      options.action !== undefined &&
        options.action !== null &&
        h.view.style(styles.action.view).children(options.action),
    );
}
