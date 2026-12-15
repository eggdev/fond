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

const sourceText = {
  fontFamily: font.sans,
  fontSize: text.caption,
  lineHeight: leading.caption,
} as const;

export const webSearch = stylex.create({
  root: { display: 'flex', flexDirection: 'column', width: '100%' },
  header: {
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[2],
    minWidth: 0,
  },
  headerIcon: { color: color.fgMuted },
  label: { ...sourceText, flexShrink: 1, minWidth: 0, color: color.fg, fontWeight: weight.medium },
  quote: { color: color.fgMuted, fontWeight: weight.normal },
  toggle: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: space[6],
    height: space[6],
    borderRadius: radius.control,
  },
  results: { display: 'flex', flexDirection: 'row', gap: space[2], marginTop: space[1] },
  rail: {
    width: size.hairline,
    marginLeft: space[1],
    borderLeftWidth: size.hairline,
    borderLeftColor: color.line,
  },
  list: {
    display: 'flex',
    flexDirection: 'column',
    flexShrink: 1,
    flexGrow: 1,
    minWidth: 0,
    gap: space[2],
    paddingBlock: space[1],
    paddingLeft: space[2],
  },
  site: { display: 'flex', flexDirection: 'row', alignItems: 'center', gap: space[2], minWidth: 0 },
  bullet: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: space[4],
    height: space[4],
  },
  statusPending: { color: color.fgMuted },
  statusLoading: { color: color.infoFg },
  statusDone: { color: color.successFg },
  title: { ...sourceText, flexShrink: 0, color: color.fg, fontWeight: weight.medium },
  titlePending: { color: color.fgMuted },
  sep: { ...sourceText, flexShrink: 0, color: color.fgMuted },
  url: { ...sourceText, flexShrink: 1, minWidth: 0, color: color.fgMuted },
});
