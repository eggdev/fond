import { space } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

export const buttonGroup = stylex.create({
  frame: { display: 'inline-flex' },
  horizontal: { flexDirection: 'row' },
  vertical: { flexDirection: 'column' },
  attached: { borderRadius: 'calc(var(--spacing) * 2.5)' },
  detached: { gap: space[2] },
  item: { display: 'contents' },
  joined: {
    position: 'relative',
    zIndex: {
      default: 0,
      ':focus-visible': 10,
      ':hover': { default: null, '@media (hover: hover)': 10 },
    },
  },
  square: {
    borderTopLeftRadius: 0,
    borderTopRightRadius: 0,
    borderBottomLeftRadius: 0,
    borderBottomRightRadius: 0,
  },
  left: {
    borderTopLeftRadius: 'calc(var(--spacing) * 2.5)',
    borderBottomLeftRadius: 'calc(var(--spacing) * 2.5)',
  },
  right: {
    borderTopRightRadius: 'calc(var(--spacing) * 2.5)',
    borderBottomRightRadius: 'calc(var(--spacing) * 2.5)',
  },
  top: {
    borderTopLeftRadius: 'calc(var(--spacing) * 2.5)',
    borderTopRightRadius: 'calc(var(--spacing) * 2.5)',
  },
  bottom: {
    borderBottomLeftRadius: 'calc(var(--spacing) * 2.5)',
    borderBottomRightRadius: 'calc(var(--spacing) * 2.5)',
  },
  overlapX: { marginLeft: 'calc(var(--spacing) * -0.25)' },
  overlapY: { marginTop: 'calc(var(--spacing) * -0.25)' },
});
/** @public */
export const buttonGroupNative = { frame: { display: 'flex' }, item: { display: null } } as const;
