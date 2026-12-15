import { expect, test } from 'bun:test';

import { styleTokenProblems } from '@tools/style-tokens';

const theme = new Set([
  'accent',
  'line',
  'spacing',
  'spacing-control',
  'radius-control',
  'speed-quick',
]);
const problems = (style: Record<string, unknown>) =>
  styleTokenProblems('styles/x.ts', [{ name: 'x', namespaces: { base: style } }], theme);

test('token values, keywords, percentages and plain numbers pass', () => {
  expect(
    problems({
      backgroundColor: { default: 'var(--accent)', ':hover': 'transparent' },
      color: 'var(--accent) !important',
      paddingInline: 'calc(var(--spacing) * 4)',
      height: {
        default: 'calc(var(--spacing) * 9)',
        '@media (pointer: coarse)': 'var(--spacing-control)',
      },
      borderRadius: 'var(--radius-control)',
      borderWidth: 1,
      borderTopWidth: { default: 1, ':first-child': 0 },
      opacity: { default: null, ':active': 0.8 },
      flex: 1,
      minWidth: 0,
      width: '100%',
      display: 'inline-flex',
      transitionProperty: 'opacity, background-color',
      transitionDuration: 'var(--speed-quick)',
      background: 'var(--accent)',
      borderTop: 'var(--line) solid',
      boxShadow: { default: 'none', ':focus-visible': 'inset var(--line)' },
      textDecoration: 'underline dotted var(--accent)',
    }),
  ).toEqual([]);
});

test.each([
  [{ color: '#fff' }, 'x.base.color: `#fff` is a raw color; use a color token.'],
  [{ boxShadow: '0 0 0 3px rgb(0 0 0 / 30%)' }, 'is a raw color; use a color token.'],
  [
    { backgroundColor: { ':hover': 'white' } },
    'x.base.backgroundColor: `white` is not a color token.',
  ],
  [{ background: 'red' }, 'x.base.background: `red` is not a color token.'],
  [{ fill: 'white' }, 'x.base.fill: `white` is not a color token.'],
  [{ stroke: 'black' }, 'x.base.stroke: `black` is not a color token.'],
  [
    { borderTop: 'var(--line) solid red' },
    'x.base.borderTop: `red` in `var(--line) solid red` is not a color token.',
  ],
  [
    { boxShadow: 'inset var(--line) navy' },
    'x.base.boxShadow: `navy` in `inset var(--line) navy` is not a color token.',
  ],
  [{ padding: '13px' }, 'x.base.padding: `13px` is a raw size or time; use a token.'],
  [{ gap: 12 }, 'x.base.gap: `12` is a raw size; use a token.'],
  [{ borderRadius: 'calc(var(--radius-control) + 2px)' }, 'is a raw size or time; use a token.'],
  [{ transitionDuration: '300ms' }, 'x.base.transitionDuration: `300ms` is not a speed token.'],
  [{ transitionProperty: 'all' }, '`all` tweens every property; name each property.'],
  [
    { transition: 'opacity var(--speed-quick)' },
    'the `transition` shorthand tweens every property',
  ],
  [{ color: 'var(--purple)' }, 'x.base.color: `var(--purple)` is not a theme variable.'],
])('%p breaks the token rules', (style, message) => {
  const found = problems(style);
  expect(found).toHaveLength(1);
  expect(found[0]).toContain(message);
  expect(found[0]).toStartWith('styles/x.ts: x.base.');
});

test('a problem names each export, including a native override', () => {
  expect(
    styleTokenProblems(
      'styles/x.ts',
      [
        { name: 'x', namespaces: { base: { color: 'var(--accent)' } } },
        { name: 'xNative', namespaces: { base: { minHeight: 44 } } },
      ],
      theme,
    ),
  ).toEqual(['styles/x.ts: xNative.base.minHeight: `44` is a raw size; use a token.']);
});

test('pseudo-element declarations use the rules for each CSS property', () => {
  expect(problems({ '::after': { zIndex: -1, borderWidth: 1, color: 'var(--accent)' } })).toEqual(
    [],
  );
  expect(problems({ '::after': { width: 3 } })[0]).toContain('base.::after.width');
});
