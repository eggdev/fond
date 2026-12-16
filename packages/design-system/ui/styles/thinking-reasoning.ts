import { color, font, space, text, weight } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

export const thinkingReasoning = stylex.create({
  root: {
    display: 'flex',
    flexDirection: 'column',
    width: 'calc(var(--spacing) * 90)',
    maxWidth: '100%',
    minHeight: 'calc(var(--spacing) * 51.5)',
    fontFamily: font.sans,
    color: color.fgMuted,
  },
  header: {
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[2],
    minHeight: space[5],
    padding: 0,
    borderWidth: 0,
    backgroundColor: 'transparent',
    color: color.fgMuted,
    textAlign: 'start',
    fontFamily: font.sans,
    fontSize: text.caption,
    lineHeight: 'var(--text-caption--line-height)',
    fontWeight: weight.medium,
    cursor: 'pointer',
  },
  viewport: { marginTop: space[2], overflow: 'hidden' },
  sentences: { display: 'flex', flexDirection: 'column', gap: space[1] },
  sentence: {
    margin: 0,
    minHeight: space[10],
    color: color.fgMuted,
    fontSize: text.caption,
    lineHeight: 'var(--text-caption--line-height)',
  },
});
