import { color, font, radius, size, space, weight } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

export const steps = stylex.create({
  root: { display: 'flex', flexDirection: 'row', alignItems: 'flex-start', gap: 0 },
  verticalRoot: { flexDirection: 'column' },
  item: { display: 'flex', flexDirection: 'column', alignItems: 'center', flex: 1 },
  verticalItem: { flexDirection: 'row', alignItems: 'flex-start', gap: space[3] },
  markerRow: {
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'center',
    width: '100%',
  },
  markerRowWithConnector: { position: 'relative', height: space[12] },
  verticalMarkerRow: {
    flexDirection: 'column',
    alignItems: 'flex-start',
    justifyContent: 'flex-start',
    width: 'auto',
  },
  marker: {
    display: 'flex',
    flexDirection: 'row',
    flexShrink: 0,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1,
    width: space[8],
    height: space[8],
    borderRadius: radius.pill,
    fontSize: 'calc(var(--spacing) * 3.5)',
    fontFamily: font.sans,
    fontWeight: weight.medium,
    transitionProperty: 'background-color,color,border-color',
    transitionDuration: 'var(--speed-regular)',
  },
  completed: { backgroundColor: color.accent, color: color.onAccent },
  current: {
    backgroundColor: color.bg,
    color: color.accent,
    boxShadow: 'var(--shadow-steps-current)',
  },
  inactive: { backgroundColor: color.surface, color: color.fgMuted },
  connector: {
    position: 'absolute',
    left: 'calc(50% - var(--spacing) * 4)',
    top: space[8],
    width: space[8],
    height: 0,
    marginTop: space[4],
    flex: 1,
    backgroundColor: color.line,
  },
  completedConnector: { backgroundColor: color.accent },
  verticalConnector: {
    width: size.hairline,
    height: space[6],
    marginLeft: space[4],
    backgroundColor: color.line,
  },
  content: { marginTop: space[2], textAlign: 'center' },
  verticalContent: { marginTop: 0, paddingBottom: space[6] },
  title: {
    fontSize: 'calc(var(--spacing) * 3.5)',
    lineHeight: space[5],
    fontFamily: font.sans,
    fontWeight: weight.medium,
    color: color.fgMuted,
  },
  currentTitle: { color: color.fg },
  description: {
    marginTop: 'calc(var(--spacing) * 0.5)',
    fontSize: space[3],
    lineHeight: space[4],
    fontFamily: font.sans,
    color: color.fgMuted,
  },
  check: { width: space[4], height: space[4] },
});

/** @public */
export const stepsNative = {
  connector: { left: '50%', marginLeft: 'calc(var(--spacing) * -4)' },
  marker: { transitionProperty: null, transitionDuration: null },
} as const;
