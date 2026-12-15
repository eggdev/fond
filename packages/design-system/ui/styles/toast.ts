import { color, font, space, weight } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

/*
 * The shadcn toast, as its class lists draw it: a card with a 24 point
 * padding (32 on the right, for the close button), a 6 point radius and a
 * border, a 14 point title and description, and a 32 point action button. The
 * enter and exit motion and the hover reveal of the close button are web only;
 * they live in `web/internal/toast-motion.stylex.ts`.
 */
export const toast = stylex.create({
  viewport: { padding: space[4], width: '100%' },
  card: {
    display: 'flex',
    position: 'relative',
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space[4],
    overflow: 'hidden',
    paddingBlock: space[6],
    paddingLeft: space[6],
    paddingRight: space[8],
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: color.line,
    borderRadius: 'calc(var(--spacing) * 1.5)',
    backgroundColor: color.bg,
    color: color.fg,
    boxShadow: 'var(--elevation-card)',
    fontFamily: font.sans,
  },
  destructive: { borderColor: color.danger, backgroundColor: color.danger, color: color.onAccent },
  body: { display: 'flex', flexDirection: 'column', gap: space[1], flexShrink: 1, minWidth: 0 },
  title: {
    fontSize: 'calc(var(--spacing) * 3.5)',
    lineHeight: space[5],
    fontWeight: weight.semibold,
  },
  description: {
    fontSize: 'calc(var(--spacing) * 3.5)',
    lineHeight: space[5],
    fontWeight: weight.normal,
    opacity: 0.9,
  },
  action: {
    display: 'flex',
    flexShrink: 0,
    alignItems: 'center',
    justifyContent: 'center',
    height: space[8],
    paddingInline: space[3],
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: color.line,
    borderRadius: 'calc(var(--spacing) * 1.5)',
    backgroundColor: color.transparent,
    fontFamily: font.sans,
    fontSize: 'calc(var(--spacing) * 3.5)',
    lineHeight: space[5],
    fontWeight: weight.medium,
    cursor: 'pointer',
  },
  close: {
    display: 'flex',
    position: 'absolute',
    right: space[2],
    top: space[2],
    alignItems: 'center',
    justifyContent: 'center',
    padding: space[1],
    borderWidth: 0,
    borderRadius: 'calc(var(--spacing) * 1.5)',
    backgroundColor: color.transparent,
    color: color.fgMuted,
    cursor: 'pointer',
  },
  closeDestructive: { color: color.onAccent },
  /** A tone's icon, before the text, in the tone's color. */
  icon: { display: 'flex', flexShrink: 0, alignItems: 'center', justifyContent: 'center' },
  success: { color: color.successFg },
  info: { color: color.infoFg },
  warning: { color: color.warningFg },
  error: { color: color.errorFg },
  /** An error toast's card: the third signal, with the icon and the text. */
  errorCard: { borderColor: color.errorFg },
  loading: { color: color.fgMuted },
  /** The icon and the text, side by side. */
  lead: {
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: space[3],
    minWidth: 0,
  },
});
