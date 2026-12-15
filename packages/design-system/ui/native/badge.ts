import { badge as badgeStyles } from '@repo/design-system/ui/native/styles/badge';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import * as Options from '@repo/design-system/ui/options';
import type { BadgeOptions } from '@repo/design-system/ui/options';

export function badge<M>(h: ThemedH<M>, options: BadgeOptions = {}) {
  const styles = badgeStyles(h.reads.theme);
  const { size, variant } = Options.badgeParts(options);
  const label = h.text
    .style({ ...styles.base.text, ...styles[size].text, ...styles[variant].text })
    .forward((inner) =>
      h.view
        .style({
          alignSelf: 'flex-start',
          ...styles.base.view,
          ...styles[size].view,
          ...styles[variant].view,
        })
        .children(
          options.dot === true &&
            h.view.style({
              ...styles.dot.view,
              flexShrink: 0,
              backgroundColor: styles[variant].text.color,
            }),
          inner,
        ),
    );
  return options.label === undefined ? label : label.children(options.label);
}
