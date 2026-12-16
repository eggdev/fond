import { expect, test } from 'bun:test';

import * as GalleryTextArea from '@repo/application/ui/gallery-text-area';
import { Effect, Schema } from 'effect';
import type { Scope } from 'effect';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { Locator, TestHost } from 'effect/ui/testing';

import { galleryTextArea } from '@/src/gallery-text-area';

const Gallery = Html.component({
  name: 'TextAreaGalleryTest',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryTextArea(h)['text-area'](),
});

const run = (body: Effect.Effect<void, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(Effect.scoped(body).pipe(Effect.provide(TestHost.layer())));

const reply = HtmlLocator.role('textbox', { name: GalleryTextArea.textAreaSampleCopy.label });
const byId = (id: string | undefined) => Locator.attr('id', id ?? '-');

test('web text-area ties a visible label, a description and a count to the box', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Gallery, {});
      const box = play.root.get(byId('gallery-text-area-reply'));
      const label = play.root.get(Locator.attr('for', 'gallery-text-area-reply'));
      expect(Locator.textOf(label)).toBe(GalleryTextArea.textAreaSampleCopy.label);
      expect(box.attrs?.['placeholder']).toBe(GalleryTextArea.textAreaSampleCopy.placeholder);
      expect(box.attrs?.['aria-label']).toBeUndefined();
      expect(box.attrs?.['maxlength']).toBe('280');
      expect(box.attrs?.['aria-required']).toBe('true');
      const [note, count] = (box.attrs?.['aria-describedby'] ?? '').split(' ');
      expect(Locator.textOf(play.root.get(byId(note)))).toBe(
        GalleryTextArea.textAreaSampleCopy.description,
      );
      expect(Locator.textOf(play.root.get(byId(count)))).toBe('0/280');
      yield* play.type(reply, 'Hello');
      expect(Locator.textOf(play.root.get(byId(count)))).toBe('5/280');
    }),
  ));

test('web text-area shows an error with an alert, and sends on Cmd+Enter', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Gallery, {});
      yield* play.click(
        HtmlLocator.role('button', { name: GalleryTextArea.textAreaSampleCopy.send }),
      );
      const box = play.root.get(byId('gallery-text-area-reply'));
      expect(box.attrs?.['aria-invalid']).toBe('true');
      const alert = play.root.get(byId(box.attrs?.['aria-describedby']?.split(' ')[0]));
      expect(alert.attrs?.['role']).toBe('alert');
      expect(Locator.textOf(alert)).toBe(GalleryTextArea.textAreaSampleCopy.empty);
      yield* play.type(reply, 'On its way');
      expect(play.root.text()).not.toContain(GalleryTextArea.textAreaSampleCopy.empty);
      expect(play.root.get(byId('gallery-text-area-reply')).attrs?.['aria-keyshortcuts']).toBe(
        'Meta+Enter Control+Enter',
      );
      yield* play.keydown(reply, 'Enter', { meta: false, ctrl: false });
      yield* play.expectIgnored();
      expect(play.root.text()).toContain('0 replies sent');
      yield* play.keydown(reply, 'Enter', { meta: true });
      expect(play.root.text()).toContain('1 reply sent');
      expect(play.root.get(byId('gallery-text-area-reply')).attrs?.['value'] ?? '').toBe('');
    }),
  ));

test('web text-area disabled keeps its label and value and takes no edit', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Gallery, {});
      yield* play
        .expect(HtmlLocator.role('textbox', { name: GalleryTextArea.textAreaSampleCopy.noteLabel }))
        .toBeDisabled();
      const note = play.root.get(byId('gallery-text-area-note'));
      expect(note.attrs?.['maxlength']).toBeUndefined();
      expect(play.root.query(byId('gallery-text-area-note-count'))).toBeUndefined();
    }),
  ));

test('web text-area keeps a long error and the count on one row', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Gallery, {});
      const bio = play.root.get(byId('gallery-text-area-bio'));
      const [error, count] = (bio.attrs?.['aria-describedby'] ?? '').split(' ');
      expect(Locator.textOf(play.root.get(byId(error)))).toBe(
        GalleryTextArea.textAreaSampleCopy.bioError,
      );
      expect(play.root.get(byId(error)).parent).toBe(play.root.get(byId(count)).parent);
    }),
  ));

test('web text-area mono draws code in the mono face with no spell check', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Gallery, {});
      const env = play.root.get(byId('gallery-text-area-env'));
      const note = play.root.get(byId('gallery-text-area-note'));
      expect(env.attrs?.['spellcheck']).toBe('false');
      expect(env.attrs?.['autocapitalize']).toBe('off');
      expect(env.attrs?.['autocorrect']).toBe('off');
      expect(env.attrs?.['class']).not.toBe(note.attrs?.['class']);
      expect(note.attrs?.['spellcheck']).toBeUndefined();
    }),
  ));
