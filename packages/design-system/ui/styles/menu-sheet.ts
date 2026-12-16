import { color, radius, shadow, space } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

/**
 * Native only: the sheet a menu opens as, the bar a menubar draws, and the
 * area a context menu is held on. The rows take their type from `menuParts`.
 * The web draws a popup, so it never imports this file.
 */
export const menuSheet = stylex.create({
  modal: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: space[4],
    backgroundColor: color.scrim,
  },
  backdrop: { position: 'absolute', top: 0, bottom: 0, left: 0, right: 0 },
  panel: {
    width: '100%',
    maxWidth: 'calc(var(--spacing) * 90)',
    maxHeight: 'calc(var(--spacing) * 120)',
    overflow: 'hidden',
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: color.line,
    borderRadius: radius.control,
    backgroundColor: color.surfaceRaised,
    padding: space[1],
    boxShadow: shadow.card,
  },
  /** A row keeps the height of a touch target. */
  row: { minHeight: 'var(--spacing-control)' },
  line: { height: 'var(--spacing-hairline)', backgroundColor: color.line },
  shortcut: { color: color.fgMuted },
  /** The header of a submenu's page: back to the page above. */
  back: { flexDirection: 'row', alignItems: 'center', gap: space[2] },
  /** The area a context menu opens from on a long press. */
  area: {
    display: 'flex',
    width: '100%',
    maxWidth: 'calc(var(--spacing) * 75)',
    height: 'calc(var(--spacing) * 37.5)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: color.line,
    borderRadius: 'calc(var(--spacing) * 1.5)',
  },
  areaText: { color: color.fg, fontSize: 'calc(var(--spacing) * 3.5)', lineHeight: space[5] },
});
