import { expect, test } from 'bun:test';

import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { Locator, TestHost } from 'effect/ui/testing';

import { galleryIxInputsA } from '@/src/gallery-ix-inputs-a';

const route = (name: 'ix-floating-label' | 'ix-inline-validation' | 'ix-expanding-search') =>
  Html.component({
    name: `GalleryIxInputsATest-${name}`,
    model: Schema.Null,
    message: UiSchema.TaggedEnum({}),
  }).make({
    init: () => null,
    update: {},
    view: (h) => galleryIxInputsA(h)[name](),
  });

const run = <A>(body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(Effect.scoped(body).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))));

const byTag = (tag: string) =>
  Locator.make(tag, (root) => Locator.elements(root).filter((node) => node.tag === tag));

const labelForText = (text: string) =>
  Locator.make(`label:${text}`, (root) =>
    Locator.elements(root).filter(
      (node) => node.tag === 'label' && Locator.textOf(node).includes(text),
    ),
  );

const inputById = (id: string) =>
  Locator.make(`input#${id}`, (root) =>
    Locator.elements(root).filter((node) => node.tag === 'input' && node.attrs?.['id'] === id),
  );

test('web ix-floating-label associates labels, raises on focus or value, and tracks length', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(route('ix-floating-label'), {});
      const emailLabel = play.root.get(labelForText('Email'));
      const emailId = emailLabel.attrs?.['for'];
      expect(emailId).toBeDefined();
      expect(emailLabel.attrs?.['data-raised']).toBe('false');

      const emailInput = inputById(emailId ?? '');
      yield* play.fire(emailInput, 'focus');
      expect(play.root.get(labelForText('Email')).attrs?.['data-raised']).toBe('true');

      yield* play.fire(emailInput, 'input', { value: 'ada@example.com' });
      yield* play.fire(emailInput, 'blur');
      expect(play.root.get(labelForText('Email')).attrs?.['data-raised']).toBe('true');

      const nameLabel = play.root.get(labelForText('Display name'));
      expect(nameLabel.attrs?.['data-raised']).toBe('true');
      expect(play.root.text()).toContain('3 / 20');
      const nameInput = inputById(nameLabel.attrs?.['for'] ?? '');
      yield* play.fire(nameInput, 'input', { value: 'Grace' });
      expect(play.root.text()).toContain('5 / 20');

      const codeLabel = play.root.get(labelForText('Invite code'));
      expect(play.root.get(inputById(codeLabel.attrs?.['for'] ?? '')).attrs?.['aria-invalid']).toBe(
        'true',
      );

      const lockedLabel = play.root.get(labelForText('Workspace'));
      expect(play.root.get(inputById(lockedLabel.attrs?.['for'] ?? '')).attrs?.['disabled']).toBe(
        '',
      );
    }),
  ));

test('web ix-inline-validation validates on blur and clears error when input becomes valid', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(route('ix-inline-validation'), {});
      const emailLabel = play.root.get(labelForText('Email'));
      const emailInput = inputById(emailLabel.attrs?.['for'] ?? '');
      expect(play.root.get(emailInput).attrs?.['aria-invalid']).toBe('false');

      yield* play.fire(emailInput, 'blur');
      expect(play.root.get(emailInput).attrs?.['aria-invalid']).toBe('true');
      expect(play.root.text()).toContain('Enter your email address.');

      yield* play.fire(emailInput, 'input', { value: 'ada@example.com' });
      yield* TestHost.settle;
      expect(play.root.get(emailInput).attrs?.['aria-invalid']).toBe('false');

      const usernameLabel = play.root.get(labelForText('Username'));
      const usernameInput = inputById(usernameLabel.attrs?.['for'] ?? '');
      yield* play.fire(usernameInput, 'input', { value: 'ad' });
      yield* play.fire(usernameInput, 'blur');
      expect(play.root.get(usernameInput).attrs?.['aria-invalid']).toBe('true');
      expect(play.root.text()).toContain('Usernames need at least three characters');

      yield* play.fire(usernameInput, 'input', { value: 'ada' });
      yield* TestHost.settle;
      expect(play.root.get(usernameInput).attrs?.['aria-invalid']).toBe('false');
    }),
  ));

test('web ix-expanding-search expands on press, clears on button or Escape, and collapses on empty Escape', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(route('ix-expanding-search'), {});
      const searches = play.root.all(HtmlLocator.role('search'));
      expect(searches).toHaveLength(2);

      const projectTrigger = HtmlLocator.role('button', { name: 'Search projects' });
      expect(play.root.get(projectTrigger).attrs?.['aria-expanded']).toBe('false');
      yield* play.click(projectTrigger);
      expect(play.root.get(projectTrigger).attrs?.['aria-expanded']).toBe('true');

      const projectInput = Locator.make('search projects input', (root) =>
        Locator.elements(root).filter(
          (node) => node.tag === 'input' && node.attrs?.['aria-label'] === 'Search projects',
        ),
      );
      yield* play.fire(projectInput, 'input', { value: 'tokens' });
      expect(play.root.all(byTag('input'))[0]?.props?.['value']).toBe('tokens');

      yield* play.fire(projectInput, 'keydown', { key: 'Escape' });
      expect(play.root.all(byTag('input'))[0]?.props?.['value']).toBe('');
      expect(play.root.get(projectTrigger).attrs?.['aria-expanded']).toBe('true');

      yield* play.fire(projectInput, 'keydown', { key: 'Escape' });
      expect(play.root.get(projectTrigger).attrs?.['aria-expanded']).toBe('false');

      const clearPeople = HtmlLocator.role('button', { name: 'Clear search' });
      expect(play.root.text()).toContain('7');
      yield* play.click(clearPeople);
      expect(play.root.all(byTag('input'))[1]?.props?.['value']).toBe('');
    }),
  ));
