import { color, size, space } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

// The shadcn resizable classes over react-resizable-panels' inline styles.

export const resizable = stylex.create({
  /** `flex h-full w-full`, and the library's `overflow: hidden`. */
  group: {
    display: 'flex',
    flexDirection: 'row',
    height: '100%',
    width: '100%',
    overflow: 'hidden',
  },
  /** `data-[panel-group-direction=vertical]:flex-col`. */
  groupVertical: { flexDirection: 'column' },
  /** The library's panel style; `flex-grow` is the panel's size. */
  panel: { flexBasis: 0, flexShrink: 1, overflow: 'hidden' },
  /** Panels take no pointer events while a handle is dragged. */
  dragging: { pointerEvents: 'none' },
  /** `relative flex w-px items-center justify-center bg-border` with a 4px hit strip. */
  handle: {
    position: 'relative',
    display: 'flex',
    width: size.hairline,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: color.line,
    touchAction: 'none',
    userSelect: 'none',
    outlineStyle: { default: null, ':focus-visible': 'none' },
    // `ring-1 ring-primary ring-offset-1`: a white offset inside a one pixel accent ring.
    boxShadow: {
      default: null,
      ':focus-visible': `0 0 0 ${size.hairline} ${color.onAccent}, 0 0 0 calc(${size.hairline} * 2) ${color.focus}`,
    },
    '::after': {
      content: '""',
      position: 'absolute',
      top: 0,
      bottom: 0,
      left: '50%',
      width: space[1],
      transform: 'translateX(-50%)',
    },
  },
  /** `data-[panel-group-direction=vertical]:h-px w-full`, the strip across. */
  handleVertical: {
    height: size.hairline,
    width: '100%',
    '::after': { left: 0, height: space[1], width: '100%', transform: 'translateY(-50%)' },
  },
  /** `z-10 flex h-4 w-3 items-center justify-center rounded-sm border border-border bg-background`. */
  grip: {
    zIndex: 10,
    display: 'flex',
    height: space[4],
    width: space[3],
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 'calc(var(--radius-control) - var(--spacing) * 1)',
    borderWidth: size.hairline,
    borderStyle: 'solid',
    borderColor: color.line,
    backgroundColor: color.bg,
    color: color.fgMuted,
  },
  /** `[&[data-panel-group-direction=vertical]>div]:rotate-90`. */
  gripVertical: { transform: 'rotate(90deg)' },
});

/** Native draws no hit strip: the handle's touch area is its own child view. */
export const resizableNative = {
  handle: {
    boxShadow: null,
    outlineStyle: null,
    touchAction: null,
    userSelect: null,
    '::after': null,
  },
  handleVertical: { '::after': null },
  grip: { borderRadius: null },
  gripVertical: { transform: null },
  dragging: { pointerEvents: null },
} as const;
