import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import * as GalleryInputOtp from '@repo/application/ui/gallery-input-otp';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import * as InputOtp from '@repo/design-system/ui/native/input-otp';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryInputOtp } from '@/src/gallery-input-otp';

const Samples = Native.component({
  name: 'InputOtpSamples',
  model: Schema.Null,
  message: Schema.Never,
  reads: Theme.nativeThemeReads,
}).make({ init: () => null, update: {}, view: (h) => galleryInputOtp(h)['input-otp']() });
const Root = Native.component({
  name: 'InputOtpRoot',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => Theme.NativeThemeProvider(h, { view: () => Samples(h, {}) }),
});

type Node = ReturnType<typeof Locator.elements>[number];
type Screen = { readonly root: { readonly container: Node } };

/** The demo's fields in order, with how many slots each draws. */
const fields = [
  ['Verification code', 6],
  ['Six-digit code', 6],
  ['Recovery code', 8],
  ['PIN', 4],
  ['Pasted code', 6],
  ['Plain code', 4],
  ['Locked code', 4],
  ['Code under check', 6],
  ['Digits only', 6],
] as const;
type Field = (typeof fields)[number][0];
/** The fields that start with a value: the locked code, and the code under check. */
const filled: Partial<globalThis.Record<Field, string>> = {
  'Locked code': '12',
  'Code under check': GalleryInputOtp.otpSampleCode,
};

const field = (label: Field) =>
  Locator.make(label, (node) =>
    Locator.elements(node).filter(
      (el) => el.tag === 'input' && el.props?.['accessibilityLabel'] === label,
    ),
  );
const button = (label: string) =>
  Locator.make(label, (node) =>
    Locator.elements(node).filter((el) => el.props?.['accessibilityLabel'] === label),
  );
/** The slot boxes of a field: they hide from the screen reader, the input speaks for them. */
const slotsOf = (play: Screen, label: Field) => {
  const all = Locator.elements(play.root.container).filter(
    (el) => el.props?.['importantForAccessibility'] === 'no-hide-descendants',
  );
  const before = fields
    .slice(
      0,
      fields.findIndex(([name]) => name === label),
    )
    .reduce((sum, [, count]) => sum + count, 0);
  const count = fields.find(([name]) => name === label)?.[1] ?? 0;
  return all.slice(before, before + count);
};
const chars = (slots: ReadonlyArray<Node>) => slots.map((slot) => Locator.textOf(slot));
/** The active slot draws the foreground border, the others the line colour. */
const activeOf = (slots: ReadonlyArray<Node>) => {
  const colors = slots.map((slot) => slot.props?.['borderColor']);
  const { line } = NativeTokens.nativeTokens.light;
  const idle = colors.at(0) === colors.at(-1) ? colors.at(0) : colors.find((c) => c === line);
  return slots.flatMap((_, index) => (colors[index] === idle ? [] : [index]));
};
/** The fake caret is the only child view of a slot; its digit is a text. */
const caretOf = (slot: Node | undefined) =>
  (slot?.children ?? []).some((child) => child.tag === 'view');
const valueOf = (play: Screen, label: Field) =>
  Locator.get(play.root.container, field(label)).props?.['value'];
const texts = (play: Screen, text: string) =>
  Locator.all(play.root.container, Locator.text(text)).map((node) => Locator.textOf(node));

const provide = Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios')));

test('native input-otp draws every variant as slots over one labelled number-pad input', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      yield* TestHost.settle;
      for (const [label, count] of fields) {
        expect(slotsOf(play, label).length).toBe(count);
        expect(chars(slotsOf(play, label)).join('')).toBe(filled[label] ?? '');
      }
      const code = Locator.get(play.root.container, field('Verification code')).props;
      expect(code?.['keyboardType']).toBe('number-pad');
      expect(code?.['maxLength']).toBe(6);
      expect(code?.['editable']).toBe(true);
      expect(Locator.get(play.root.container, field('Locked code')).props?.['editable']).toBe(
        false,
      );
      expect(texts(play, 'Value: empty, completed: none')).toHaveLength(1);
      expect(
        Locator.elements(play.root.container).filter((el) => el.props?.['role'] === 'separator'),
      ).toHaveLength(3);
    }).pipe(Effect.scoped, provide),
  );
});

test('native input-otp fills the slots as the text arrives, follows it with the caret and completes', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      yield* play.fire(field('Verification code'), 'focus');
      yield* TestHost.settle;
      let slots = slotsOf(play, 'Verification code');
      expect(activeOf(slots)).toEqual([0]);
      expect(caretOf(slots[0])).toBe(true);
      yield* play.fire(field('Verification code'), 'input', { value: '123' });
      yield* TestHost.settle;
      slots = slotsOf(play, 'Verification code');
      expect(chars(slots)).toEqual(['1', '2', '3', '', '', '']);
      expect(activeOf(slots)).toEqual([3]);
      expect(caretOf(slots[3])).toBe(true);
      expect(valueOf(play, 'Verification code')).toBe('123');
      expect(texts(play, 'Value: 123, completed: none')).toHaveLength(1);
      yield* play.fire(field('Verification code'), 'input', { value: '123456' });
      yield* TestHost.settle;
      slots = slotsOf(play, 'Verification code');
      expect(chars(slots)).toEqual(['1', '2', '3', '4', '5', '6']);
      expect(activeOf(slots)).toEqual([5]);
      expect(caretOf(slots[5])).toBe(false);
      expect(texts(play, 'Value: 123456, completed: 123456')).toHaveLength(1);
      yield* play.fire(field('Verification code'), 'input', { value: '12345' });
      yield* TestHost.settle;
      expect(chars(slotsOf(play, 'Verification code'))).toEqual(['1', '2', '3', '4', '5', '']);
      yield* play.fire(field('Verification code'), 'blur');
      yield* TestHost.settle;
      expect(activeOf(slotsOf(play, 'Verification code'))).toEqual([]);
    }).pipe(Effect.scoped, provide),
  );
});

test('native input-otp refuses text the pattern rejects, cuts to the length and reads a paste', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      yield* play.fire(field('PIN'), 'input', { value: '12' });
      yield* TestHost.settle;
      expect(chars(slotsOf(play, 'PIN'))).toEqual(['1', '2', '', '']);
      yield* play.fire(field('PIN'), 'input', { value: '12a' });
      yield* TestHost.settle;
      expect(chars(slotsOf(play, 'PIN'))).toEqual(['1', '2', '', '']);
      expect(valueOf(play, 'PIN')).toBe('12');
      yield* play.fire(field('PIN'), 'input', { value: '123456' });
      yield* TestHost.settle;
      expect(chars(slotsOf(play, 'PIN'))).toEqual(['1', '2', '3', '4']);
      yield* play.fire(field('Pasted code'), 'input', { value: '12-34-56' });
      yield* TestHost.settle;
      expect(chars(slotsOf(play, 'Pasted code'))).toEqual(['1', '2', '3', '4', '5', '6']);
    }).pipe(Effect.scoped, provide),
  );
});

test('native input-otp shows the value of a digits-only parent after a refused edit', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      yield* play.fire(field('Digits only'), 'input', { value: '12' });
      yield* TestHost.settle;
      expect(texts(play, 'Digits: 12, changes: 1, refused: 0')).toHaveLength(1);
      yield* play.fire(field('Digits only'), 'input', { value: '12a' });
      yield* TestHost.settle;
      expect(texts(play, 'Digits: 12, changes: 2, refused: 1')).toHaveLength(1);
      expect(chars(slotsOf(play, 'Digits only'))).toEqual(['1', '2', '', '', '', '']);
      expect(valueOf(play, 'Digits only')).toBe('12');
      yield* play.fire(button('Fill digits'), 'press');
      yield* TestHost.settle;
      expect(chars(slotsOf(play, 'Digits only'))).toEqual(['4', '2', '4', '2', '4', '2']);
      expect(valueOf(play, 'Digits only')).toBe('424242');
      yield* play.fire(button('Clear digits'), 'press');
      yield* TestHost.settle;
      expect(valueOf(play, 'Digits only')).toBe('');
    }).pipe(Effect.scoped, provide),
  );
});

test('native input-otp names its input by the label, reads the hint and shows the status message', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      yield* TestHost.settle;
      const input = () => Locator.get(play.root.container, field('Six-digit code')).props;
      expect(input()?.['accessibilityHint']).toBe(GalleryInputOtp.otpSignInCopy.hint);
      expect(texts(play, GalleryInputOtp.otpSignInCopy.label)).toHaveLength(1);
      expect(texts(play, GalleryInputOtp.otpSignInCopy.hint)).toHaveLength(1);
      yield* play.fire(field('Six-digit code'), 'input', { value: '111111' });
      yield* TestHost.settle;
      expect(texts(play, GalleryInputOtp.otpSignInCopy.errorMessage)).toHaveLength(1);
      expect(input()?.['accessibilityHint']).toBe(GalleryInputOtp.otpSignInCopy.errorMessage);
      const red = slotsOf(play, 'Six-digit code').map((slot) => slot.props?.['borderColor']);
      expect(new Set(red).size).toBe(1);
      expect(red[0]).not.toBe(slotsOf(play, 'PIN')[0]?.props?.['borderColor']);
      yield* play.fire(field('Six-digit code'), 'input', { value: '' });
      yield* TestHost.settle;
      expect(texts(play, GalleryInputOtp.otpSignInCopy.hint)).toHaveLength(1);
      yield* play.fire(field('Six-digit code'), 'input', { value: GalleryInputOtp.otpSampleCode });
      yield* TestHost.settle;
      expect(texts(play, GalleryInputOtp.otpSignInCopy.successMessage)).toHaveLength(1);
      const recovery = Locator.get(play.root.container, field('Recovery code')).props;
      expect(recovery?.['keyboardType']).toBe('default');
      yield* play.fire(field('Recovery code'), 'input', { value: 'ab12' });
      yield* TestHost.settle;
      expect(chars(slotsOf(play, 'Recovery code'))).toEqual(['a', 'b', '1', '2', '', '', '', '']);
      yield* play.fire(field('Recovery code'), 'input', { value: 'ab12-' });
      yield* TestHost.settle;
      expect(chars(slotsOf(play, 'Recovery code')).join('')).toBe('ab12');
    }).pipe(Effect.scoped, provide),
  );
});

const Checking = Native.component({
  name: 'InputOtpChecking',
  model: Schema.Null,
  message: Schema.Never,
  reads: Theme.nativeThemeReads,
}).make({
  init: () => null,
  update: {},
  view: (h) =>
    h.view.children(
      InputOtp.inputOTP(h, {
        key: 'checked',
        maxLength: 6,
        label: 'Checked code',
        value: '123456',
        status: 'error',
        pending: true,
      }),
      InputOtp.inputOTP(h, {
        key: 'pin',
        maxLength: 4,
        label: 'Card PIN',
        attrs: { autocomplete: 'off' },
      }),
    ),
});
const CheckingRoot = Native.component({
  name: 'InputOtpCheckingRoot',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => Theme.NativeThemeProvider(h, { view: () => Checking(h, {}) }),
});
const input = (label: string) =>
  Locator.make(label, (node) =>
    Locator.elements(node).filter(
      (el) => el.tag === 'input' && el.props?.['accessibilityLabel'] === label,
    ),
  );

test('native input-otp says it is busy and takes no edit while its code is checked', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(CheckingRoot, {});
      yield* TestHost.settle;
      const checked = Locator.get(play.root.container, input('Checked code')).props;
      expect(checked?.['editable']).toBe(false);
      expect(checked?.['accessibilityState']).toEqual({ disabled: false, busy: true });
      expect(checked?.['accessibilityHint']).toBe('Checking the code…');
      expect(checked?.['textContentType']).toBe('oneTimeCode');
      // The code under check drops the red of the one before it: its slots match the idle PIN's.
      const boxes = Locator.elements(play.root.container).filter(
        (el) => el.props?.['importantForAccessibility'] === 'no-hide-descendants',
      );
      expect(boxes).toHaveLength(10);
      expect(boxes[1]?.props?.['borderColor']).toBe(boxes[7]?.props?.['borderColor']);
      const pin = Locator.get(play.root.container, input('Card PIN')).props;
      expect(pin?.['textContentType']).toBe('none');
      expect(pin?.['accessibilityState']).toEqual({ disabled: false, busy: false });
    }).pipe(Effect.scoped, provide),
  );
});
