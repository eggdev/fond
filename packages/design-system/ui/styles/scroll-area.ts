import { color, radius, size, space } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

const track = 'calc(var(--spacing) * 2.5)';

export const scrollArea = stylex.create({
  root: { position: 'relative', overflow: 'hidden' },
  gutter: { scrollbarGutter: 'stable' },
  fade: {
    maskImage: `linear-gradient(to bottom, transparent, ${color.bg} ${space[4]}, ${color.bg} calc(100% - ${space[4]}), transparent)`,
  },
  viewport: {
    width: '100%',
    height: '100%',
    borderRadius: 'inherit',
    scrollbarWidth: 'none',
    '::-webkit-scrollbar': { display: 'none' },
  },
  scrollX: { overflowX: 'scroll' },
  hiddenX: { overflowX: 'hidden' },
  scrollY: { overflowY: 'scroll' },
  hiddenY: { overflowY: 'hidden' },
  content: { display: 'table', minWidth: '100%' },
  bar: {
    position: 'absolute',
    display: 'flex',
    touchAction: 'none',
    userSelect: 'none',
    paddingTop: size.hairline,
    paddingRight: size.hairline,
    paddingBottom: size.hairline,
    paddingLeft: size.hairline,
  },
  vertical: {
    top: 0,
    right: 0,
    width: track,
    height: '100%',
    borderLeftWidth: size.hairline,
    borderLeftStyle: 'solid',
    borderLeftColor: color.transparent,
  },
  horizontal: {
    bottom: 0,
    left: 0,
    height: track,
    flexDirection: 'column',
    borderTopWidth: size.hairline,
    borderTopStyle: 'solid',
    borderTopColor: color.transparent,
  },
  thumb: { position: 'relative', borderRadius: radius.pill, backgroundColor: color.line },
  /** The source gives only the vertical thumb `flex-1`: a horizontal thumb has no height, so it is not drawn. */
  thumbVertical: { flexGrow: 1, flexShrink: 1, flexBasis: '0%' },
  corner: { position: 'absolute', right: 0, bottom: 0, display: 'none' },
});
/** Native scrolls with the system's indicators, so the web's bars, mask and hidden scrollbar are dropped. */
/** @public */
export const scrollAreaNative = {
  gutter: { scrollbarGutter: null },
  fade: { maskImage: null },
  viewport: { borderRadius: null, scrollbarWidth: null, '::-webkit-scrollbar': null },
  scrollX: { overflowX: null },
  hiddenX: { overflowX: null },
  scrollY: { overflowY: null },
  hiddenY: { overflowY: null },
  content: { display: null },
  bar: { touchAction: null },
  vertical: { borderLeftStyle: null },
  horizontal: { borderTopStyle: null },
} as const;
