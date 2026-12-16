import * as BlockSettingsCommandData from '@repo/design-system/ui/block-settings-command-data';
import type { SettingItem } from '@repo/design-system/ui/block-settings-command-data';
import type { BlockSettingsCommandOptions } from '@repo/design-system/ui/block-settings-command-options';
import * as BlockSettingsCommandState from '@repo/design-system/ui/block-settings-command-state';
import { blockChrome } from '@repo/design-system/ui/styles/block-chrome';
import * as WebCommand from '@repo/design-system/ui/web/command';
import { icon } from '@repo/design-system/ui/web/icon';
import { input } from '@repo/design-system/ui/web/input';
import { blockChromeWeb } from '@repo/design-system/ui/web/internal/block-chrome.stylex';
import { blockSettingsCommandWeb as web } from '@repo/design-system/ui/web/internal/block-settings-command.stylex';
import { select } from '@repo/design-system/ui/web/select';
import { switchControl } from '@repo/design-system/ui/web/switch';
import { toggleGroup } from '@repo/design-system/ui/web/toggle-group';
import * as stylex from '@stylexjs/stylex';
import type { Cause } from 'effect';
import { Effect, Match, Queue, Schema, Stream } from 'effect';
import { Component, Mount } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { Search } from 'lucide';

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className;

const onSlashKey =
  (
    queue: Queue.Queue<
      typeof BlockSettingsCommandState.BlockSettingsCommandMessage.Type,
      Cause.Done
    >,
  ) =>
  (event: KeyboardEvent) => {
    if (event.metaKey || event.ctrlKey || event.altKey || event.key !== '/') {
      return;
    }
    const t = event.target;
    if (
      t instanceof HTMLElement &&
      (t.isContentEditable || /^(input|textarea|select)$/iu.test(t.tagName))
    ) {
      return;
    }
    event.preventDefault();
    Queue.offerUnsafe(
      queue,
      BlockSettingsCommandState.BlockSettingsCommandMessage.SetOpen({ open: true }),
    );
  };

/** "/" opens the search from anywhere on the page unless a field has focus. */
const SlashOpens = Mount.makeStream('BlockSettingsCommandSlash', { args: {} }, (node: unknown) =>
  Stream.callback<typeof BlockSettingsCommandState.BlockSettingsCommandMessage.Type>((queue) =>
    Effect.gen(function* () {
      if (!(node instanceof HTMLElement)) {
        return;
      }
      const onKey = onSlashKey(queue);
      document.addEventListener('keydown', onKey);
      yield* Effect.addFinalizer(() =>
        Effect.sync(() => document.removeEventListener('keydown', onKey)),
      );
    }),
  ),
);

/** The nav follows the scrolling pane: the last section whose top has passed. */
const ScrollSpy = Mount.makeStream('BlockSettingsCommandSpy', { args: {} }, (node: unknown) =>
  Stream.callback<typeof BlockSettingsCommandState.BlockSettingsCommandMessage.Type>((queue) =>
    Effect.gen(function* () {
      if (!(node instanceof HTMLElement)) {
        return;
      }
      let last = '';
      const onScroll = () => {
        const sections = [...node.querySelectorAll<HTMLElement>('[data-section]')];
        let active = sections[0]?.dataset['section'] ?? '';
        const atEnd = node.scrollTop + node.clientHeight >= node.scrollHeight - 2;
        if (atEnd) {
          active = sections.at(-1)?.dataset['section'] ?? active;
        } else {
          for (const s of sections) {
            if (s.offsetTop - 24 <= node.scrollTop) {
              active = s.dataset['section'] ?? active;
            }
          }
        }
        if (active !== last) {
          last = active;
          Queue.offerUnsafe(
            queue,
            BlockSettingsCommandState.BlockSettingsCommandMessage.Spied({ section: active }),
          );
        }
      };
      node.addEventListener('scroll', onScroll, { passive: true });
      yield* Effect.addFinalizer(() =>
        Effect.sync(() => node.removeEventListener('scroll', onScroll)),
      );
    }),
  ),
);

/** Scrolls the pane to a section or a row and puts focus in the row's control. */
const Jumper = Mount.make(
  'BlockSettingsCommandJump',
  { args: { nonce: Schema.Number, target: Schema.String } },
  (node: unknown, _args, changes) =>
    Stream.runForEach(changes, ({ nonce, target }) =>
      Effect.sync(() => {
        if (nonce === 0 || !(node instanceof HTMLElement)) {
          return;
        }
        const isSection = target.startsWith('section:');
        const selector = isSection
          ? `[data-section="${target.slice(8)}"]`
          : `[data-setting="${target}"]`;
        const el = node.querySelector<HTMLElement>(selector);
        if (!el) {
          return;
        }
        const pane = node.querySelector<HTMLElement>('[data-pane]');
        pane?.scrollTo({ top: Math.max(0, el.offsetTop - (isSection ? 8 : 16)) });
        if (isSection) {
          return;
        }
        const control = el.querySelector<HTMLElement>(
          'input, [role=combobox], [role=switch], [role=radio][aria-checked=true], button',
        );
        let frames = 0;
        const focusWhenClosed = () => {
          if (document.querySelector('[role=dialog]') && frames++ < 90) {
            requestAnimationFrame(focusWhenClosed);
            return;
          }
          requestAnimationFrame(() => control?.focus({ preventScroll: true }));
        };
        requestAnimationFrame(focusWhenClosed);
        if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
          el.animate(
            [
              { backgroundColor: 'color-mix(in oklch, var(--accent) 22%, transparent)' },
              { backgroundColor: 'color-mix(in oklch, var(--accent) 0%, transparent)' },
            ],
            { duration: 1800, easing: 'ease-out' },
          );
        }
      }),
    ).pipe(Effect.as(Component.noop)),
);

const Control = Html.component(BlockSettingsCommandState.blockSettingsCommandSpec).make({
  ...BlockSettingsCommandState.blockSettingsCommandState,
  view: (h, model) => {
    const v = (id: string) => model.values[id] ?? '';

    const control = (s: SettingItem) => {
      const label = s.title;
      return Match.value(s.control).pipe(
        Match.discriminatorsExhaustive('kind')({
          text: () =>
            input(h, { className: css(web.controlWidth) })
              .attr('type', 'text')
              .attr('aria-label', label)
              .attr('aria-describedby', `sc-${s.id}-hint`)
              .value(v(s.id))
              .on('input', ({ value }) =>
                BlockSettingsCommandState.BlockSettingsCommandMessage.SetValue({ id: s.id, value }),
              ),
          select: (c) =>
            select(h, {
              key: `sc-${s.id}`,
              value: v(s.id),
              onValueChange: (value) =>
                BlockSettingsCommandState.BlockSettingsCommandMessage.SetValue({ id: s.id, value }),
              items: c.options.map((o) => ({ value: o, label: o })),
              view: (sel) => [
                sel.trigger(
                  { className: css(web.controlWidth), attrs: { 'aria-label': label } },
                  sel.value(),
                ),
                sel.content({}, ...c.options.map((o) => sel.item({ value: o }))),
              ],
            }),
          segment: (c) => {
            const rootCls = css(web.segmentRoot);
            const itemCls = css(web.segmentItem);
            return toggleGroup(h, {
              key: `sc-${s.id}`,
              type: 'single',
              value: v(s.id),
              onValueChange: (value) =>
                value === '' || globalThis.Array.isArray(value)
                  ? undefined
                  : BlockSettingsCommandState.BlockSettingsCommandMessage.SetValue({
                      id: s.id,
                      value,
                    }),
              ...(rootCls === undefined ? {} : { className: rootCls }),
              attrs: { 'aria-label': label },
              view: (g) =>
                g
                  .root()
                  .children(
                    c.options.map((o) =>
                      g.item(o, itemCls === undefined ? {} : { className: itemCls }).children(o),
                    ),
                  ),
            });
          },
          switch: () =>
            switchControl(h, {
              key: `sc-${s.id}`,
              id: `sc-${s.id}`,
              checked: v(s.id) === '1',
              onCheckedChange: (on) =>
                BlockSettingsCommandState.BlockSettingsCommandMessage.SetValue({
                  id: s.id,
                  value: on ? '1' : '0',
                }),
              attrs: { 'aria-label': label, 'aria-describedby': `sc-${s.id}-hint` },
            }),
        }),
      );
    };

    const row = (s: SettingItem) =>
      h.div
        .key(s.id)
        .attr('data-setting', s.id)
        .class(css(web.row))
        .children(
          h.div
            .class(css(web.rowCopy))
            .children(
              h.p.class(css(web.rowTitle)).children(s.title),
              h.p.attr('id', `sc-${s.id}-hint`).class(css(web.rowHint)).children(s.hint),
            ),
          h.div.class(css(web.rowControl)).children(control(s)),
        );

    const nav = h.nav
      .attr('aria-label', 'Settings sections')
      .class(css(web.nav))
      .children(
        BlockSettingsCommandData.COMMAND_SECTIONS.map((s) =>
          h.button
            .key(s.id)
            .attr('type', 'button')
            .attr('aria-current', model.section === s.id ? 'true' : undefined)
            .class(
              css(
                blockChromeWeb.buttonReset,
                blockChromeWeb.interactive,
                web.navButton,
                model.section === s.id && web.navButtonActive,
              ),
            )
            .on(
              'click',
              BlockSettingsCommandState.BlockSettingsCommandMessage.Jumped({
                target: `section:${s.id}`,
              }),
            )
            .children(s.label),
        ),
      );

    const pane = h.div
      .attr('data-pane', '')
      .attr('tabindex', '-1')
      .class(css(web.pane))
      .onMount(ScrollSpy({}))
      .children(
        BlockSettingsCommandData.COMMAND_SECTIONS.map((sec) =>
          h.section
            .key(sec.id)
            .attr('data-section', sec.id)
            .attr('aria-labelledby', `sc-sec-${sec.id}`)
            .class(css(web.section))
            .children(
              h.h3
                .attr('id', `sc-sec-${sec.id}`)
                .class(css(web.sectionHeading))
                .children(sec.label),
              BlockSettingsCommandData.COMMAND_SETTINGS.filter((s) => s.section === sec.id).map(
                row,
              ),
            ),
        ),
      );

    return h.section
      .class(css(blockChrome.card), h.props.className)
      .attr('aria-labelledby', 'settings-command-title')
      .onMount(SlashOpens({}))
      .children(
        h.header.class(css(blockChrome.header)).children(
          h.div.children(
            h.h2
              .attr('id', 'settings-command-title')
              .class(css(blockChrome.title))
              .children('Workspace settings'),
            h.p.class(css(blockChrome.subtitle)).children('Fernhill Physio Group, 3 clinics'),
          ),
          h.button
            .attr('type', 'button')
            .attr('aria-label', 'Search settings')
            .attr('aria-haspopup', 'dialog')
            .attr('aria-keyshortcuts', '/')
            .class(css(blockChromeWeb.buttonReset, web.searchTrigger, blockChromeWeb.hoverFill))
            .on(
              'click',
              BlockSettingsCommandState.BlockSettingsCommandMessage.SetOpen({ open: true }),
            )
            .children(
              icon(h, { icon: Search, size: 16 }),
              h.span.class(css(web.searchLabel)).children('Search settings'),
              h.kbd.class(css(web.slashKbd)).children('/'),
            ),
        ),
        h.div
          .class(css(web.body))
          .onMount(Jumper({ nonce: model.nonce, target: model.target }))
          .children(nav, pane),
        WebCommand.commandDialog(h, {
          key: 'settings-command-dialog',
          open: model.open,
          onOpenChange: (open) =>
            BlockSettingsCommandState.BlockSettingsCommandMessage.SetOpen({ open }),
          view: (c) => [
            c.input({ placeholder: 'Search settings' }),
            c.list(
              {},
              c.empty({}, 'No settings match.'),
              ...BlockSettingsCommandData.COMMAND_SETTINGS.map((s) =>
                c.item(
                  {
                    value: `${s.title} ${s.hint} ${BlockSettingsCommandData.commandSectionLabel(s.section)}`,
                    onSelect: () =>
                      BlockSettingsCommandState.BlockSettingsCommandMessage.Jumped({
                        target: s.id,
                      }),
                  },
                  h.span
                    .class(css(web.commandItemCopy))
                    .children(
                      h.span.class(css(web.commandItemTitle)).children(s.title),
                      h.span.class(css(web.commandItemHint)).children(s.hint),
                    ),
                  h.span
                    .class(css(web.commandItemSection))
                    .children(BlockSettingsCommandData.commandSectionLabel(s.section)),
                ),
              ),
            ),
          ],
        }),
      );
  },
});

export function blockSettingsCommand<M>(h: Html.H<M>, options: BlockSettingsCommandOptions = {}) {
  return Control(h, { key: options.key, props: { className: options.className } });
}
