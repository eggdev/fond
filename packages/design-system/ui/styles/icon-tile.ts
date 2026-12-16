import { color, radius, size, space } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

export const iconTile = stylex.create({
  root: {
    position: 'relative',
    display: 'inline-flex',
    flexShrink: 0,
    alignItems: 'center',
    justifyContent: 'center',
    verticalAlign: 'middle',
    borderRadius: radius.control,
    isolation: 'isolate',
    '::after': {
      content: '""',
      position: 'absolute',
      zIndex: -1,
    },
  },
  outline: {
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: color.line,
    backgroundColor: color.bg,
  },
  elevated: {
    borderWidth: 2,
    borderStyle: 'solid',
    borderColor: color.bg,
    backgroundColor: color.surface,
    color: color.fg,
    boxShadow: 'var(--shadow-specimen)',
  },
  soft: {
    color: color.accent,
    backgroundColor: 'var(--icon-tile-soft-bg)',
    '::after': {
      borderWidth: size.hairline,
      borderStyle: 'solid',
      borderColor: 'var(--icon-tile-soft-line)',
      backgroundColor: 'var(--icon-tile-soft-fill)',
    },
  },
  solid: { backgroundColor: color.accent, color: color.onAccent },
  frame: {
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: color.line,
    backgroundColor: 'var(--icon-tile-frame-bg)',
    '::after': {
      borderWidth: size.hairline,
      borderStyle: 'solid',
      borderColor: color.line,
      backgroundColor: color.surface,
      boxShadow: 'var(--shadow-specimen)',
    },
  },
  xs: {
    width: space[6],
    height: space[6],
    padding: 'calc(var(--spacing) * 0.5)',
    '::after': {
      inset: 'calc(var(--spacing) * 0.5)',
      borderRadius: 'calc(var(--radius-control) - var(--spacing) * 0.5)',
    },
  },
  sm: {
    width: space[8],
    height: space[8],
    padding: 'calc(var(--spacing) * 0.5)',
    '::after': {
      inset: 'calc(var(--spacing) * 0.5)',
      borderRadius: 'calc(var(--radius-control) - var(--spacing) * 0.5)',
    },
  },
  defaultSize: {
    width: space[10],
    height: space[10],
    padding: 'calc(var(--spacing) * 0.75)',
    '::after': {
      inset: 'calc(var(--spacing) * 0.75)',
      borderRadius: 'calc(var(--radius-control) - var(--spacing) * 0.75)',
    },
  },
  lg: {
    width: space[12],
    height: space[12],
    padding: 'calc(var(--spacing) * 0.75)',
    '::after': {
      inset: 'calc(var(--spacing) * 0.75)',
      borderRadius: 'calc(var(--radius-control) - var(--spacing) * 0.75)',
    },
  },
  xl: {
    width: space[14],
    height: space[14],
    padding: 'calc(var(--spacing) * 1)',
    '::after': {
      inset: 'calc(var(--spacing) * 1)',
      borderRadius: 'calc(var(--radius-control) - var(--spacing) * 1)',
    },
  },
  defaultRadius: { borderRadius: radius.control },
  fullRadius: { borderRadius: radius.pill },
});

/** @public */
export const iconTileNative = {
  root: { verticalAlign: null, isolation: null, '::after': null },
  outline: {},
  elevated: {},
  soft: { '::after': null, backgroundColor: null },
  solid: {},
  frame: { '::after': null, backgroundColor: null },
  xs: { padding: null, '::after': null },
  sm: { padding: null, '::after': null },
  defaultSize: { padding: null, '::after': null },
  lg: { padding: null, '::after': null },
  xl: { padding: null, '::after': null },
  defaultRadius: {},
  fullRadius: {},
} as const;
