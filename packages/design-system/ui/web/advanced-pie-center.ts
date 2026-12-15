import type { AdvancedPieCenterOptions } from '@repo/design-system/ui/chart-options';
import * as PieGeometry from '@repo/design-system/ui/pie-geometry';
import { color } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';

const styles = stylex.create({
  box: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 0,
    pointerEvents: 'none',
    color: color.fg,
  },
  stat: { flexDirection: 'column', textAlign: 'center' },
  value: {
    display: 'block',
    whiteSpace: 'nowrap',
    fontWeight: 600,
    fontVariantNumeric: 'tabular-nums',
  },
  label: {
    display: 'block',
    maxWidth: '100%',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
    color: color.fgMuted,
  },
  stacked: { display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 },
  stackedLabel: { fontSize: 12, lineHeight: '16px', color: color.fgMuted },
  stackedValue: { fontSize: 20, lineHeight: '28px' },
  strong: { fontWeight: 600 },
});

/** The value and label inside a donut hole, sized from the hole as the source's container units size them. */
export function advancedPieCenter<M>(h: Html.H<M>, options: AdvancedPieCenterOptions) {
  const metrics = PieGeometry.pieCenterMetrics(options.innerRadius);
  const box = h.div
    .class(stylex.props(styles.box, options.variant !== 'stacked' && styles.stat).className)
    .style({ width: `${metrics.box}px`, height: `${metrics.box}px` });
  if (options.variant === 'stacked') {
    return box.children(
      h.div
        .class(stylex.props(styles.stacked).className)
        .children(
          h.span.class(stylex.props(styles.stackedLabel).className).children(options.label ?? ''),
          h.span
            .class(stylex.props(styles.stackedValue, options.strong && styles.strong).className)
            .children(options.value),
        ),
    );
  }
  return box.children(
    h.span
      .class(stylex.props(styles.value).className)
      .style({
        fontSize: `${metrics.value}px`,
        // The source lays its number out in a 1.44 line box inside a 1.5 line box.
        height: `${metrics.value * 1.5}px`,
        lineHeight: `${metrics.value * 1.44}px`,
      })
      .children(options.value),
    options.label !== undefined &&
      h.span
        .class(stylex.props(styles.label).className)
        .style({
          fontSize: `${metrics.label}px`,
          lineHeight: `${metrics.label * 1.5}px`,
          marginTop: '2px',
        })
        .children(options.label),
  );
}
