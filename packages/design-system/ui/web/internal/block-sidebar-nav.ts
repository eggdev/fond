import type {
  SidebarGroupItem,
  SidebarLink,
  SidebarSection,
} from '@repo/design-system/ui/block-sidebar-data';
import * as BlockSidebarState from '@repo/design-system/ui/block-sidebar-state';
import type { BlockSidebarModel } from '@repo/design-system/ui/block-sidebar-state';
import { icon } from '@repo/design-system/ui/web/icon';
import { blockChromeWeb } from '@repo/design-system/ui/web/internal/block-chrome.stylex';
import { blockSidebarWeb as web } from '@repo/design-system/ui/web/internal/block-sidebar.stylex';
import * as WebSidebar from '@repo/design-system/ui/web/sidebar';
import * as stylex from '@stylexjs/stylex';
import { Effect, Queue, Stream } from 'effect';
import { Mount } from 'effect/ui';
import type { Html } from 'effect/ui/html';
import { ChevronDown } from 'lucide';

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className;

type H = Html.H<typeof BlockSidebarState.BlockSidebarMessage.Type>;

/** `[` folds the sidebar to its icon rail, or opens the sheet when narrow. Escape closes the sheet. */
export const BracketKey = Mount.makeStream(
  'BlockSidebarBracketKey',
  { args: {} },
  (node: unknown) =>
    Stream.callback<typeof BlockSidebarState.BlockSidebarMessage.Type>((queue) =>
      Effect.gen(function* () {
        if (!(node instanceof HTMLElement)) {
          return;
        }
        const onKey = (event: KeyboardEvent) => {
          if (event.metaKey || event.ctrlKey || event.altKey) {
            return;
          }
          const { target } = event;
          if (
            target instanceof HTMLElement &&
            (target.isContentEditable || /^(input|textarea|select)$/iu.test(target.tagName))
          ) {
            return;
          }
          if (event.key === 'Escape') {
            if (node.querySelector('[role=dialog]')) {
              Queue.offerUnsafe(queue, BlockSidebarState.BlockSidebarMessage.ClosedSheet());
            }
            return;
          }
          if (event.key !== '[') {
            return;
          }
          const aside = node.querySelector('[data-collapsed]');
          if (!aside) {
            return;
          }
          event.preventDefault();
          const shown = getComputedStyle(aside).display !== 'none';
          Queue.offerUnsafe(
            queue,
            shown
              ? BlockSidebarState.BlockSidebarMessage.ToggledFold()
              : BlockSidebarState.BlockSidebarMessage.ToggledSheet(),
          );
        };
        document.addEventListener('keydown', onKey);
        yield* Effect.addFinalizer(() =>
          Effect.sync(() => document.removeEventListener('keydown', onKey)),
        );
      }),
    ),
);

export function renderSidebarNav(
  h: H,
  model: BlockSidebarModel,
  sections: ReadonlyArray<SidebarSection>,
  current: string,
  folded: boolean,
  label: string,
) {
  const navLink = (item: SidebarLink, isFolded: boolean, sub: boolean) => {
    const on = item.id === current;
    return h.li.key(item.id).children(
      h.button
        .attr('type', 'button')
        .attr('aria-current', on ? 'page' : undefined)
        .attr('aria-label', isFolded ? item.label : undefined)
        .attr('title', isFolded ? item.label : undefined)
        .class(
          css(
            blockChromeWeb.buttonReset,
            blockChromeWeb.interactive,
            blockChromeWeb.hoverFill,
            web.navButton,
            sub && web.navButtonSub,
            isFolded && web.navButtonFolded,
            on && web.navButtonActive,
          ),
        )
        .on('click', BlockSidebarState.BlockSidebarMessage.Picked({ id: item.id }))
        .children(
          item.icon ? icon(h, { icon: item.icon, size: 16 }) : '',
          isFolded
            ? ''
            : h.span
                .key('label')
                .class(css(web.navLabelText, blockChromeWeb.truncate))
                .children(item.label),
          !isFolded && item.badge
            ? h.span
                .key('badge')
                .class(css(web.navBadge, blockChromeWeb.tabular))
                .children(item.badge)
            : '',
        ),
    );
  };

  const navGroup = (item: SidebarGroupItem, isFolded: boolean) => {
    const open = model.open.includes(item.id);
    const hasCurrent = item.children.some((c) => c.id === current);
    let ariaExpanded: 'true' | 'false' | undefined;
    if (!isFolded) {
      ariaExpanded = open ? 'true' : 'false';
    }
    return h.li.key(item.id).children(
      h.button
        .attr('type', 'button')
        .attr('aria-expanded', ariaExpanded)
        .attr('aria-label', isFolded ? item.label : undefined)
        .attr('title', isFolded ? item.label : undefined)
        .class(
          css(
            blockChromeWeb.buttonReset,
            blockChromeWeb.interactive,
            blockChromeWeb.hoverFill,
            web.navButton,
            isFolded && web.navButtonFolded,
            hasCurrent && isFolded && web.navButtonActive,
          ),
        )
        .on('click', BlockSidebarState.BlockSidebarMessage.ToggledGroup({ id: item.id }))
        .children(
          icon(h, { icon: item.icon, size: 16 }),
          isFolded
            ? ''
            : h.span
                .key('g')
                .class(css(web.navLabelText, web.brandRow))
                .children(
                  h.span.class(css(web.navLabelText, blockChromeWeb.truncate)).children(item.label),
                  icon(h, {
                    icon: ChevronDown,
                    size: 16,
                    className: css(!open && web.chevronRotated),
                  }),
                ),
        ),
      !isFolded && open
        ? h.ul
            .key('children')
            .class(css(web.navChildren))
            .children(item.children.map((c) => navLink(c, false, true)))
        : '',
    );
  };

  return h.nav
    .attr('aria-label', label)
    .class(css(web.navScroll))
    .children(
      h.div.class(css(web.navStack)).children(
        sections.map((s, si) =>
          h.div
            .key(`section-${si}`)
            .class(css(web.navSection))
            .children(
              s.label && !folded ? WebSidebar.sidebarGroupLabel(h).children(s.label) : '',
              h.ul
                .class(css(web.navList))
                .children(
                  s.items.map((i) =>
                    i.kind === 'group' ? navGroup(i, folded) : navLink(i, folded, false),
                  ),
                ),
            ),
        ),
      ),
    );
}
