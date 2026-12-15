import { icon } from '@repo/design-system/ui/native/icon';
import { alert as alertStyles } from '@repo/design-system/ui/native/styles/alert';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import type {
  AlertOptions,
  AlertTitleOptions,
  SurfacePartOptions,
} from '@repo/design-system/ui/options';
import { View } from 'effect/ui';

function titleElement<M>(h: ThemedH<M>, compact: boolean) {
  const styles = alertStyles(h.reads.theme);
  return h.text.prop('accessibilityRole', 'header').style({
    ...styles.title.view,
    ...styles.title.text,
    ...(compact && styles.compactTitle.view),
    ...(compact && styles.compactTitle.text),
  });
}

export function alertTitle<M>(h: ThemedH<M>, options: AlertTitleOptions = {}) {
  return titleElement(h, options.size === 'sm');
}

export function alertDescription<M>(h: ThemedH<M>, _options: SurfacePartOptions = {}) {
  return h.text.style(alertStyles(h.reads.theme).description.text);
}

export function alert<M>(h: ThemedH<M>, options: AlertOptions = {}) {
  const destructive = options.variant === 'destructive' || options.tone === 'danger';
  const styles = alertStyles(h.reads.theme);
  const color = destructive ? h.reads.theme.errorFg : h.reads.theme.fg;
  const compact = options.size === 'sm';
  return h.view
    .prop('accessibilityRole', 'alert')
    .prop('accessibilityLiveRegion', 'assertive')
    .style({
      ...styles.root.view,
      ...(destructive && styles.destructive.view),
      ...(options.tone === 'accent' && styles.accent.view),
      ...(compact && styles.compact.view),
    })
    .children(
      options.icon &&
        icon(h, { icon: options.icon, size: 16, color, strokeWidth: options.iconStrokeWidth }),
      options.title !== undefined && titleElement(h, compact).children(options.title),
      options.description !== undefined && alertDescription(h).children(options.description),
    )
    .forward((root) => {
      const element = View.build(root, []);
      const hasIcon = element.children.some(
        (child) => child._tag === 'Element' && child.tag === 'iconSvg',
      );
      return {
        ...element,
        props: { ...element.props, ...(hasIcon && styles.withIcon.view) },
        children: element.children.map((child) => {
          if (child._tag !== 'Element') {
            return child;
          }
          if (child.tag === 'text') {
            return { ...child, props: { color, ...child.props } };
          }
          if (child.tag === 'iconSvg') {
            return {
              ...child,
              props: {
                ...child.props,
                ...styles.icon.view,
                ...(compact && styles.compactIcon.view),
              },
            };
          }
          return child;
        }),
      };
    });
}
