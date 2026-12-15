import { expect, test } from 'bun:test';

import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { Locator, TestHost } from 'effect/ui/testing';

import { galleryVariantsB } from '@/src/gallery-variants-b';

type Route = 'card-horizontal' | 'card-media' | 'card-stats' | 'checkbox-cards' | 'radio-cards';

const demo = (route: Route) =>
  Html.component({
    name: `GalleryVariantsB${route}`,
    model: Schema.Null,
    message: Schema.Never,
  }).make({
    init: () => null,
    update: {},
    view: (h) => galleryVariantsB(h)[route](),
  });

const run = (body: Effect.Effect<void, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(
    Effect.scoped(body).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))) as Effect.Effect<
      void,
      unknown,
      never
    >,
  );

const checkbox = (name: string) => HtmlLocator.role('checkbox', { name });
const radio = (name: string) => HtmlLocator.role('radio', { name });

test('web horizontal card lays an icon tile beside each title and description', async () => {
  await run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(demo('card-horizontal'), {});
      for (const text of [
        'Database',
        'Postgres, unlimited storage',
        'Storage',
        'S3-compatible object store',
      ]) {
        expect(Locator.textOf(play.root.get(Locator.text(text)))).toBe(text);
      }
    }),
  );
});

test('web media card shows the strip, its chip, and the title and read time under it', async () => {
  await run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(demo('card-media'), {});
      for (const text of [
        'Getting Started',
        'Tutorial',
        '5 min read',
        'Production Tips',
        'Case Study',
        '8 min read',
      ]) {
        expect(Locator.textOf(play.root.get(Locator.text(text)))).toBe(text);
      }
    }),
  );
});

test('web stats cards show a label, a figure and a change for each of the four stats', async () => {
  await run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(demo('card-stats'), {});
      for (const text of [
        'Revenue',
        '$24.5k',
        '+12%',
        'Users',
        '8,291',
        '+4%',
        'Orders',
        '1,429',
        '+8%',
        'Bounce',
        '42%',
        '-3%',
      ]) {
        expect(Locator.textOf(play.root.get(Locator.text(text)))).toBe(text);
      }
    }),
  );
});

test('web checkbox card toggles from its description and shows the checked state', async () => {
  await run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(demo('checkbox-cards'), {});
      const state = (name: string) => play.root.get(checkbox(name)).attrs?.['aria-checked'];
      expect(state('Push Notifications')).toBe('true');
      expect(state('Email Digest')).toBe('false');
      yield* play.click(Locator.text('Weekly summary'));
      expect(state('Email Digest')).toBe('true');
      yield* play.click(checkbox('Push Notifications'));
      expect(state('Push Notifications')).toBe('false');
    }),
  );
});

test('web radio cards select one card at a time', async () => {
  await run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(demo('radio-cards'), {});
      const state = (name: string) => play.root.get(radio(name)).attrs?.['aria-checked'];
      expect(state('Credit Card')).toBe('true');
      expect(state('PayPal')).toBe('false');
      yield* play.click(Locator.text('Secure payment'));
      expect(state('PayPal')).toBe('true');
      expect(state('Credit Card')).toBe('false');
    }),
  );
});
