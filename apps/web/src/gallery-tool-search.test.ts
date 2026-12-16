import { expect, test } from 'bun:test';

import { webSearch } from '@repo/design-system/ui/web/web-search';
import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { Locator, TestHost } from 'effect/ui/testing';

import { galleryToolSearch } from '@/src/gallery-tool-search';

const Root = (name: 'tool-chips' | 'web-search') =>
  Html.component({
    name: `GalleryToolSearch-${name}`,
    model: Schema.Null,
    message: Schema.Never,
  }).make({
    init: () => null,
    update: {},
    view: (h) => galleryToolSearch(h)[name](),
  });

const Settled = Html.component({
  name: 'GalleryWebSearchSettled',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => webSearch(h, { key: 'settled', autoplay: false }),
});

const run = <A>(body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(Effect.scoped(body).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))));

const expanded = (value: string) =>
  Locator.make(`expanded ${value}`, (root) =>
    Locator.elements(root).filter((node) => node.attrs?.['aria-expanded'] === value),
  );

test('web gallery exposes tool-chips and web-search', () =>
  run(
    Effect.gen(function* () {
      const Probe = Html.component({
        name: 'ToolSearchKeys',
        model: Schema.Null,
        message: Schema.Never,
      }).make({
        init: () => null,
        update: {},
        view: (h) => h.div.children(Object.keys(galleryToolSearch(h)).join(',')),
      });
      const play = yield* HtmlPlay.make(Probe, {});
      expect(play.root.text()).toBe('tool-chips,web-search');
    }),
  ));

test('web tool chips expand a row to show what the tool did', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Root('tool-chips'), {});
      expect(play.root.text()).toContain('Planning the churn schedule');
      expect(play.root.text()).toContain('ChurnSchedule.tsx');
      expect(play.root.text()).not.toContain('Weekend demand carries pistachio');
      const thinking = HtmlLocator.role('button', { name: /Thinking/u });
      expect(play.root.get(thinking).attrs?.['aria-expanded']).toBe('false');
      yield* play.click(thinking);
      expect(play.root.get(thinking).attrs?.['aria-expanded']).toBe('true');
      expect(play.root.text()).toContain('Weekend demand carries pistachio');
      yield* play.click(thinking);
      expect(play.root.text()).not.toContain('Weekend demand carries pistachio');
    }),
  ));

test('web tool chips show diff counts and collapse from the summary', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Root('tool-chips'), {});
      expect(play.root.text()).toContain('+74');
      expect(play.root.text()).toContain('-41');
      const summary = HtmlLocator.role('button', { name: '4 tool calls, 2 messages' });
      yield* play.click(summary);
      expect(play.root.text()).not.toContain('flavors.css');
      expect(play.root.get(summary).attrs?.['aria-expanded']).toBe('false');
    }),
  ));

test('web tool chips announce status in words, not only color', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Root('tool-chips'), {});
      const cases = [
        ['search_docs, done, 120ms', 'done'],
        ['edit_file, running', 'running'],
        ['read_file, failed', 'failed'],
        ['run_tests', undefined],
      ] as const;
      for (const [name, status] of cases) {
        const chip = play.root.get(HtmlLocator.role('group', { name }));
        expect(chip.attrs?.['aria-label']).toBe(name);
        expect(chip.attrs?.['data-status']).toBe(status);
      }
    }),
  ));

test('web search lists its sources as links and folds them away', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Root('web-search'), {});
      expect(play.root.text()).toContain('Searching');
      expect(play.root.text()).toContain('JWT verification best practices');
      const first = HtmlLocator.role('link', {
        name: 'JWT verification best practices, auth0.com/blog/jwt-security-best-practices, waiting',
      });
      expect(play.root.get(first).attrs?.['href']).toBe(
        'https://auth0.com/blog/jwt-security-best-practices',
      );
      const toggle = HtmlLocator.role('button', { name: 'Toggle results' });
      expect(play.root.all(expanded('true'))).toHaveLength(1);
      yield* play.click(toggle);
      expect(play.root.get(toggle).attrs?.['aria-expanded']).toBe('false');
      expect(play.root.text()).not.toContain('JWT verification best practices');
    }),
  ));

test('web search settles with every source read', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Settled, {});
      expect(play.root.text()).toContain('Searched');
      expect(play.root.all(HtmlLocator.role('link', { name: /, read$/u }))).toHaveLength(3);
    }),
  ));
