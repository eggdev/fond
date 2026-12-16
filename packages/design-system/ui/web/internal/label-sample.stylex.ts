import { color, font, space } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

/*
 * Web only: the plain controls the source's label demo draws beside a label. They are
 * bare elements, so the focus ring is the browser's, not the design system's.
 */
export const labelSample = stylex.create({
  input: {
    height: space[9],
    width: 'calc(var(--spacing) * 64)',
    maxWidth: '100%',
    margin: 0,
    borderRadius: 'calc(var(--spacing) * 1.6)',
    borderStyle: 'solid',
    borderWidth: 1,
    borderColor: 'var(--press)',
    backgroundColor: 'transparent',
    paddingInline: space[3],
    paddingBlock: 0,
    fontFamily: font.sans,
    fontSize: 'calc(var(--spacing) * 3.5)',
    lineHeight: space[5],
    color: color.fg,
    outlineColor: 'var(--focus-outline)',
  },
  checkbox: { margin: 0, outlineColor: 'var(--focus-outline)' },
});
