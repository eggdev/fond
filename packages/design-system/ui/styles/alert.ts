import { color, font, radius, space, weight } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

export const alert = stylex.create({
  root: {
    position: 'relative',
    width: '100%',
    padding: space[4],
    borderRadius: radius.control,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: color.line,
    backgroundColor: color.bg,
    color: color.fg,
  },
  destructive: { borderColor: color.danger, color: color.errorFg },
  accent: { borderColor: color.accent },
  icon: { position: 'absolute', left: space[4], top: space[4] },
  withIcon: { paddingInlineStart: 'calc(var(--spacing) * 11)' },
  title: {
    marginBottom: space[1],
    fontFamily: font.sans,
    fontWeight: weight.medium,
    fontSize: space[4],
    lineHeight: space[4],
    letterSpacing: 'calc(var(--spacing) * -0.1)',
  },
  description: {
    fontFamily: font.sans,
    fontSize: 'calc(var(--spacing) * 3.5)',
    lineHeight: space[5],
  },
  // The compact size: a shorter box whose title and icon sit tighter.
  compact: { paddingBlock: space[3] },
  compactTitle: {
    marginBottom: 'calc(var(--spacing) * 0.5)',
    fontSize: 'calc(var(--spacing) * 3.5)',
    lineHeight: space[5],
  },
  compactIcon: { top: 'calc(var(--spacing) * 3.5)' },
});
/** @public */
export const alertNative = {
  withIcon: { paddingInlineStart: null, paddingStart: 'calc(var(--spacing) * 11)' },
} as const;
