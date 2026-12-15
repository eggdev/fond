import type { AdvancedPieLegendOptions } from '@repo/design-system/ui/chart-options';
import { color, font, weight } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';

const styles = stylex.create({
  list: {
    display: 'flex',
    flexDirection: 'column',
    gap: 8,
    width: 192,
    fontFamily: font.sans,
  },
  item: {
    display: 'flex',
    alignItems: 'center',
    gap: 12,
    borderRadius: 8,
    paddingBlock: 6,
    paddingInline: 8,
    cursor: 'pointer',
    transitionProperty: 'background-color, opacity',
    transitionDuration: 'var(--speed-quick)',
    transitionTimingFunction: 'ease-out',
  },
  hovered: { backgroundColor: color.surface },
  faded: { opacity: 0.4 },
  marker: { width: 10, height: 10, flexShrink: 0, borderRadius: 9999 },
  label: {
    flex: 1,
    color: color.fg,
    fontSize: 14,
    fontWeight: weight.medium,
    lineHeight: '20px',
  },
  value: {
    color: color.fgMuted,
    fontSize: 14,
    lineHeight: '20px',
    fontVariantNumeric: 'tabular-nums',
  },
});

/** The legend of an advanced pie: a marker, a name and a value per slice, hovering one highlights its slice. */
export function advancedPieLegend<M>(h: Html.H<M>, options: AdvancedPieLegendOptions<M>) {
  const hovered = options.hoveredIndex ?? null;
  const hover = (index: number | null) => () => options.onHoverChange?.(index);
  return h.div
    .class(stylex.props(styles.list).className, 'legend-container')
    .attrs({ role: 'list' })
    .children(
      options.items.map((item, index) =>
        h.div
          .key(item.label)
          .class(
            stylex.props(
              styles.item,
              hovered === index && styles.hovered,
              hovered !== null && hovered !== index && styles.faded,
            ).className,
          )
          .attrs({
            role: 'listitem',
            tabindex: '0',
            'aria-label': `${item.label}: ${item.value}`,
          })
          .on('pointerenter', hover(index))
          .on('pointerleave', hover(null))
          .on('focus', hover(index))
          .on('blur', hover(null))
          .children(
            h.div
              .class(stylex.props(styles.marker).className)
              .style({ backgroundColor: item.color }),
            h.span.class(stylex.props(styles.label).className).children(item.label),
            h.span.class(stylex.props(styles.value).className).children(String(item.value)),
          ),
      ),
    );
}
