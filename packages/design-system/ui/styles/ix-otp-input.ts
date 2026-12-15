import {
  color,
  font,
  leading,
  radius,
  size,
  space,
  text,
  weight,
} from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

export const ixOtpInput = stylex.create({
  root: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'flex-start',
  },
  rootFill: {
    width: '100%',
    alignItems: 'stretch',
  },
  group: {
    position: 'relative',
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[2],
  },
  groupFill: {
    width: '100%',
  },
  cell: {
    position: 'relative',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: space[10],
    height: space[12],
    borderRadius: radius.surface,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: color.line,
    backgroundColor: color.surface,
  },
  cellFill: {
    flexGrow: 1,
    flexShrink: 1,
    flexBasis: 0,
    minWidth: 0,
  },
  cellGap: {
    marginLeft: space[3],
  },
  cellFilled: {
    borderColor: color.lineStrong,
    backgroundColor: color.surfaceRaised,
  },
  cellActive: {
    borderColor: color.focus,
    backgroundColor: color.surfaceRaised,
  },
  cellError: {
    borderColor: color.danger,
    backgroundColor: color.errorTint,
  },
  cellSuccess: {
    borderColor: color.successFill,
    backgroundColor: color.successTint,
  },
  cellDisabled: {
    opacity: 0.5,
  },
  glyph: {
    color: color.fg,
    fontFamily: font.mono,
    fontSize: text.body,
    fontWeight: weight.medium,
    lineHeight: leading.body,
  },
  caret: {
    width: size.hairline,
    height: space[4],
    borderRadius: radius.pill,
    backgroundColor: color.fg,
  },
  status: {
    marginTop: space[2],
    minHeight: space[4],
    marginBottom: 0,
    color: color.fgMuted,
    fontFamily: font.sans,
    fontSize: text.caption,
    lineHeight: leading.caption,
  },
  statusError: {
    color: color.errorFg,
  },
  statusSuccess: {
    color: color.successFg,
  },
  nativeField: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    color: color.transparent,
    backgroundColor: color.transparent,
    fontSize: text.body,
    padding: 0,
  },
});
