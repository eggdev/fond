import { color } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

export const radial = stylex.create({
  header: { alignItems: 'center', paddingBottom: 0 },
  content: { paddingBottom: 0 },
  centered: { display: 'flex', alignItems: 'center' },
  footer: { flexDirection: 'column', gap: 8, fontSize: 14, lineHeight: 1 },
  trend: { display: 'flex', alignItems: 'center', gap: 8, fontWeight: 500 },
  note: { display: 'flex', alignItems: 'center', gap: 8, color: color.fgMuted },
  plot: {
    position: 'relative',
    width: 250,
    maxWidth: '100%',
    aspectRatio: '1',
    marginInline: 'auto',
    fontSize: 12,
    lineHeight: '16px',
    touchAction: 'pan-y',
  },
  svg: { display: 'block', width: '100%', height: '100%', overflow: 'visible' },
  grid: { stroke: color.line },
  track: { fill: color.surface },
  page: { fill: color.bg },
  label: {
    fill: color.onAccent,
    fontSize: 11,
    textTransform: 'capitalize',
    mixBlendMode: 'luminosity',
  },
  large: { fill: color.fg, fontSize: 36, fontWeight: 600 },
  medium: { fill: color.fg, fontSize: 24, fontWeight: 600 },
  caption: { fill: color.fgMuted },
  card: {
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: color.line,
    borderRadius: 10,
    backgroundColor: color.bg,
    paddingBlock: 8,
    paddingInline: 12,
    boxShadow: '0 4px 16px rgb(0 0 0 / 8%)',
  },
});
