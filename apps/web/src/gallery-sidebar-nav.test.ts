import { expect, test } from 'bun:test';

import { sidebarNavIcons } from '@repo/design-system/ui/sidebar-nav-icons';
import { sidebarNav } from '@repo/design-system/ui/web/sidebar-nav';
import { Effect, Schema } from 'effect';
import type { Scope } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { Locator, TestHost } from 'effect/ui/testing';

import { SidebarNavSample } from '@/src/gallery-sidebar-nav';

const run = (effect: Effect.Effect<void, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(Effect.scoped(effect).pipe(Effect.provide(TestHost.layer())));
const item = (name: string) => HtmlLocator.role('button', { name });
type Node = ReturnType<typeof Locator.elements>[number];
const current = (root: Node) =>
  Locator.all(root, Locator.attr('aria-current', 'page')).map(
    (node) => node.attrs?.['data-nav-key'],
  );

test('web sidebar nav draws the caller sections, marks the current item and follows the parent', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(SidebarNavSample, {});
      yield* play
        .expect(HtmlLocator.role('navigation', { name: 'Workspace navigation' }))
        .toExist();
      expect(play.root.text()).toContain('Creamery Ops');
      expect(play.root.text()).toContain('Suppliers');
      expect(current(play.root.container)).toEqual(['tasks']);
      yield* play.click(Locator.attr('data-nav-key', 'dashboard'));
      expect(current(play.root.container)).toEqual(['dashboard']);
      yield* play.expect(HtmlLocator.role('searchbox', { name: 'Quick search' })).toExist();
    }),
  ));

test('web sidebar nav sends its action and quick-add, and the parent answers with the count', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(SidebarNavSample, {});
      const tasks = () => Locator.textOf(play.root.get(Locator.attr('data-nav-key', 'tasks')));
      expect(tasks()).toContain('4');
      yield* play.click(item('New task'));
      expect(tasks()).toContain('5');
      // The quick-add answers with one more supplier on the row, and the switcher moves on.
      const suppliers = () => Locator.textOf(play.root.get(Locator.attr('data-nav-key', 'spaces')));
      expect(suppliers()).toContain('12');
      yield* play.click(item('Add supplier'));
      expect(suppliers()).toContain('13');
      yield* play.click(item('Creamery Ops, Production workspace'));
      expect(play.root.text()).toContain('Gelato Lab');
    }),
  ));

const Links = Html.component({
  name: 'SidebarNavLinksTest',
  model: Schema.Struct({ active: Schema.String }),
  message: UiSchema.TaggedEnum({ Went: { key: Schema.String } }),
}).make({
  init: () => ({ active: 'home' }),
  update: { Went: ($, { key }) => $.evolve({ active: key }) },
  view: (h, model) =>
    sidebarNav(h, {
      workspace: { name: 'Creamery Ops' },
      active: model.active,
      onNavigate: (key) => ({ _tag: 'Went', key }) as const,
      sections: [
        {
          label: 'Workspace',
          items: [
            { key: 'home', label: 'Home', icon: sidebarNavIcons.activity, href: '/home' },
            { key: 'inbox', label: 'Inbox', icon: sidebarNavIcons.dashboard, href: '/inbox' },
          ],
        },
      ],
    }),
});

test('web sidebar nav draws a destination with an href as a link, and a header with no switcher', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Links, {});
      const inbox = play.root.get(Locator.attr('data-nav-key', 'inbox'));
      expect([inbox.tag, inbox.attrs?.['href']]).toEqual(['a', '/inbox']);
      yield* play.click(Locator.attr('data-nav-key', 'inbox'));
      expect(current(play.root.container)).toEqual(['inbox']);
      // No onWorkspace, so the workspace header is no button.
      expect(play.root.all(HtmlLocator.role('button', { name: 'Creamery Ops' }))).toHaveLength(0);
      expect(play.root.text()).toContain('Creamery Ops');
    }),
  ));
