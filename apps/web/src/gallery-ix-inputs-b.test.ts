import { expect, test } from 'bun:test';

import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { Locator, TestHost } from 'effect/ui/testing';

import { galleryIxInputsB } from '@/src/gallery-ix-inputs-b';

type DemoKey = 'ix-tag-input' | 'ix-otp-input' | 'ix-password-strength';

const route = (name: DemoKey) =>
  Html.component({
    name: `GalleryIxInputsBTest-${name}`,
    model: Schema.Null,
    message: UiSchema.TaggedEnum({}),
  }).make({
    init: () => null,
    update: {},
    view: (h) => galleryIxInputsB(h)[name](),
  });

const run = <A>(body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(Effect.scoped(body).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))));

const otpCell = (index: number) =>
  Locator.make(`otp cell ${index}`, (root) =>
    Locator.elements(root).filter(
      (node) =>
        node.tag === 'input' &&
        node.attrs?.['aria-label'] === `Verification code, character ${index + 1} of 6`,
    ),
  );

test('web ix-tag-input adds, pastes, rejects invalid/duplicate/limit, and deletes via button and Backspace', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(route('ix-tag-input'), {});
      const topicsInput = Locator.make('topics input', (root) =>
        Locator.elements(root).filter(
          (node) => node.tag === 'input' && node.attrs?.['placeholder'] === 'Add a tag',
        ),
      );
      const limitedInput = Locator.make('limited input', (root) =>
        Locator.elements(root).filter(
          (node) => node.tag === 'input' && node.attrs?.['placeholder'] === 'Up to four',
        ),
      );

      expect(play.root.text()).toContain('Topics: Design, Motion, Layout, Typography');

      // Add a new tag with Enter.
      yield* play.fire(topicsInput, 'input', { value: 'Color' });
      yield* play.fire(topicsInput, 'keydown', {
        key: 'Enter',
        composing: false,
        repeat: false,
        selectionStart: 5,
        selectionEnd: 5,
      });
      expect(play.root.text()).toContain('Topics: Design, Motion, Layout, Typography, Color');

      // Duplicate tag shows rejection feedback.
      yield* play.fire(topicsInput, 'input', { value: 'design' });
      yield* play.fire(topicsInput, 'keydown', {
        key: 'Enter',
        composing: false,
        repeat: false,
        selectionStart: 6,
        selectionEnd: 6,
      });
      expect(play.root.text()).toContain('Design is already in the list');

      // Remove a chip via its accessible Remove button.
      yield* play.click(HtmlLocator.role('button', { name: 'Remove Motion' }));
      expect(play.root.text()).toContain('Topics: Design, Layout, Typography, Color');

      // Backspace on empty input arms the last chip, then a second Backspace removes it.
      yield* play.fire(topicsInput, 'input', { value: '' });
      yield* play.fire(topicsInput, 'keydown', {
        key: 'Backspace',
        composing: false,
        repeat: false,
        selectionStart: 0,
        selectionEnd: 0,
      });
      expect(play.root.text()).toContain('Color selected, press Backspace again to remove it.');
      yield* play.fire(topicsInput, 'keydown', {
        key: 'Backspace',
        composing: false,
        repeat: false,
        selectionStart: 0,
        selectionEnd: 0,
      });
      expect(play.root.text()).toContain('Topics: Design, Layout, Typography');

      // Paste splits tags and enforces custom validation + max limit on the Limited field.
      yield* play.fire(limitedInput, 'paste', { text: '9bad, three, four, five' });
      expect(play.root.text()).toContain('4 / 4');
      expect(play.root.text()).toContain('That is the limit of 4 tags');
    }),
  ));

test('web ix-otp-input supports digit entry, paste, completion states, and clear', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(route('ix-otp-input'), {});

      expect(play.root.text()).toContain('Enter the 6-digit code');
      expect(play.root.text()).toContain('Letters and digits');

      // Paste an invalid 6-digit code -> error status.
      yield* play.fire(otpCell(0), 'paste', { text: '654321' });
      expect(play.root.text()).toContain('That code did not match');
      expect(play.root.get(otpCell(0)).attrs?.['aria-invalid']).toBe('true');

      // Clear resets cells and returns to idle hint.
      yield* play.click(HtmlLocator.role('button', { name: 'Clear' }));
      expect(play.root.text()).toContain('Enter the 6-digit code');
      expect(play.root.get(otpCell(0)).props?.['value']).toBe('');

      // Enter the valid 6-digit code digit by digit -> success status.
      for (const [i, digit] of ['1', '2', '3', '4', '5', '6'].entries()) {
        yield* play.fire(otpCell(i), 'input', { value: digit });
      }
      expect(play.root.text()).toContain('Code accepted');
    }),
  ));

test('web ix-password-strength updates meter, checklist, guessable warning, and visibility toggle', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(route('ix-password-strength'), {});
      const input = Locator.make('password input', (root) =>
        Locator.elements(root).filter((node) => node.attrs?.['id'] === 'ix-pw-input'),
      );
      const meter = HtmlLocator.role('meter', { name: 'Password strength' });

      expect(play.root.get(input).attrs?.['type']).toBe('password');
      expect(play.root.get(meter).attrs?.['aria-valuenow']).toBe('0');
      expect(play.root.get(meter).attrs?.['aria-valuetext']).toBe('Empty');

      // Toggle show/hide password.
      yield* play.click(HtmlLocator.role('button', { name: 'Show password' }));
      expect(play.root.get(input).attrs?.['type']).toBe('text');
      expect(
        play.root.get(HtmlLocator.role('button', { name: 'Hide password' })).attrs?.[
          'aria-pressed'
        ],
      ).toBe('true');

      // Commonly guessed password caps strength at Weak.
      yield* play.fire(input, 'input', { value: 'password1234' });
      expect(play.root.get(meter).attrs?.['aria-valuenow']).toBe('1');
      expect(play.root.get(meter).attrs?.['aria-valuetext']).toBe('Weak');
      expect(play.root.text()).toContain('Commonly guessed');

      // Strong password meets all 4 rules.
      yield* play.fire(input, 'input', { value: 'Tr0ub4dor&Horse!' });
      expect(play.root.get(meter).attrs?.['aria-valuenow']).toBe('4');
      expect(play.root.get(meter).attrs?.['aria-valuetext']).toBe('Strong');
      expect(play.root.text()).toContain('All requirements met.');
    }),
  ));
