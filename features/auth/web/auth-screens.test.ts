import { expect, test } from 'bun:test';

import { AuthScreen } from '@features/auth/web/auth-screens';
import * as Identity from '@repo/identity/ui/auth';
import { Effect, Layer } from 'effect';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { TestHost } from 'effect/ui/testing';

test('submitting a signup focuses the first invalid field and keeps its error beside it', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(AuthScreen, { mode: 'sign-up' });
      const create = HtmlLocator.role('button', { name: 'Create account' });
      const name = HtmlLocator.label('Name');
      const email = HtmlLocator.label('Email');
      const password = HtmlLocator.label('Password');

      yield* play.click(create);
      yield* play.expect(name).toBeFocused();
      expect(play.root.get(name).attrs?.['aria-invalid']).toBe('true');
      yield* play.fire(name, 'input', { value: 'Ada' });
      yield* play.press('Enter', { ctrl: true });
      yield* play.expect(email).toBeFocused();
      expect(play.root.get(name).attrs?.['aria-invalid']).toBeUndefined();
      yield* play.fire(email, 'input', { value: 'ada@example.test' });
      yield* play.fire(password, 'input', { value: 'short' });
      yield* play.click(create);
      yield* play.expect(password).toBeFocused();
      const note = play.root.get(HtmlLocator.role('alert'));
      expect(play.root.get(password).attrs?.['aria-describedby']).toBe(note.attrs?.['id']);
      expect(play.root.text()).toContain('Use at least 8 characters for your password.');
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), Identity.AuthClientNoop)),
    ),
  );
});
