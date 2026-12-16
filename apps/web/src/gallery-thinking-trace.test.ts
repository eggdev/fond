import { expect, test } from 'bun:test';

import type { ThinkingTraceVariant } from '@repo/design-system/ui/thinking-trace-options';
import * as ThinkingTrace from '@repo/design-system/ui/web/thinking-trace';
import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { Locator, TestHost } from 'effect/ui/testing';

import { galleryThinkingTrace } from '@/src/gallery-thinking-trace';

const none = UiSchema.TaggedEnum({});
const Steps = Html.component({
  name: 'GalleryThinkingStepsTest',
  model: Schema.Null,
  message: none,
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryThinkingTrace(h)['thinking-steps'](),
});
const Gallery = Html.component({
  name: 'GalleryThinkingTraceTest',
  model: Schema.Null,
  message: none,
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryThinkingTrace(h)['thinking-trace'](),
});
// A trace held at one stage, so a test never waits on the clock.
const pinned = (variant: ThinkingTraceVariant, stage: number) =>
  Html.component({
    name: `PinnedTrace${variant}${String(stage)}`,
    model: Schema.Null,
    message: none,
  }).make({
    init: () => null,
    update: {},
    view: (h) => ThinkingTrace.thinkingTrace(h, { variant, stage, autoplay: false }),
  });

const run = <A>(body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(Effect.scoped(body).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))));

const header = HtmlLocator.role('button', {
  name: /Thinking|Thought|Searching|Searched|Running|Ran/u,
});
const statusOf = (
  nodes: ReadonlyArray<{
    readonly attrs?: Readonly<globalThis.Record<string, string | undefined>> | undefined;
  }>,
) => nodes.map((node) => node.attrs?.['data-status']);

test('web thinking steps mark done, active and pending steps and walk forward', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Steps, {});
      expect(play.root.all(HtmlLocator.role('listitem'))).toHaveLength(3);
      expect(statusOf(play.root.all(Locator.attr('data-status')))).toEqual([
        'complete',
        'active',
        'pending',
      ]);
      expect(play.root.text()).toContain('Found 12 files in 3 folders');
      expect(play.root.text()).toContain('spec.md');
      expect(play.root.text()).not.toContain('Writing to the project');
      yield* play.click(HtmlLocator.role('button', { name: 'Advance' }));
      expect(statusOf(play.root.all(Locator.attr('data-status')))).toEqual([
        'complete',
        'complete',
        'active',
      ]);
      expect(play.root.text()).toContain('Writing to the project');
      yield* play.click(HtmlLocator.role('button', { name: 'Reset' }));
      expect(statusOf(play.root.all(Locator.attr('data-status')))).toEqual([
        'active',
        'pending',
        'pending',
      ]);
      expect(play.root.text()).not.toContain('spec.md');
    }),
  ));

test('web thinking steps expose the status to assistive tech', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Steps, {});
      const items = play.root.all(HtmlLocator.role('listitem'));
      expect(items[1]?.attrs?.['aria-current']).toBe('step');
      expect(items[0]?.attrs?.['aria-label']).toBe('Reading project spec, complete');
      expect(items[2]?.attrs?.['aria-label']).toBe('Saving result, pending');
    }),
  ));

test('web thinking trace gallery renders four collapsed traces and a finished item', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Gallery, {});
      const headers = play.root.all(header);
      expect(headers).toHaveLength(4);
      for (const node of headers) {
        expect(node.attrs?.['aria-expanded']).toBe('false');
      }
      expect(play.root.text()).toContain('Checked the cone inventory');
      expect(play.root.text()).toContain('3 SKUs');
    }),
  ));

test('web thinking trace shows two rows at stage 2 and all rows once it settles', () =>
  run(
    Effect.gen(function* () {
      const working = yield* HtmlPlay.make(pinned('Steps', 2), {});
      expect(working.root.get(header).attrs?.['aria-expanded']).toBe('true');
      expect(working.root.text()).toContain('Thinking');
      expect(working.root.text()).toContain('Scanning supplier lists');
      expect(working.root.text()).not.toContain('Comparing tasting notes');
      const settled = yield* HtmlPlay.make(pinned('Steps', 3), {});
      expect(settled.root.text()).toContain('Thought for 4 seconds');
      expect(settled.root.text()).toContain('Writing the scoop report');
      expect(settled.root.text()).toContain('6 flavors');
    }),
  ));

test('web thinking trace header collapses and reopens the panel from the keyboard control', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(pinned('Reasoning', 3), {});
      expect(play.root.get(header).attrs?.['type']).toBe('button');
      expect(play.root.text()).toContain('check cone inventory');
      yield* play.click(header);
      expect(play.root.get(header).attrs?.['aria-expanded']).toBe('false');
      expect(play.root.text()).not.toContain('check cone inventory');
      yield* play.click(header);
      expect(play.root.get(header).attrs?.['aria-expanded']).toBe('true');
    }),
  ));

test('web thinking trace search lists sources as links and counts the rest', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(pinned('Search', 3), {});
      expect(play.root.text()).toContain('best waffle cone supplier');
      const links = play.root.all(Locator.tag('a'));
      expect(links).toHaveLength(3);
      expect(links[0]?.attrs?.['href']).toBe('https://joycone.com/');
      expect(links[0]?.attrs?.['rel']).toBe('noreferrer');
      expect(play.root.text()).toContain('+7 more');
    }),
  ));

test('web thinking trace coding rows are toggle buttons with a diff badge', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(pinned('Coding', 3), {});
      const edit = HtmlLocator.role('button', { name: /Edit/u });
      expect(play.root.get(edit).attrs?.['aria-pressed']).toBe('false');
      expect(play.root.text()).toContain('+74');
      expect(play.root.text()).toContain('-41');
      yield* play.click(edit);
      expect(play.root.get(edit).attrs?.['aria-pressed']).toBe('true');
      yield* play.click(edit);
      expect(play.root.get(edit).attrs?.['aria-pressed']).toBe('false');
    }),
  ));
