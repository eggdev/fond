import { icon } from '@repo/design-system/ui/web/icon';
import { iconButton } from '@repo/design-system/ui/web/icon-button';
import * as WorkspaceMount from '@repo/design-system/ui/web/internal/workspace-mount';
import type {
  CollectionOptions,
  DetailOptions,
  RowOptions,
  WorkspaceDestination,
  WorkspaceOptions,
  WorkspaceSearch,
} from '@repo/design-system/ui/workspace-options';
import type { View } from 'effect/ui';
import type { Html } from 'effect/ui/html';
import { ChevronLeft, Circle, Search, X } from 'lucide';

function destination<M>(h: Html.H<M>, item: WorkspaceDestination<M>) {
  const target = item.href
    ? h.a.attr('href', item.href)
    : h.button.attr('type', 'button').on('click', () => item.onPress);
  return target
    .key(item.label)
    .class('workspace-destination')
    .attrs({ 'aria-label': item.label, 'aria-current': item.active ? 'page' : undefined })
    .children(
      icon(h, { icon: item.icon ?? Circle, size: 17, strokeWidth: 1.8 }),
      h.span.class('truncate').children(item.label),
    );
}

/** The same destinations are a fixed rail on desktop and a safe-area tab bar on phones. */
export function workspace<M, R = never>(
  h: Html.H<M>,
  options: WorkspaceOptions<M, View.Input<M, R>>,
) {
  const { name, destinations, rail, footer, search, content } = options;
  return h.div
    .class('workspace')
    .onMount(
      WorkspaceMount.position({
        tab: destinations.find((item) => item.active)?.label ?? '',
        page: options.page ?? 0,
        query: search?.query ?? '',
        open: search?.open ?? false,
      }),
    )
    .children(
      h.aside.class('workspace-rail').children(
        h.a
          .class('workspace-brand')
          .attr('href', '/')
          .children(
            h.span
              .attr('aria-hidden', 'true')
              .class('workspace-mark')
              .children(h.span, h.span, h.span),
            h.span.class('truncate').children(name),
          ),
        h.nav
          .attr('aria-label', 'Workspace')
          .class('workspace-nav')
          .children(destinations.map((item) => destination(h, item))),
        rail && h.div.class('workspace-sidebar').children(rail),
        footer && h.div.class('workspace-footer').children(footer),
        search &&
          iconButton(h, {
            ariaLabel: search.label,
            className: 'workspace-finder',
            size: 'xl',
            corners: 'circle',
            onPress: search.onOpen,
          }).children(icon(h, { icon: Search, size: 22, strokeWidth: 1.7 })),
      ),
      h.div
        .id('workspace-content')
        .attr('tabindex', '-1')
        .class('workspace-body')
        .children(content),
    );
}

function searchField<M>(h: Html.H<M>, search: WorkspaceSearch<M>) {
  return h.div
    .class('workspace-search')
    .attr('data-open', String(search.open))
    .onMount(WorkspaceMount.search({ open: search.open, shortcut: search.shortcut ?? '' }))
    .children(
      h.label.class('workspace-field').children(
        icon(h, { icon: Search, size: 16 }),
        h.input
          .attrs({
            'aria-label': search.label,
            placeholder: `${search.label}…`,
            autocomplete: 'off',
            inputmode: 'search',
            enterkeyhint: 'search',
            'aria-keyshortcuts': search.shortcut,
          })
          .value(search.query)
          .on('focus', () => (search.open ? undefined : search.onOpen))
          .on('input', ({ value }) => search.onUpdate(value))
          .on('keydown', ({ key }) => (key === 'Escape' ? search.onClose : undefined)),
        !search.query &&
          search.shortcut &&
          h.kbd.attr('aria-hidden', 'true').children(search.shortcut),
      ),
      Boolean(search.query) &&
        iconButton(h, {
          ariaLabel: 'Clear search',
          onPress: search.onUpdate(''),
          size: 'xl',
          className: 'workspace-clear',
        }).children(icon(h, { icon: X, size: 16 })),
      iconButton(h, {
        ariaLabel: 'Cancel search',
        className: 'workspace-cancel',
        onPress: search.onClose,
        size: 'xl',
        corners: 'circle',
      }).children(icon(h, { icon: X, size: 21 })),
    );
}

/** One title, an optional count and action, and the collection that earns the rest of the page. */
export function collection<M, R = never>(
  h: Html.H<M>,
  options: CollectionOptions<M, View.Input<M, R>>,
) {
  const { title, count, action, search, filters, children } = options;
  return h.main
    .class('workspace-collection')
    .children(
      h.header
        .class('workspace-header')
        .children(
          h.h1.children(title),
          count !== undefined &&
            h.span
              .class('workspace-count')
              .attr('role', 'status')
              .attr('aria-label', `${count} ${title.toLowerCase()}`)
              .children(count.toLocaleString('en-US')),
          search && searchField(h, search),
          action,
        ),
      filters && h.div.class('workspace-filters').children(filters),
      children,
    );
}

/** Keep the open target independent of every row action, including on a narrow screen. */
export function row<M, R = never>(h: Html.H<M>, options: RowOptions<M, View.Input<M, R>>) {
  const { title, icon: glyph, meta, updated, actions, onOpen } = options;
  return h.div.class('workspace-row').children(
    h.button
      .attr('type', 'button')
      .class('workspace-open')
      .on('click', onOpen)
      .children(
        glyph && icon(h, { icon: glyph, size: 17, strokeWidth: 1.7 }),
        h.span.class('workspace-subject').children(title),
        meta && h.span.class('workspace-meta').children(meta),
        updated && h.span.class('workspace-updated').children(updated),
      ),
    actions && h.div.class('workspace-actions').children(actions),
  );
}

/** Close requests share one guarded action. The collection stays mounted under the sheet. */
export function detail<M, R = never>(h: Html.H<M>, options: DetailOptions<M, View.Input<M, R>>) {
  const { title, onClose, actions, children, aside, closeLabel, dismissible = true } = options;
  return h.dialog
    .modal(true)
    .attr('aria-label', title)
    .class('workspace-detail')
    .on('cancel', () => (dismissible ? onClose : undefined))
    .onMount(
      WorkspaceMount.detail({ dirty: options.dirty ?? false, title, menu: Boolean(options.menu) }),
    )
    .children(
      h.header
        .class('workspace-bar')
        .attr('inert', options.menu ? '' : undefined)
        .children(
          h.div.attr('aria-hidden', 'true').class('workspace-grip'),
          iconButton(h, {
            ariaLabel: closeLabel ?? 'Close',
            className: 'workspace-close',
            onPress: onClose,
            size: 'xl',
            corners: 'circle',
            disabled: !dismissible,
          }).children(
            icon(h, { icon: ChevronLeft, size: 23, className: 'workspace-back' }),
            icon(h, { icon: X, size: 20, className: 'workspace-cross' }),
          ),
          h.span.class('truncate').children(title),
          actions && h.div.class('workspace-tools').children(actions),
        ),
      options.menu &&
        h.div
          .class('workspace-menu')
          .children(
            h.button
              .attrs({ type: 'button', 'aria-label': 'Close menu', tabindex: '-1' })
              .class('absolute inset-0')
              .on('click', onClose),
            h.div.class('workspace-popover').children(options.menu),
          ),
      h.div
        .class('workspace-scroll')
        .attr('inert', options.menu ? '' : undefined)
        .children(
          h.article
            .class('workspace-reader')
            .children(h.div.class('min-w-0').children(children), aside && h.aside.children(aside)),
        ),
    );
}
