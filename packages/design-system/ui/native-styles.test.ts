import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import type { NativePalette } from '@repo/design-system/ui/native-tokens';
import { button as uiButton } from '@repo/design-system/ui/native/button';
import * as NativeList from '@repo/design-system/ui/native/list';
import { screen } from '@repo/design-system/ui/native/screen';
import { textField } from '@repo/design-system/ui/native/text-field';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ButtonVariant } from '@repo/design-system/ui/options';
import { Effect, Layer, Schema } from 'effect';
import { UiSchema } from 'effect/ui';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

/*
 * The style objects that the native Button, List and TextField draw, in both
 * palettes. Their styles are generated from the shared StyleX files, so this
 * pins each value that the generation must keep.
 */
const byProp = (name: string, value: string): Locator.Locator =>
  Locator.make(`${name} ${value}`, (root) =>
    Locator.elements(root).filter((node) => node.props?.[name] === value),
  );
const byLabel = (label: string) => byProp('accessibilityLabel', label);

const variants: ReadonlyArray<ButtonVariant> = [
  'primary',
  'secondary',
  'outline',
  'destructive',
  'ghost',
  'link',
];
const buttonSamples = variants.flatMap((variant) =>
  [false, true].flatMap((small) =>
    [false, true].map((disabled) => ({
      variant,
      small,
      disabled,
      label: `${variant}${small ? ' small' : ''}${disabled ? ' disabled' : ''}`,
    })),
  ),
);
const rowSamples = [false, true].flatMap((first) =>
  [false, true].map((last) => ({ first, last, id: `row ${first} ${last}` })),
);

const SampleMessage = UiSchema.TaggedEnum({ Pressed: {}, Typed: { value: Schema.String } });

const StyleSamples = Native.component({
  name: 'NativeDesignSystemStyleSamples',
  model: Schema.Null,
  message: SampleMessage,
  reads: Theme.nativeThemeReads,
}).make({
  init: () => null,
  update: { Pressed: ($) => $, Typed: ($) => $ },
  view: (h) =>
    screen(h).children(
      ...buttonSamples.map(({ variant, small, disabled, label }) =>
        uiButton(h, { label, variant, small, disabled, onPress: SampleMessage.Pressed() }),
      ),
      NativeList.list(h).prop('testID', 'list'),
      NativeList.listItem(h).prop('testID', 'item'),
      ...rowSamples.map(({ first, last, id }) =>
        NativeList.listRow(h, { first, last }).prop('testID', id),
      ),
      NativeList.listHeader(h).prop('testID', 'header'),
      NativeList.listNote(h).prop('testID', 'note'),
      textField(h, {
        label: 'enabled',
        value: '',
        onUpdate: (value) => SampleMessage.Typed({ value }),
      }),
      textField(h, {
        label: 'disabled',
        value: '',
        disabled: true,
        onUpdate: (value) => SampleMessage.Typed({ value }),
      }),
    ),
});

const StyleRoot = Native.component({
  name: 'NativeDesignSystemStyleRoot',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => Theme.NativeThemeProvider(h, { view: () => StyleSamples(h, {}) }),
});

/** The style each control drew before StyleX generated it, for each palette. */
const expected = (t: NativePalette) => {
  const foreground: globalThis.Record<ButtonVariant, string> = {
    primary: t.onAccent,
    secondary: t.secondaryFg,
    outline: t.fg,
    destructive: t.cardFg,
    ghost: t.fgMuted,
    link: t.accentText,
  };
  const background: globalThis.Record<ButtonVariant, string> = {
    primary: t.accent,
    secondary: t.press,
    outline: 'transparent',
    destructive: t.danger,
    ghost: 'transparent',
    link: 'transparent',
  };
  const disabledBackground = (variant: ButtonVariant) =>
    variant === 'ghost' || variant === 'link' ? 'transparent' : t.disabled;
  const item = {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: t.line,
  };
  const field = (label: string, disabled: boolean) => ({
    value: '',
    placeholder: label,
    accessibilityLabel: label,
    secureTextEntry: false,
    editable: !disabled,
    maxLength: 200,
    placeholderTextColor: disabled ? t.disabledFg : t.fgMuted,
    height: 36,
    minHeight: 36,
    flexShrink: 1,
    minWidth: 0,
    width: '100%',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: t.line,
    backgroundColor: disabled ? t.disabled : t.press,
    lineHeight: 20,
    fontFamily: 'Inter',
    fontSize: 14,
    color: disabled ? t.disabledFg : t.fg,
    borderRadius: 6.4,
  });
  return {
    buttons: buttonSamples.map(({ variant, small, disabled, label }) => ({
      view: {
        accessible: true,
        accessibilityRole: 'button',
        accessibilityLabel: label,
        position: 'relative',
        height: small ? 32 : 36,
        paddingHorizontal: small ? 12 : 16,
        gap: 8,
        borderRadius: 8,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: disabled ? disabledBackground(variant) : background[variant],
        ...(['secondary', 'outline'].includes(variant)
          ? { borderWidth: 1, borderColor: t.line, borderStyle: 'solid' }
          : {}),
        ...(disabled ? { borderColor: t.line } : {}),
        hitSlop: small
          ? { top: 8, bottom: 8, left: 8, right: 8 }
          : { top: 4, bottom: 4, left: 4, right: 4 },
        // A disabled button draws the disabled fill and label, never opacity.
        ...(disabled
          ? { accessibilityState: { disabled: true, busy: false } }
          : {
              accessibilityState: { disabled: false, busy: false },
              collapsable: false,
              focusable: true,
            }),
      },
      pressed: disabled ? undefined : { opacity: 0.95 },
      text: {
        color: disabled ? t.disabledFg : foreground[variant],
        fontFamily: 'Inter',
        fontSize: small ? 13 : 14,
        lineHeight: small ? 18 : 20,
        fontWeight: '500',
        ...(variant === 'link' || (disabled && variant === 'ghost')
          ? { textDecorationLine: 'none' }
          : {}),
      },
    })),
    list: {
      borderWidth: 1,
      borderColor: t.line,
      borderRadius: 12,
      backgroundColor: t.surface,
      overflow: 'hidden',
      testID: 'list',
    },
    item: { ...item, testID: 'item' },
    rows: rowSamples.map(({ first, last, id }) => ({
      ...item,
      marginHorizontal: 16,
      borderLeftWidth: 1,
      borderRightWidth: 1,
      borderTopWidth: first ? 1 : 0,
      borderColor: t.line,
      borderTopLeftRadius: first ? 12 : 0,
      borderTopRightRadius: first ? 12 : 0,
      borderBottomLeftRadius: last ? 12 : 0,
      borderBottomRightRadius: last ? 12 : 0,
      backgroundColor: t.surface,
      testID: id,
    })),
    header: {
      minHeight: 44,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 8,
      paddingHorizontal: 16,
      testID: 'header',
    },
    note: {
      color: t.fg,
      fontFamily: 'Inter',
      fontSize: 16,
      lineHeight: 24,
      paddingHorizontal: 16,
      testID: 'note',
    },
    fields: [field('enabled', false), field('disabled', true)],
  };
};

/** A copy of what a node holds now: the host changes its props in place. */
const plain = (value: unknown) => structuredClone(value);

test('native controls keep their style in each palette', async () => {
  await Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const device = yield* TestDevice.TestDevice;
        const play = yield* Play.make(StyleRoot, {});
        const props = (locator: Locator.Locator) => plain(play.root.get(locator).props);
        const drawn = () => ({
          buttons: buttonSamples.map(({ label }) => {
            const button = play.root.get(byLabel(label));
            if (button._tag !== 'Element') {
              throw new Error(`${label} is not an element.`);
            }
            const text = button.children.find((child) => child.tag === 'text');
            const press = button.eventOptions['pressIn'];
            return {
              view: plain(button.props),
              pressed: plain(press && 'pressedStyle' in press ? press.pressedStyle : undefined),
              text: plain(text?.props),
            };
          }),
          list: props(byProp('testID', 'list')),
          item: props(byProp('testID', 'item')),
          rows: rowSamples.map(({ id }) => props(byProp('testID', id))),
          header: props(byProp('testID', 'header')),
          note: props(byProp('testID', 'note')),
          fields: ['enabled', 'disabled'].map((label) => props(byLabel(label))),
        });
        yield* TestHost.settle;
        expect(drawn()).toStrictEqual(expected(NativeTokens.nativeTokens.light));
        device.setColorScheme('dark');
        yield* TestHost.settle;
        expect(drawn()).toStrictEqual(expected(NativeTokens.nativeTokens.dark));
      }),
    ).pipe(Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios')))),
  );
});
