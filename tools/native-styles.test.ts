import { describe, expect, test } from 'bun:test';

import * as NativeStyles from '@tools/native-styles';
import type { Namespaces, NativeValues } from '@tools/native-styles';

const values: NativeValues = {
  variables: new Map([
    ['accent', 't.accent'],
    ['accent-hover', 't.accentHover'],
    ['fg', 't.fg'],
    ['fg-muted', 't.fgMuted'],
    ['line', 't.line'],
    ['spacing-control', 'nativeMetrics.controlHeight'],
    ['text-label', 'nativeMetrics.textLabel'],
    ['text-body--line-height', 'nativeMetrics.bodyLineHeight'],
    ['font-sans', 'nativeMetrics.fontFamily'],
    ['font-weight-semibold', '"600"'],
    ['elevation-focus', 'unused'],
  ]),
  spacing: 'nativeMetrics.spacing',
};
const style = (input: Record<string, unknown>) =>
  NativeStyles.nativeStyle('styles/x.ts: x.base', input, values);

describe('strips what native does not draw', () => {
  test('hover, focus ring, transition, outline, cursor, selection and shadow', () => {
    expect(
      style({
        backgroundColor: {
          default: 'var(--accent)',
          ':hover': { '@media (hover: hover)': 'var(--accent-hover)' },
          ':focus-visible': 'var(--fg)',
        },
        transitionProperty: 'opacity',
        transitionDuration: '1s',
        outlineStyle: 'none',
        outlineWidth: 2,
        cursor: 'pointer',
        userSelect: 'none',
        boxShadow: { default: null, ':focus-visible': 'var(--elevation-focus)' },
      }),
    ).toEqual({ view: { backgroundColor: 't.accent' }, text: {} });
  });

  test('breakpoints and hover-only media keep the touch value', () => {
    expect(
      style({
        height: {
          default: 'var(--spacing-control)',
          '@media (min-width: 64rem)': 10,
          '@media (hover: hover)': 12,
          '@media (pointer: fine)': 14,
        },
      }),
    ).toEqual({ view: { height: 'nativeMetrics.controlHeight' }, text: {} });
  });

  test('a flex box display, and a zero flexShrink, which is the native default', () => {
    expect(style({ display: 'inline-flex', flexShrink: 0, flexDirection: 'column' })).toEqual({
      view: { flexDirection: '"column"' },
      text: {},
    });
  });
});

describe('maps web conditions to native states', () => {
  test('active is pressed, and disabled or aria-disabled is disabled', () => {
    expect(
      style({
        backgroundColor: {
          default: 'var(--accent)',
          ':active': { default: 'var(--accent-hover)', '@media (hover: hover)': 'var(--fg)' },
        },
        opacity: { default: null, ':disabled': 0.5, '[aria-disabled="true"]': 0.4 },
      }),
    ).toEqual({
      view: { backgroundColor: 't.accent', opacity: '1' },
      text: {},
      pressed: { backgroundColor: 't.accentHover' },
      disabled: { opacity: '0.4' },
    });
  });

  test('an enabled-only hover drops and an enabled-only press is pressed', () => {
    expect(
      style({
        backgroundColor: {
          default: 'var(--accent)',
          ':enabled:hover': { default: null, '@media (hover: hover)': 'var(--fg)' },
          ':enabled:active': 'var(--accent-hover)',
          ':disabled': 'var(--line)',
        },
      }),
    ).toEqual({
      view: { backgroundColor: 't.accent' },
      text: {},
      pressed: { backgroundColor: 't.accentHover' },
      disabled: { backgroundColor: 't.line' },
    });
  });
  test('a coarse pointer applies, since native is touch', () => {
    expect(
      style({ height: { default: 'calc(var(--spacing) * 9)', '@media (pointer: coarse)': 44 } }),
    ).toEqual({ view: { height: '44' }, text: {} });
  });

  test('first and last child become states', () => {
    expect(style({ borderTopWidth: { default: 1, ':first-child': 0, ':last-child': 2 } })).toEqual({
      view: { borderTopWidth: '1' },
      text: {},
      first: { borderTopWidth: '0' },
      last: { borderTopWidth: '2' },
    });
  });

  test('the placeholder color becomes placeholderTextColor', () => {
    expect(style({ color: { default: 'var(--fg)', '::placeholder': 'var(--fg-muted)' } })).toEqual({
      view: {},
      text: { color: 't.fg' },
      placeholderTextColor: 't.fgMuted',
    });
  });
});

describe('maps values and properties', () => {
  test('tokens, spacing steps, units, logical sides and text properties', () => {
    expect(
      style({
        display: 'flex',
        paddingInline: 'calc(var(--spacing) * 4)',
        paddingBlock: '0.5rem',
        marginInline: '3px',
        marginBlock: 0,
        width: '100%',
        opacity: '50%',
        borderColor: 'var(--line)',
        fontFamily: 'var(--font-sans)',
        fontSize: 'var(--text-label)',
        lineHeight: 'var(--text-body--line-height)',
        fontWeight: 'var(--font-weight-semibold)',
        letterSpacing: 1,
        textAlign: 'center',
      }),
    ).toEqual({
      view: {
        paddingHorizontal: 'nativeMetrics.spacing * 4',
        paddingVertical: '8',
        marginHorizontal: '3',
        marginVertical: '0',
        width: '"100%"',
        opacity: '0.5',
        borderColor: 't.line',
        flexDirection: '"row"',
      },
      text: {
        fontFamily: 'nativeMetrics.fontFamily',
        fontSize: 'nativeMetrics.textLabel',
        lineHeight: 'nativeMetrics.bodyLineHeight',
        fontWeight: '"600"',
        letterSpacing: '1',
        textAlign: '"center"',
      },
    });
  });

  test('a numeric font weight is a string', () => {
    expect(style({ fontWeight: 600 })['text']).toEqual({ fontWeight: '"600"' });
    expect(style({ fontWeight: '500' })['text']).toEqual({ fontWeight: '"500"' });
  });

  test('display none stays', () => {
    expect(style({ display: 'none' })['view']).toEqual({ display: '"none"' });
  });
});

describe('fails on what native cannot lay out', () => {
  test.each([
    [
      { display: 'grid' },
      'styles/x.ts: x.base.display: native lays out only flex boxes, not `grid`.',
    ],
    [
      { display: 'block' },
      'styles/x.ts: x.base.display: native lays out only flex boxes, not `block`.',
    ],
    [
      { display: 'contents' },
      'styles/x.ts: x.base.display: native lays out only flex boxes, not `contents`.',
    ],
    [{ position: 'fixed' }, 'styles/x.ts: x.base.position: native cannot lay out `fixed`.'],
    [{ position: 'sticky' }, 'styles/x.ts: x.base.position: native cannot lay out `sticky`.'],
    [
      { position: { default: 'relative', ':active': 'fixed' } },
      'styles/x.ts: x.base.position: native cannot lay out `fixed`.',
    ],
    [{ float: 'left' }, 'styles/x.ts: x.base.float: native cannot lay out `left`.'],
    [
      { gridTemplateColumns: '1fr' },
      'styles/x.ts: x.base.gridTemplateColumns: native has no `gridTemplateColumns`.',
    ],
    [
      { color: { ':visited': 'var(--fg)' } },
      'styles/x.ts: x.base.color: native has no equivalent of `:visited`.',
    ],
    [
      { color: { '@supports (color: red)': 'var(--fg)' } },
      'styles/x.ts: x.base.color: native has no equivalent of `@supports (color: red)`.',
    ],
    [
      { width: 'calc(100% - 4px)' },
      'styles/x.ts: x.base.width: cannot read `calc(100% - 4px)` on native.',
    ],
    [{ color: 'var(--nope)' }, 'styles/x.ts: x.base.color: `--nope` has no native value.'],
    [
      { lineHeight: 1.5 },
      'styles/x.ts: x.base.lineHeight: a unitless line height has no native size; use a token.',
    ],
    [
      { color: { ':active': 'var(--fg)' } },
      'styles/x.ts: x.base.color: native cannot change text style in the `pressed` state.',
    ],
    [
      { backgroundColor: { ':active': 'var(--fg)' } },
      'styles/x.ts: x.base.backgroundColor: the `pressed` state needs a resting value on native.',
    ],
    [
      { opacity: { ':active': { ':disabled': 0.5 } } },
      'styles/x.ts: x.base.opacity: native cannot combine `pressed` and `:disabled`.',
    ],
    [
      { fontSize: { '::placeholder': 'var(--text-label)' } },
      'styles/x.ts: x.base.fontSize: native styles only the color of a placeholder.',
    ],
  ])('%p', (input, message) => {
    expect(() => style(input)).toThrow(new NativeStyles.StyleError(message));
  });
});

describe('emits a native style module', () => {
  test('merges the native override and removes a property set to null', () => {
    const code = NativeStyles.emitNativeStyles(
      'styles/x.ts',
      {
        styles: [{ name: 'x', namespaces: { base: { height: 10, color: 'var(--fg)' } } }],
        overrides: { x: { base: { height: null, minHeight: 'var(--spacing-control)' } } },
      },
      values,
    );
    expect(code).toContain(
      'export const x = (t: NativePalette) => ({ base: { view: { minHeight: nativeMetrics.controlHeight }, text: { color: t.fg } } }) as const;',
    );
    expect(code).toContain("import * as NativeTokens from '@repo/design-system/ui/native-tokens';");
  });

  test('names an unused palette and leaves out an unused metrics import', () => {
    const code = NativeStyles.emitNativeStyles(
      'styles/x.ts',
      { styles: [{ name: 'x', namespaces: { base: { flex: 1 } } }], overrides: {} },
      values,
    );
    expect(code).toContain('export const x = (_t: NativePalette) =>');
    expect(code).not.toContain('nativeMetrics');
  });

  test('names the palette of each export from its own body', () => {
    const code = NativeStyles.emitNativeStyles(
      'styles/x.ts',
      {
        styles: [
          { name: 'colored', namespaces: { base: { color: 'var(--fg)' } } },
          { name: 'plain', namespaces: { base: { flex: 1 } } },
        ],
        overrides: {},
      },
      values,
    );
    expect(code).toContain('export const colored = (t: NativePalette) =>');
    expect(code).toContain('export const plain = (_t: NativePalette) =>');
  });

  test('fails on an override of a missing namespace or export', () => {
    const namespaces: Namespaces = { base: { flex: 1 } };
    expect(() =>
      NativeStyles.emitNativeStyles(
        'styles/x.ts',
        { styles: [{ name: 'x', namespaces }], overrides: { x: { other: {} } } },
        values,
      ),
    ).toThrow(
      new NativeStyles.StyleError('styles/x.ts: xNative overrides `other`, which `x` lacks.'),
    );
    expect(() =>
      NativeStyles.emitNativeStyles(
        'styles/x.ts',
        { styles: [{ name: 'x', namespaces }], overrides: { y: {} } },
        values,
      ),
    ).toThrow(
      new NativeStyles.StyleError('styles/x.ts: yNative overrides no `stylex.create` export.'),
    );
  });
});
