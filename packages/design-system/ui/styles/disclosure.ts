import {
  color,
  font,
  leading,
  radius,
  space,
  text,
  weight,
} from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

export const disclosure = stylex.create({
  item: { borderBottomWidth: 1, borderStyle: 'solid', borderBottomColor: color.line },
  header: { display: 'flex', flexDirection: 'row' },
  trigger: {
    outlineWidth: { default: null, ':focus-visible': 'calc(var(--spacing) * 0.75)' },
    outlineColor: { default: null, ':focus-visible': 'var(--focus-outline)' },
    outlineStyle: { default: null, ':focus-visible': 'auto' },
    display: 'flex',
    flexDirection: 'row',
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBlock: space[4],
    color: color.fg,
    fontFamily: font.sans,
    fontWeight: weight.medium,
    fontSize: space[4],
    lineHeight: space[6],
    textDecorationLine: { default: 'none', ':hover': { '@media (hover: hover)': 'underline' } },
  },
  body: {
    paddingBottom: space[4],
    color: color.fg,
    fontFamily: font.sans,
    fontSize: 'calc(var(--spacing) * 3.5)',
    lineHeight: space[5],
  },
  chevron: {
    flexShrink: 0,
    transitionProperty: { default: 'transform', '@media (prefers-reduced-motion: reduce)': 'none' },
    transitionDuration: 'var(--speed-quick)',
    transitionTimingFunction: 'ease-out',
  },
  rotated: { transform: 'rotate(180deg)' },
  chevronMuted: { color: color.fgMuted },
  /** A trigger's `meta` note and its chevron, at the end of the row. */
  end: {
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[3],
    flexShrink: 0,
  },
  // One line at most 8rem wide, so a long or translated note never squeezes the title.
  meta: {
    maxWidth: 'calc(var(--spacing) * 32)',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
    color: color.fgMuted,
    fontFamily: font.sans,
    fontWeight: weight.normal,
    fontSize: text.caption,
    lineHeight: leading.caption,
  },
  // Bordered: each item is its own rounded box with side padding.
  itemBordered: {
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: color.line,
    borderRadius: radius.control,
    paddingInline: space[4],
  },
  // Flush: no item rules and tight rows, with a muted answer.
  itemFlush: { borderBottomWidth: 0 },
  // Bordered and flush rows share a small title that sits beside the chevron.
  triggerSmall: {
    alignItems: 'flex-start',
    gap: space[4],
    fontSize: 'calc(var(--spacing) * 3.5)',
    lineHeight: space[5],
  },
  triggerBordered: { paddingBlock: space[3] },
  triggerFlush: { paddingBlock: space[2], textDecorationLine: 'none' },
  bodySmall: {
    fontSize: 'calc(var(--spacing) * 3)',
    lineHeight: space[4],
  },
  bodyFlush: { paddingBottom: space[2], color: color.fgMuted },
  panel: {
    display: 'grid',
    gridTemplateRows: '0fr',
    opacity: 0,
    transitionProperty: {
      default: 'grid-template-rows, opacity',
      '@media (prefers-reduced-motion: reduce)': 'none',
    },
    transitionTimingFunction: 'ease-out',
    transitionDuration: 'var(--speed-quick)',
  },
  panelOpen: { gridTemplateRows: '1fr', opacity: 1 },
  concealed: { visibility: 'hidden' },
  clip: { overflow: 'hidden', minHeight: 0 },
});

/** @public */
export const disclosureNative = {
  trigger: { outlineColor: null, outlineWidth: null, outlineStyle: null },
  concealed: { visibility: null },
  chevron: { transitionProperty: null, transitionDuration: null, transitionTimingFunction: null },
  rotated: { transform: null },
  panel: {
    display: null,
    gridTemplateRows: null,
    transitionProperty: null,
    transitionTimingFunction: null,
    transitionDuration: null,
  },
  panelOpen: { gridTemplateRows: null },
  meta: { textOverflow: null, whiteSpace: null },
} as const;
