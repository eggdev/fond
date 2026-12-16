import * as BlockTeamDirectoryData from '@repo/design-system/ui/block-team-directory-data';
import type { DirectoryPerson, Presence } from '@repo/design-system/ui/block-team-directory-data';
import type { BlockTeamDirectoryOptions } from '@repo/design-system/ui/block-team-directory-options';
import * as BlockTeamDirectoryState from '@repo/design-system/ui/block-team-directory-state';
import { blockChrome } from '@repo/design-system/ui/styles/block-chrome';
import { button } from '@repo/design-system/ui/web/button';
import { icon } from '@repo/design-system/ui/web/icon';
import { input } from '@repo/design-system/ui/web/input';
import { blockChromeWeb } from '@repo/design-system/ui/web/internal/block-chrome.stylex';
import { blockTeamDirectoryWeb as web } from '@repo/design-system/ui/web/internal/block-team-directory.stylex';
import * as stylex from '@stylexjs/stylex';
import { Effect, Schema, Stream } from 'effect';
import { Component, Mount } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { Check, Copy, Search } from 'lucide';

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className;

const PRESENCE_DOT: Readonly<globalThis.Record<Presence, string>> = {
  available: 'var(--status-online)',
  away: 'var(--status-away)',
  offline: 'var(--status-offline)',
};

const Focuser = Mount.make(
  'TeamDirectoryFocus',
  { args: { nonce: Schema.Number, id: Schema.String } },
  (node: unknown, _args, changes) =>
    Stream.runForEach(changes, ({ nonce, id }) =>
      Effect.sync(() => {
        if (nonce === 0 || !(node instanceof HTMLElement)) {
          return;
        }
        requestAnimationFrame(() => {
          const target = node.querySelector(`[data-focus="${id}"]`);
          if (target instanceof HTMLElement) {
            target.focus({ preventScroll: false });
          }
        });
      }),
    ).pipe(Effect.as(Component.noop)),
);

const Copier = Mount.make(
  'TeamDirectoryCopy',
  { args: { nonce: Schema.Number, text: Schema.String } },
  (_node: unknown, _args, changes) =>
    Stream.runForEach(changes, ({ nonce, text }) =>
      Effect.promise(async () => {
        if (nonce === 0) {
          return;
        }
        try {
          await navigator.clipboard.writeText(text);
        } catch {
          // Clipboard access can be denied in tests or restricted contexts.
        }
      }),
    ).pipe(Effect.as(Component.noop)),
);

const Control = Html.component(BlockTeamDirectoryState.blockTeamDirectorySpec).make({
  ...BlockTeamDirectoryState.blockTeamDirectoryState,
  view: (h, model) => {
    const { visible, current, countFor } = BlockTeamDirectoryState.blockTeamDirectoryView(model);
    if (!current) {
      return h.section;
    }

    const tabs = h.div
      .attr('role', 'radiogroup')
      .attr('aria-label', 'Team')
      .class(css(web.tabsGroup))
      .children(
        BlockTeamDirectoryData.GROUPS.map((group) => {
          const on = model.group === group;
          return h.button
            .key(group)
            .attr('type', 'button')
            .attr('role', 'radio')
            .attr('aria-checked', on ? 'true' : 'false')
            .attr('tabindex', on ? '0' : '-1')
            .attr('data-focus', `g:${group}`)
            .class(
              css(
                web.tab,
                on && web.tabOn,
                blockChromeWeb.interactive,
                !on && blockChromeWeb.hoverInk,
              ),
            )
            .on('click', BlockTeamDirectoryState.BlockTeamDirectoryMessage.SetGroup({ group }))
            .on(
              'keydown',
              ({ key }: { readonly key: string }) =>
                BlockTeamDirectoryState.BlockTeamDirectoryMessage.GroupKey({ key }),
              {
                preventDefault: false,
              },
            )
            .children(
              group,
              h.span
                .class(css(web.tabCount, blockChromeWeb.tabular))
                .children(String(countFor(group))),
            );
        }),
      );

    const header = h.header.class(css(web.header)).children(
      h.div.class(css(web.headerTop)).children(
        h.h2
          .attr('id', 'team-directory-title')
          .class(css(blockChrome.title))
          .children(
            'Directory ',
            h.span
              .class(css(web.mutedWeight))
              .children(`${BlockTeamDirectoryData.PEOPLE.length} people`),
          ),
        h.label.class(css(web.searchWrap)).children(
          h.span.class(css(blockChromeWeb.srOnly)).children('Search people'),
          icon(h, { icon: Search, size: 16 }),
          input(h, {})
            .attr('type', 'search')
            .attr('autocomplete', 'off')
            .attr('placeholder', 'Search name or role')
            .value(model.query)
            .on('input', ({ value }) =>
              BlockTeamDirectoryState.BlockTeamDirectoryMessage.Searched({ value }),
            ),
        ),
      ),
      h.div.class(css(web.tabsScroll, blockChromeWeb.noScrollbar)).children(tabs),
    );

    const row = (p: DirectoryPerson) => {
      const on = p.id === current.id;
      return h.li
        .key(p.id)
        .attr('role', 'option')
        .attr('aria-selected', on ? 'true' : 'false')
        .attr('tabindex', on ? '0' : '-1')
        .attr('data-focus', `p:${p.id}`)
        .class(
          css(
            web.option,
            on && web.optionOn,
            blockChromeWeb.interactive,
            !on && blockChromeWeb.hoverFill,
          ),
        )
        .on('click', BlockTeamDirectoryState.BlockTeamDirectoryMessage.Select({ id: p.id }))
        .on(
          'keydown',
          ({ key }: { readonly key: string }) =>
            BlockTeamDirectoryState.BlockTeamDirectoryMessage.ListKey({ key }),
          {
            preventDefault: false,
          },
        )
        .children(
          h.span.class(css(web.avatarWrap)).children(
            h.span
              .attr('aria-hidden', 'true')
              .class(css(web.avatarSmall))
              .style({
                backgroundColor: BlockTeamDirectoryData.hueAt(
                  BlockTeamDirectoryData.PEOPLE.indexOf(p),
                ),
              })
              .children(BlockTeamDirectoryData.initialsOf(p.name)),
            h.span
              .attr('aria-hidden', 'true')
              .class(css(web.dotSmall))
              .style({ backgroundColor: PRESENCE_DOT[p.presence] }),
          ),
          h.span
            .class(css(web.optionText))
            .children(
              h.span.class(css(web.optionName, blockChromeWeb.truncate)).children(p.name),
              h.span.class(css(web.optionRole, blockChromeWeb.truncate)).children(p.role),
            ),
        );
    };

    const list = h.div
      .class(css(web.listPane))
      .children(
        visible.length === 0
          ? h.p.class(css(web.emptyText)).children('Nobody matches that search in this team.')
          : h.ul
              .attr('role', 'listbox')
              .attr('aria-label', 'People')
              .class(css(web.list))
              .children(visible.map(row)),
        h.p
          .attr('aria-live', 'polite')
          .class(css(blockChromeWeb.srOnly))
          .children(`${visible.length} people shown`),
      );

    const fact = (label: string, value: string) => [
      h.dt.class(css(web.factLabel)).children(label),
      h.dd.class(css(web.factValue)).children(value),
    ];

    const detail = h.div
      .attr('aria-label', `${current.name}'s profile`)
      .attr('role', 'region')
      .class(css(web.detailPane))
      .onMount(Copier({ nonce: model.copyNonce, text: BlockTeamDirectoryData.emailOf(current) }))
      .children(
        h.div.class(css(web.detailHero)).children(
          h.span.class(css(web.avatarWrap)).children(
            h.span
              .attr('aria-hidden', 'true')
              .class(css(web.avatarLarge))
              .style({
                backgroundColor: BlockTeamDirectoryData.hueAt(
                  BlockTeamDirectoryData.PEOPLE.indexOf(current),
                ),
              })
              .children(BlockTeamDirectoryData.initialsOf(current.name)),
            h.span
              .attr('aria-hidden', 'true')
              .class(css(web.dotLarge))
              .style({ backgroundColor: PRESENCE_DOT[current.presence] }),
          ),
          h.div.children(
            h.h3.class(css(web.detailName)).children(current.name),
            h.p.class(css(web.detailRole)).children(current.role),
          ),
        ),
        h.p.class(css(web.bio)).children(current.bio),
        h.dl.class(css(web.facts)).children(
          ...fact('Status', current.status),
          ...fact('Team', current.team),
          ...fact('Working on', current.working),
          ...fact('Where', current.where),
          h.dt.class(css(web.factLabel)).children('Email'),
          h.dd.class(css(web.emailRow)).children(
            h.span
              .class(css(blockChromeWeb.truncate))
              .children(BlockTeamDirectoryData.emailOf(current)),
            button(h, {
              variant: 'ghost',
              className: css(blockChrome.semibold),
              onPress: BlockTeamDirectoryState.BlockTeamDirectoryMessage.Copy(),
            })
              .attr('aria-label', `Copy ${current.name}'s email`)
              .children(
                icon(h, { icon: model.copied ? Check : Copy, size: 16 }),
                model.copied ? 'Copied' : 'Copy',
              ),
          ),
        ),
        h.p
          .attr('aria-live', 'polite')
          .class(css(blockChromeWeb.srOnly))
          .children(model.copied ? `Copied ${BlockTeamDirectoryData.emailOf(current)}` : ''),
      );

    return h.section
      .attr('aria-labelledby', 'team-directory-title')
      .class(css(blockChrome.card), h.props.className)
      .onMount(Focuser({ nonce: model.focusNonce, id: model.focusId }))
      .children(header, h.div.class(css(web.bodyGrid)).children(list, detail));
  },
});

/** Searchable team directory with group filter tabs, keyboard-navigable listbox, and profile detail pane. */
export function blockTeamDirectory<M>(h: Html.H<M>, options: BlockTeamDirectoryOptions = {}) {
  return Control(h, {
    key: options.key,
    props: options.className === undefined ? {} : { className: options.className },
  });
}
