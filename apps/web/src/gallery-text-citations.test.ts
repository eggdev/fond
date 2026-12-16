import { expect, test } from 'bun:test';

import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { TestClock } from 'effect/testing';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { Locator, TestHost } from 'effect/ui/testing';

import { galleryTextCitations } from '@/src/gallery-text-citations';

type Route = 'text-response' | 'inline-citations';
const demo = (route: Route) =>
  Html.component({ name: `TextCitations${route}`, model: Schema.Null, message: Schema.Never }).make(
    {
      init: () => null,
      update: {},
      view: (h) => galleryTextCitations(h)[route](),
    },
  );

const run = <A>(body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(
    Effect.scoped(body).pipe(Effect.provide(Layer.mergeAll(TestHost.layer(), TestClock.layer()))),
  );

test('web text response renders markdown and every answer state', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(demo('text-response'), {});
      const text = play.root.text();
      expect(play.root.all(Locator.text('AI-generated'))).toHaveLength(5);
      expect(text).toContain('legacy_id');
      expect(text).toContain('kept its original timestamps');
      expect(text).toContain('Rows copied');
      expect(text.indexOf('The migration is complete.')).toBeGreaterThan(
        text.indexOf('Rows skipped'),
      );
      expect(play.root.all(Locator.tag('code'))).toHaveLength(2);
      expect(play.root.all(Locator.tag('strong'))).toHaveLength(1);
      expect(play.root.all(Locator.tag('li'))).toHaveLength(2);
      expect(text).toContain('Stopped. The answer above is incomplete.');
      expect(text).toContain("I can't help with deleting audit logs.");
      expect(text).toContain('I can archive them to cold storage instead.');
      expect(play.root.all(HtmlLocator.role('alert'))).toHaveLength(1);
      const busy = Locator.make('busy answer', (root) =>
        Locator.elements(root).filter((node) => node.attrs?.['aria-busy'] === 'true'),
      );
      expect(play.root.all(busy)).toHaveLength(1);
    }),
  ));

test('web text response swaps the rating buttons for a thank-you after a rating', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(demo('text-response'), {});
      expect(play.root.all(HtmlLocator.role('button', { name: 'Try again' }))).toHaveLength(1);
      yield* play.click(HtmlLocator.role('button', { name: 'Helpful' }));
      expect(play.root.text()).toContain('Thanks. Your rating was sent.');
      expect(play.root.all(HtmlLocator.role('button', { name: 'Not helpful' }))).toHaveLength(0);
    }),
  ));

test('web inline citations open a source card from the badge and list the references', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(demo('inline-citations'), {});
      const badge = HtmlLocator.role('button', { name: 'Source 1: Attention Is All You Need' });
      expect(play.root.get(badge).attrs?.['data-state']).toBe('closed');
      expect(play.root.text()).not.toContain('relies entirely on attention');
      const links = play.root.all(HtmlLocator.role('link'));
      expect(links.length).toBeGreaterThanOrEqual(2);
      expect(links[0]?.attrs?.['href']).toBe('https://arxiv.org/abs/1706.03762');
      yield* play.click(badge);
      expect(play.root.get(badge).attrs?.['data-state']).toBe('open');
      expect(play.root.text()).toContain('relies entirely on attention');
      expect(play.root.get(HtmlLocator.role('link', { name: 'Open source' })).attrs?.['href']).toBe(
        'https://arxiv.org/abs/1706.03762',
      );
    }),
  ));

test('web citation badges preview the source on hover and keyboard focus', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(demo('inline-citations'), {});
      const first = HtmlLocator.role('button', { name: 'Source 1: Attention Is All You Need' });
      yield* play.fire(first, 'pointerenter', { pointerType: 'mouse' });
      yield* TestClock.adjust('750 millis');
      expect(play.root.all(HtmlLocator.role('tooltip'))).toHaveLength(1);
      expect(play.root.text()).toContain('relies entirely on attention');
      yield* play.click(first);
      expect(play.root.all(HtmlLocator.role('tooltip'))).toHaveLength(0);
      expect(play.root.all(HtmlLocator.role('link', { name: 'Open source' }))).toHaveLength(1);
      yield* play.click(first);
      const second = HtmlLocator.role('button', {
        name: 'Source 2: Efficient Transformers: A Survey',
      });
      yield* play.focus(second);
      expect(play.root.get(second).attrs?.['aria-describedby']).toBeDefined();
      expect(play.root.all(HtmlLocator.role('tooltip'))).toHaveLength(1);
    }),
  ));
