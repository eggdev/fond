import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import type { NativePalette } from '@repo/design-system/ui/native-tokens';
import { button as uiButton } from '@repo/design-system/ui/native/button';
import * as NativeList from '@repo/design-system/ui/native/list';
import { screen } from '@repo/design-system/ui/native/screen';
import { scrollArea } from '@repo/design-system/ui/native/scroll-area';
import { switchControl } from '@repo/design-system/ui/native/switch';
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
    minHeight: 56,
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
    keyboardAppearance: 'dark',
    placeholderTextColor: disabled ? t.disabledFg : t.fgMuted,
    minHeight: 36,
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
        minHeight: small ? 36 : 40,
        paddingHorizontal: small ? 12 : 16,
        gap: 8,
        borderRadius: 10,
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
        fontSize: small ? 13 : 15,
        lineHeight: small ? 18 : 22,
        fontWeight: '500',
        ...(variant === 'link' || (disabled && variant === 'ghost')
          ? { textDecorationLine: 'none' }
          : {}),
      },
    })),
    list: {
      borderWidth: 1,
      borderColor: t.line,
      borderRadius: 18,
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
      borderTopLeftRadius: first ? 18 : 0,
      borderTopRightRadius: first ? 18 : 0,
      borderBottomLeftRadius: last ? 18 : 0,
      borderBottomRightRadius: last ? 18 : 0,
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

const PolishMsg = UiSchema.TaggedEnum({
  Typed: { value: Schema.String },
  Submitted: { value: Schema.String },
  Toggled: { checked: Schema.Boolean },
});

const NativePolishSample = Native.component({
  name: 'NativePolishSample',
  model: Schema.Struct({ value: Schema.String, submitted: Schema.String, checked: Schema.Boolean }),
  message: PolishMsg,
  reads: Theme.nativeThemeReads,
}).make({
  init: () => ({ value: '', submitted: '', checked: false }),
  update: {
    Typed: ($, { value }) => $.evolve({ value }),
    Submitted: ($, { value }) => $.evolve({ submitted: value }),
    Toggled: ($, { checked }) => $.evolve({ checked }),
  },
  view: (h, model) =>
    scrollArea(h).children(
      textField(h, {
        label: 'Weight',
        value: model.value,
        keyboardType: 'decimal-pad',
        returnKeyType: 'done',
        autoCorrect: false,
        onUpdate: (value) => PolishMsg.Typed({ value }),
        onSubmit: (value) => PolishMsg.Submitted({ value }),
      }),
      switchControl(h, {
        label: 'Protein hit',
        checked: model.checked,
        onToggle: (checked) => PolishMsg.Toggled({ checked }),
      }),
      h.text.children(`Submitted:${model.submitted}`),
    ),
});

const NativePolishRoot = Native.component({
  name: 'NativePolishRoot',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => Theme.NativeThemeProvider(h, { view: () => NativePolishSample(h, {}) }),
});

test('native input wires keyboard props and submit, scrollArea configures keyboard handling, and switch uses high-contrast colors', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(NativePolishRoot, {});
      yield* TestHost.settle;

      const scrollEl = Locator.elements(play.root.container).find((n) => n.tag === 'scroll');
      expect(scrollEl?.props?.['keyboardShouldPersistTaps']).toBe('handled');
      expect(scrollEl?.props?.['keyboardDismissMode']).toBe('interactive');

      const inputEl = play.root.get(byLabel('Weight'));
      expect(inputEl.props?.['keyboardAppearance']).toBe('dark');
      expect(inputEl.props?.['keyboardType']).toBe('decimal-pad');
      expect(inputEl.props?.['returnKeyType']).toBe('done');
      expect(inputEl.props?.['autoCorrect']).toBe(false);

      yield* play.fire(byLabel('Weight'), 'submit', { value: '183.4' });
      yield* TestHost.settle;
      yield* play.expect(Locator.text('Submitted:183.4')).toExist();

      const switchEl = play.root.get(byLabel('Protein hit'));
      expect(switchEl.props?.['thumbColor']).toBe(NativeTokens.nativeTokens.light.onAccent);
      expect(switchEl.props?.['trackColor']).toEqual({
        false: NativeTokens.nativeTokens.light.line,
        true: NativeTokens.nativeTokens.light.accent,
      });
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ),
  );
});
