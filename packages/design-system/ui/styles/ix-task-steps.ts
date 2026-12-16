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

export const ixTaskSteps = stylex.create({
  root: {
    display: 'flex',
    flexDirection: 'column',
    width: '100%',
    fontFamily: font.sans,
    color: color.fg,
  },
  list: {
    display: 'flex',
    flexDirection: 'column',
    gap: 'calc(var(--spacing) * 0.5)',
    width: '100%',
  },
  row: {
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 'calc(var(--spacing) * 2.5)',
    minHeight: space[7],
    paddingInline: space[1],
    borderRadius: radius.control,
  },
  cell: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
    width: space[4],
    height: space[4],
    borderRadius: 'calc(var(--spacing) * 1)',
  },
  cellDone: {
    backgroundColor: color.successTint,
    color: color.successFg,
  },
  cellError: {
    backgroundColor: color.errorTint,
    color: color.errorFg,
  },
  cellActive: {
    color: color.fgMuted,
  },
  dot: {
    width: 'calc(var(--spacing) * 1.25)',
    height: 'calc(var(--spacing) * 1.25)',
    borderRadius: 'calc(var(--spacing) * 0.5)',
    backgroundColor: color.fgMuted,
    opacity: 0.45,
  },
  label: {
    flexGrow: 1,
    flexShrink: 1,
    flexBasis: 0,
    minWidth: 0,
    fontFamily: font.sans,
    fontSize: text.label,
    lineHeight: leading.label,
    color: color.fgMuted,
  },
  labelActive: {
    color: color.fg,
    fontWeight: weight.medium,
  },
  labelDone: {
    color: color.fgMuted,
  },
  labelError: {
    color: color.errorFg,
    fontWeight: weight.medium,
  },
  labelPending: {
    color: color.groupLabel,
  },
  meta: {
    flexShrink: 0,
    fontFamily: font.mono,
    fontSize: text.caption,
    lineHeight: leading.caption,
    color: color.fgMuted,
  },
  metaHidden: {
    opacity: 0,
  },
});
