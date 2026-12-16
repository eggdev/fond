import { color, font, radius, space, weight } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

/**
 * What the dropdown menu, the context menu and the menubar share: the popup
 * box, the rows and their marks. Each menu adds its own corners, shadow and
 * colors from its own style file.
 */
export const menuParts = stylex.create({
  scope: { display: 'contents' },
  popup: {
    zIndex: 50,
    minWidth: 'calc(var(--spacing) * 32)',
    // Never wider than the screen, so a long item wraps inside it.
    maxWidth: 'calc(100dvw - var(--spacing) * 8)',
    overflow: 'hidden',
    outlineStyle: 'none',
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: color.line,
    backgroundColor: color.surfaceRaised,
    padding: space[1],
    fontFamily: font.sans,
    fontSize: space[4],
    lineHeight: space[6],
    color: color.fg,
  },
  item: {
    position: 'relative',
    display: 'flex',
    alignItems: 'center',
    cursor: 'default',
    userSelect: 'none',
    borderRadius: 'calc(var(--spacing) * 1.2)',
    // A 44px row on a touch screen, so a thumb never lands on the next item.
    minHeight: { default: null, '@media (pointer: coarse)': 'var(--spacing-control)' },
    paddingInline: space[2],
    paddingBlock: 'calc(var(--spacing) * 1.5)',
    fontFamily: font.sans,
    fontSize: 'calc(var(--spacing) * 3.5)',
    lineHeight: space[5],
    color: color.fg,
    outlineStyle: { default: 'none', ':focus-visible': 'solid' },
    outlineWidth: 'calc(var(--spacing) * 0.5)',
    // Inset, so the ring stays inside the popup's padding.
    outlineOffset: 'calc(var(--spacing) * -0.5)',
    outlineColor: color.focus,
    backgroundColor: { default: color.transparent, ':focus': color.hover },
  },
  marked: { paddingLeft: space[8] },
  // Disabled: the disabled label and no hover fill, never opacity.
  disabled: { color: color.disabledFg, backgroundColor: 'transparent', pointerEvents: 'none' },
  open: { backgroundColor: color.hover },
  destructive: { color: color.errorFg },
  label: {
    paddingInline: space[2],
    paddingBlock: 'calc(var(--spacing) * 1.5)',
    fontSize: 'calc(var(--spacing) * 3.5)',
    lineHeight: space[5],
    fontWeight: weight.semibold,
  },
  separator: {
    marginInline: 'calc(var(--spacing) * -1)',
    marginBlock: space[1],
    height: 'var(--spacing-hairline)',
  },
  mark: {
    position: 'absolute',
    left: space[2],
    display: 'flex',
    width: 'calc(var(--spacing) * 3.5)',
    height: 'calc(var(--spacing) * 3.5)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dot: {
    width: space[2],
    height: space[2],
    borderRadius: radius.pill,
    backgroundColor: 'currentcolor',
  },
  chevron: { marginLeft: 'auto', width: space[4], height: space[4] },
  shortcut: {
    marginLeft: 'auto',
    fontSize: space[3],
    lineHeight: space[4],
    letterSpacing: 'calc(var(--spacing) * 0.3)',
  },
});

/**
 * A native view needs no `contents` wrapper, a disabled row is dimmed and
 * ignores the touch through its disabled state, and the dot takes the text color
 * from the view that draws it.
 * @public
 */
export const menuPartsNative = {
  popup: { maxWidth: null },
  scope: { display: null },
  disabled: { pointerEvents: null },
  dot: { backgroundColor: null },
} as const;
