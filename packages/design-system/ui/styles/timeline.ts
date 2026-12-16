import { color, font, radius, size, space, weight } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

export const timeline = stylex.create({
  root: { display: 'flex', flexDirection: 'column' },
  item: { display: 'flex', flexDirection: 'row', gap: space[3] },
  rail: { display: 'flex', flexDirection: 'column', alignItems: 'center' },
  marker: {
    display: 'flex',
    flexDirection: 'row',
    flexShrink: 0,
    alignItems: 'center',
    justifyContent: 'center',
    width: space[7],
    height: space[7],
    borderRadius: radius.pill,
    boxShadow: 'var(--shadow-status-ring)',
  },
  markerDefault: { backgroundColor: color.line },
  markerSuccess: { backgroundColor: color.successFill },
  markerWarning: { backgroundColor: color.warningFill },
  markerDestructive: { backgroundColor: color.danger },
  markerIcon: { backgroundColor: color.surface },
  icon: { color: color.fgMuted, fontSize: space[3], lineHeight: space[4] },
  connector: {
    flex: 1,
    width: size.hairline,
    minHeight: space[1],
    marginTop: space[1],
    backgroundColor: color.line,
  },
  content: { paddingBottom: space[6], minWidth: 0 },
  lastContent: { paddingBottom: 0 },
  heading: {
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'baseline',
    columnGap: space[2],
    flexWrap: 'wrap',
  },
  title: {
    fontFamily: font.sans,
    fontSize: 'calc(var(--spacing) * 3.5)',
    lineHeight: space[5],
    fontWeight: weight.medium,
    color: color.fg,
  },
  date: { fontFamily: font.sans, fontSize: space[3], lineHeight: space[4], color: color.fgMuted },
  description: {
    marginTop: space[1],
    fontFamily: font.sans,
    fontSize: 'calc(var(--spacing) * 3.5)',
    lineHeight: space[5],
    color: color.fgMuted,
  },
});

/**
 * Native cannot draw a ring outside the marker, so it keeps a background-colored border.
 * @public
 */
export const timelineNative = {
  marker: { borderWidth: 2, borderStyle: 'solid', borderColor: color.bg },
} as const;
