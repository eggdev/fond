import { color, font, radius, space, weight } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

const small = { fontSize: 'calc(var(--spacing) * 3)', lineHeight: space[4] } as const;

/**
 * The layout shared by the radar, ring, sankey, sunburst and choropleth charts on web and native:
 * the plot box, the tooltip card, the centered label and the hint line. Web-only CSS lives in
 * `web/internal/charts-specialty.stylex.ts`.
 */
export const chartsSpecialty = stylex.create({
  root: { position: 'relative', flexShrink: 0 },
  fill: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
  center: {
    position: 'absolute',
    display: 'flex',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tip: {
    position: 'absolute',
    display: 'flex',
    flexDirection: 'column',
    gap: space[1],
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: color.line,
    borderRadius: radius.control,
    backgroundColor: color.bg,
    paddingInline: space[3],
    paddingBlock: space[2],
  },
  tipTitle: {
    color: color.fg,
    fontFamily: font.sans,
    fontWeight: weight.medium,
    ...small,
  },
  tipRow: { display: 'flex', flexDirection: 'row', alignItems: 'center', gap: space[2] },
  tipLabel: { color: color.fgMuted, fontFamily: font.sans, ...small },
  tipValue: {
    color: color.fg,
    fontFamily: font.sans,
    fontWeight: weight.medium,
    marginLeft: space[1],
    ...small,
  },
  swatch: { width: space[2], height: space[2], borderRadius: radius.pill },
  hint: {
    color: color.fgMuted,
    fontFamily: font.sans,
    textAlign: 'center',
    ...small,
  },
  crumbs: {
    display: 'flex',
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: space[1],
  },
  crumbSep: { color: color.fgMuted, fontFamily: font.sans, ...small },
});
