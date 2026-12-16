import { expect, test } from 'bun:test';

import { blockMagicLink } from '@repo/design-system/ui/web/block-magic-link';
import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { TestClock } from 'effect/testing';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { Locator, TestHost } from 'effect/ui/testing';

import { galleryBlockMagicLink } from '@/src/gallery-block-magic-link';

const Demo = Html.component({
  name: 'BlockMagicLinkTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockMagicLink(h)['block-magic-link'](),
});

const run = <A>(body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(
    Effect.scoped(body).pipe(Effect.provide(Layer.mergeAll(TestHost.layer(), TestClock.layer()))),
  );

const button = (name: string) => HtmlLocator.role('button', { name });
const emailInput = HtmlLocator.role('textbox', { name: 'Work email' });

const wait = (ms: number) =>
  Effect.gen(function* () {
    yield* TestClock.adjust(`${ms} millis`);
    yield* TestHost.settle;
  });

async function withClipboard<A>(
  writeText: (value: string) => Promise<void>,
  body: () => Promise<A>,
) {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  Object.defineProperty(globalThis, 'navigator', {
    configurable: true,
    value: { clipboard: { writeText } },
  });
  try {
    return await body();
  } finally {
    if (original) {
      Object.defineProperty(globalThis, 'navigator', original);
    } else {
      Reflect.deleteProperty(globalThis, 'navigator');
    }
  }
}

test('web magic link checks the address, sends the link, copies the subject and counts down', async () => {
  let copied = '';
  await withClipboard(
    (value) => {
      copied = value;
      return Promise.resolve();
    },
    () =>
      run(
        Effect.gen(function* () {
          const play = yield* HtmlPlay.make(Demo, {});
          yield* play.click(button('Email me a sign-in link'));
          expect(play.root.text()).toContain('Enter your work email.');

          yield* play.type(emailInput, 'alex@gmial.com');
          yield* play.click(button('Email me a sign-in link'));
          expect(play.root.text()).toContain('Did you mean');
          yield* play.click(button('alex@gmail.com'));
          yield* play.click(button('Email me a sign-in link'));
          expect(play.root.get(button('Email me a sign-in link')).attrs?.['aria-busy']).toBe(
            'true',
          );
          yield* wait(600);
          expect(play.root.text()).toContain('Check your inbox');
          expect(play.root.text()).toContain('alex@gmail.com');
          expect(play.root.text()).toContain('Resend in 30 s');
          yield* wait(1000);
          expect(play.root.text()).toContain('Resend in 29 s');

          yield* play.click(button('Copy the subject'));
          yield* TestHost.settle;
          expect(copied).toBe('Your Fernhill sign-in link');
          expect(play.root.text()).toContain('Copied');
          yield* wait(1800);
          expect(play.root.text()).toContain('Copy the subject');

          yield* play.click(button('Use a different email'));
          expect(play.root.text()).toContain('Sign in without a password');
        }),
      ),
  );
});

test('web magic link shows the server refusal, hides it on edit, and signs in with a work account', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      yield* play.type(emailInput, 'ada@example.com');
      yield* play.click(button('Email me a sign-in link'));
      yield* wait(600);
      // The server's refusal is an alert with its icon and its next step.
      const refusal = play.root
        .all(HtmlLocator.role('alert'))
        .find((node) => Locator.textOf(node).includes('We have no account for that address.'));
      expect(
        refusal !== undefined && Locator.elements(refusal).some((node) => node.tag === 'svg'),
      ).toBe(true);

      // Editing away from the refused address hides the stale server refusal.
      yield* play.type(emailInput, 'ada@acme.test');
      expect(play.root.text()).not.toContain('We have no account for that address.');

      yield* play.click(button('Continue with work account'));
      yield* wait(600);
      expect(play.root.text()).toContain('You are signed in');
    }),
  ));

test('web magic link shows a refused resend in the inbox step and reports copy failure cleanly', async () => {
  let copyEvents = 0;
  const CopyFail = Html.component({
    name: 'BlockMagicLinkCopyFailTest',
    model: Schema.Null,
    message: UiSchema.TaggedEnum({ Copied: {} }),
  }).make({
    init: () => null,
    update: {
      Copied: ($) => {
        copyEvents += 1;
        return $.model;
      },
    },
    view: (h, _model) =>
      blockMagicLink(h, {
        sentTo: 'limit@acme.test',
        subject: 'Your Fernhill sign-in link',
        onCopySubject: () => ({ _tag: 'Copied' }) as const,
      }),
  });

  await withClipboard(
    () => Promise.reject(new Error('Clipboard denied')),
    () =>
      run(
        Effect.gen(function* () {
          const failPlay = yield* HtmlPlay.make(CopyFail, {});
          yield* failPlay.click(button('Copy the subject'));
          yield* TestHost.settle;
          expect(failPlay.root.text()).toContain('Copy failed. Try again.');
          expect(copyEvents).toBe(0);

          const play = yield* HtmlPlay.make(Demo, {});
          yield* play.type(emailInput, 'limit@acme.test');
          yield* play.click(button('Email me a sign-in link'));
          yield* wait(600);
          expect(play.root.text()).toContain('Resend in 30 s');
          for (let second = 0; second < 30; second += 1) {
            yield* wait(1000);
          }
          yield* play.click(button('Resend link'));
          expect(play.root.get(button('Resend link')).attrs?.['aria-busy']).toBe('true');
          yield* wait(600);
          const resendAlert = play.root
            .all(HtmlLocator.role('alert'))
            .find((node) => Locator.textOf(node).includes('Too many links sent to that address.'));
          expect(
            resendAlert !== undefined &&
              Locator.elements(resendAlert).some((node) => node.tag === 'svg'),
          ).toBe(true);
        }),
      ),
  );
});
