import { expect, test } from 'bun:test';

import * as GalleryInputOtp from '@repo/application/ui/gallery-input-otp';
import * as InputOtp from '@repo/design-system/ui/web/input-otp';
import { OtpInput } from '@repo/design-system/ui/web/internal/input-otp-input';
import { Effect, Schema } from 'effect';
import type { Scope } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { Locator, TestHost } from 'effect/ui/testing';

import { galleryInputOtp } from '@/src/gallery-input-otp';

/*
 * `TestHost` never runs a mount's body, and the field's listeners (typing,
 * selection, paste) live in one. So these tests send the messages that mount
 * would: `mounted` matches the live mount by its name.
 */
const Message = UiSchema.TaggedEnum({
  Changed: { value: Schema.String },
  Completed: { value: Schema.String },
});
const Root = Html.component({
  name: 'InputOtpTest',
  model: Schema.Struct({ value: Schema.String, done: Schema.String }),
  message: Message,
}).make({
  init: () => ({ value: '', done: 'none' }),
  update: {
    Changed: ($, { value }) => $.evolve({ value }),
    Completed: ($, { value }) => $.evolve({ done: value }),
  },
  view: (h, model) =>
    h.div.children(
      InputOtp.inputOTP(h, {
        maxLength: 6,
        value: model.value,
        onChange: (value) => Message.Changed({ value }),
        onComplete: (value) => Message.Completed({ value }),
        attrs: { 'aria-label': 'Verification code' },
        view: (otp) => [
          InputOtp.inputOTPGroup(h).children(
            InputOtp.inputOTPSlot(h, otp, 0),
            InputOtp.inputOTPSlot(h, otp, 1),
            InputOtp.inputOTPSlot(h, otp, 2),
          ),
          InputOtp.inputOTPSeparator(h),
          InputOtp.inputOTPGroup(h).children(
            InputOtp.inputOTPSlot(h, otp, 3),
            InputOtp.inputOTPSlot(h, otp, 4),
            InputOtp.inputOTPSlot(h, otp, 5),
          ),
        ],
      }),
      h.p.children(`Value: ${model.value || 'empty'}, completed: ${model.done}`),
    ),
});
const Gallery = Html.component({
  name: 'InputOtpGalleryTest',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryInputOtp(h)['input-otp'](),
});

const run = (body: Effect.Effect<void, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(Effect.scoped(body).pipe(Effect.provide(TestHost.layer())));

type Node = ReturnType<typeof Locator.elements>[number];
/** The slot boxes of the first field under `root`: the children of its groups. */
const slotsOf = (root: Node) => {
  const container = Locator.get(root, Locator.attr('data-input-otp-container'));
  const parts = (container.children ?? []).slice(0, -1);
  return parts
    .filter((part) => part.attrs?.['role'] !== 'separator')
    .flatMap((part) => part.children ?? []);
};
const chars = (slots: ReadonlyArray<Node>) => slots.map((slot) => Locator.textOf(slot));
/** A slot draws the active style as extra classes; the idle slots share the fewest. */
const activeOf = (slots: ReadonlyArray<Node>) => {
  const count = (slot: Node) => (slot.attrs?.['class'] ?? '').split(' ').length;
  const idle = Math.min(...slots.map(count));
  return slots.flatMap((slot, index) => (count(slot) > idle ? [index] : []));
};
/** The fake caret is the only element a slot holds; its digit is a text node. */
const labelled = (name: string) => HtmlLocator.role('textbox', { name });
/** The input that a visible `<label>` with this text names. */
const labelledBy = (root: Node, text: string) => {
  const label = Locator.all(root, Locator.tag('label')).find(
    (node) => Locator.textOf(node) === text,
  );
  return Locator.attr('id', label?.attrs?.['for'] ?? '-');
};
const caretOf = (slot: Node | undefined) =>
  (slot?.children ?? []).some((child) => child.tag !== undefined);

test('web input-otp draws a slot per digit around a separator over one labelled input', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Root, {});
      const slots = slotsOf(play.root.container);
      expect(slots.length).toBe(6);
      expect(chars(slots)).toEqual(['', '', '', '', '', '']);
      yield* play.expect(HtmlLocator.role('separator')).toExist();
      const input = play.root.get(HtmlLocator.role('textbox', { name: 'Verification code' }));
      expect(input.attrs?.['maxlength']).toBe('6');
      expect(input.attrs?.['inputmode']).toBe('numeric');
      expect(input.attrs?.['autocomplete']).toBe('one-time-code');
      expect(input.attrs?.['data-input-otp-placeholder-shown']).toBe('true');
    }),
  ));

test('web input-otp fills the slots as the mount reports the code and reports it complete', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Root, {});
      yield* play.mounted(OtpInput, { _tag: 'Changed', value: '123' });
      expect(chars(slotsOf(play.root.container))).toEqual(['1', '2', '3', '', '', '']);
      expect(play.root.text()).toContain('Value: 123, completed: none');
      const input = play.root.get(HtmlLocator.role('textbox', { name: 'Verification code' }));
      expect(input.attrs?.['data-input-otp-placeholder-shown']).toBeUndefined();
      yield* play.mounted(OtpInput, { _tag: 'Changed', value: '123456' });
      yield* play.mounted(OtpInput, { _tag: 'Completed', value: '123456' });
      expect(chars(slotsOf(play.root.container))).toEqual(['1', '2', '3', '4', '5', '6']);
      expect(play.root.text()).toContain('Value: 123456, completed: 123456');
      yield* play.mounted(OtpInput, { _tag: 'Changed', value: '12345' });
      expect(chars(slotsOf(play.root.container))).toEqual(['1', '2', '3', '4', '5', '']);
    }),
  ));

test('web input-otp marks the active slot with a fake caret only where there is no digit', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Root, {});
      yield* play.mounted(OtpInput, { _tag: 'Changed', value: '123' });
      expect(activeOf(slotsOf(play.root.container))).toEqual([]);
      yield* play.mounted(OtpInput, { _tag: 'Focused', start: 3, end: 3 });
      const typing = slotsOf(play.root.container);
      expect(activeOf(typing)).toEqual([3]);
      expect(caretOf(typing[3])).toBe(true);
      yield* play.mounted(OtpInput, { _tag: 'Selected', start: 1, end: 2 });
      const selected = slotsOf(play.root.container);
      expect(activeOf(selected)).toEqual([1]);
      expect(caretOf(selected[1])).toBe(false);
      yield* play.mounted(OtpInput, { _tag: 'Selected', start: 0, end: 3 });
      expect(activeOf(slotsOf(play.root.container))).toEqual([0, 1, 2]);
      yield* play.mounted(OtpInput, { _tag: 'Blurred' });
      expect(activeOf(slotsOf(play.root.container))).toEqual([]);
    }),
  ));

test('web input-otp gallery shows every variant and its fill and clear buttons', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Gallery, {});
      for (const name of [
        'Verification code',
        'PIN',
        'Pasted code',
        'Plain code',
        'Locked code',
        'Code under check',
        'Digits only',
      ]) {
        yield* play.expect(labelled(name)).toExist();
      }
      expect(play.root.get(labelled('Code under check')).attrs?.['aria-busy']).toBe('true');
      yield* play.expect(labelled('Locked code')).toBeDisabled();
      expect(play.root.get(labelled('PIN')).attrs?.['disabled']).toBeUndefined();
      expect(play.root.get(labelled('PIN')).attrs?.['pattern']).toBe('^[0-9]+$');
      expect(play.root.text()).toContain('Digits: empty, changes: 0, refused: 0');
      yield* play.click(HtmlLocator.role('button', { name: 'Fill digits' }));
      expect(play.root.text()).toContain('Digits: 424242, changes: 0, refused: 0');
      yield* play.click(HtmlLocator.role('button', { name: 'Clear digits' }));
      expect(play.root.text()).toContain('Digits: empty, changes: 0, refused: 0');
    }),
  ));

const Digits = Html.component(GalleryInputOtp.otpSampleSpec).make({
  ...GalleryInputOtp.otpSampleState,
  view: (h, model) =>
    h.div.children(
      InputOtp.inputOTP(h, {
        maxLength: 6,
        value: model.digits,
        onChange: (value) => GalleryInputOtp.otpSampleMessage.TriedDigits({ value }),
        attrs: { 'aria-label': 'Digits only' },
        view: (otp) =>
          InputOtp.inputOTPGroup(h).children(
            otp.slots.map((_, index) => InputOtp.inputOTPSlot(h, otp, index)),
          ),
      }),
      h.p.children(GalleryInputOtp.otpSampleLines(model).digits),
    ),
});

test('web input-otp controlled by a digits-only parent shows the parent value after a refused edit', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Digits, {});
      yield* play.mounted(OtpInput, { _tag: 'Changed', value: '12' });
      expect(chars(slotsOf(play.root.container))).toEqual(['1', '2', '', '', '', '']);
      expect(play.root.text()).toContain('Digits: 12, changes: 1, refused: 0');
      yield* play.mounted(OtpInput, { _tag: 'Changed', value: '12a' });
      // The parent kept `12`: the slots still show it and the field counts the refusal.
      expect(chars(slotsOf(play.root.container))).toEqual(['1', '2', '', '', '', '']);
      expect(play.root.text()).toContain('Digits: 12, changes: 2, refused: 1');
      yield* play.mounted(OtpInput, { _tag: 'Changed', value: '123' });
      expect(chars(slotsOf(play.root.container))).toEqual(['1', '2', '3', '', '', '']);
      expect(play.root.text()).toContain('Digits: 123, changes: 3, refused: 1');
    }),
  ));

const SignIn = Html.component(GalleryInputOtp.otpSampleSpec).make({
  ...GalleryInputOtp.otpSampleState,
  view: (h, model) =>
    InputOtp.inputOTP(h, {
      key: 'sign-in',
      maxLength: 6,
      label: GalleryInputOtp.otpSignInCopy.label,
      hint: GalleryInputOtp.otpSignInCopy.hint,
      groupEvery: 3,
      value: model.signIn,
      status: model.signInStatus,
      errorMessage: GalleryInputOtp.otpSignInCopy.errorMessage,
      successMessage: GalleryInputOtp.otpSignInCopy.successMessage,
      onChange: (value) => GalleryInputOtp.otpSampleMessage.SignInChanged({ value }),
      onComplete: (value) => GalleryInputOtp.otpSampleMessage.SignInCompleted({ value }),
    }),
});

test('web input-otp ties a visible label and a hint to its input and groups its own slots', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(SignIn, {});
      const label = play.root.get(Locator.tag('label'));
      expect(Locator.textOf(label)).toBe(GalleryInputOtp.otpSignInCopy.label);
      const input = play.root.get(Locator.tag('input'));
      expect(label.attrs?.['for']).toBe(input.attrs?.['id']);
      expect(input.attrs?.['aria-labelledby']).toBe(label.attrs?.['id']);
      const note = play.root.get(Locator.attr('id', input.attrs?.['aria-describedby'] ?? '-'));
      expect(Locator.textOf(note)).toBe(GalleryInputOtp.otpSignInCopy.hint);
      expect(note.attrs?.['role']).toBeUndefined();
      expect(input.attrs?.['aria-invalid']).toBeUndefined();
      expect(slotsOf(play.root.container).length).toBe(6);
      yield* play.expect(HtmlLocator.role('separator')).toExist();
    }),
  ));

test('web input-otp shows the error and success messages its status names', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(SignIn, {});
      yield* play.mounted(OtpInput, { _tag: 'Changed', value: '111111' });
      yield* play.mounted(OtpInput, { _tag: 'Completed', value: '111111' });
      const input = play.root.get(Locator.tag('input'));
      expect(input.attrs?.['aria-invalid']).toBe('true');
      const alert = play.root.get(Locator.attr('role', 'alert'));
      expect(Locator.textOf(alert)).toContain(GalleryInputOtp.otpSignInCopy.errorMessage);
      expect(alert.attrs?.['id']).toBe(input.attrs?.['aria-describedby']);
      expect(Locator.textOf(play.root.get(Locator.tag('label')))).toBe(
        GalleryInputOtp.otpSignInCopy.label,
      );
      yield* play.mounted(OtpInput, { _tag: 'Changed', value: GalleryInputOtp.otpSampleCode });
      expect(play.root.get(Locator.tag('input')).attrs?.['aria-invalid']).toBeUndefined();
      expect(play.root.text()).toContain(GalleryInputOtp.otpSignInCopy.hint);
      yield* play.mounted(OtpInput, { _tag: 'Completed', value: GalleryInputOtp.otpSampleCode });
      const status = play.root.get(Locator.attr('role', 'status'));
      expect(Locator.textOf(status)).toContain(GalleryInputOtp.otpSignInCopy.successMessage);
    }),
  ));

test('web input-otp in alphanumeric mode takes letters and asks for a text keyboard', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Gallery, {});
      const recovery = play.root.get(
        labelledBy(play.root.container, GalleryInputOtp.otpSignInCopy.recoveryLabel),
      );
      expect(recovery.attrs?.['pattern']).toBe('^[0-9a-zA-Z]+$');
      expect(recovery.attrs?.['inputmode']).toBe('text');
      expect(recovery.attrs?.['maxlength']).toBe('8');
      const signIn = play.root.get(
        labelledBy(play.root.container, GalleryInputOtp.otpSignInCopy.label),
      );
      expect(signIn.attrs?.['inputmode']).toBe('numeric');
      expect(signIn.attrs?.['pattern']).toBeUndefined();
    }),
  ));

const Checking = Html.component({
  name: 'InputOtpCheckingTest',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) =>
    InputOtp.inputOTP(h, {
      maxLength: 6,
      label: 'Code',
      value: '123456',
      status: 'error',
      pending: true,
    }),
});

test('web input-otp says it is busy and takes no edit while its code is checked', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Checking, {});
      const input = play.root.get(Locator.tag('input'));
      expect(input.attrs?.['aria-busy']).toBe('true');
      // The code under check drops the red of the one before it.
      expect(input.attrs?.['aria-invalid']).toBeUndefined();
      expect(play.root.all(HtmlLocator.role('alert'))).toHaveLength(0);
      expect(input.attrs?.['readonly']).toBe('');
      expect(play.root.text()).toContain('Checking the code…');
    }),
  ));
