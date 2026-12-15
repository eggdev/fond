import type {
  NavigationMenuItemSpec,
  NavigationMenuLinkOptions,
  NavigationMenuOptions,
  NavigationMenuParts,
  NavigationMenuSubOptions,
} from '@repo/design-system/ui/navigation-menu-options';
import * as NavigationMenuState from '@repo/design-system/ui/navigation-menu-state';
import { icon } from '@repo/design-system/ui/web/icon';
import * as NavigationMenuModel from '@repo/design-system/ui/web/internal/navigation-menu-model';
import type { NavigationMotion } from '@repo/design-system/ui/web/internal/navigation-menu-model';
import { navigationMenu } from '@repo/design-system/ui/web/internal/navigation-menu.stylex';
import * as NavigationParts from '@repo/design-system/ui/web/internal/navigation-parts';
import { navigationRoot } from '@repo/design-system/ui/web/internal/navigation-root';
import { a11y } from '@repo/design-system/ui/web/internal/visually-hidden';
import * as stylex from '@stylexjs/stylex';
import type { View } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { ChevronDown } from 'lucide';

type Anchor<M> = ReturnType<Html.H<M>['a']['attr']>;
type Content<M, R> = View.Content<M, R>;
export type WebNavigationMenuOptions<M, R> = NavigationMenuOptions<M, Anchor<M>, Content<M, R>>;
export type WebNavigationMenuSubOptions<M, R> = NavigationMenuSubOptions<
  M,
  Anchor<M>,
  Content<M, R>
>;
type Spec<M, R> = NavigationMenuItemSpec<M, Anchor<M>, Content<M, R>>;

const cls = (...styles: ReadonlyArray<stylex.StaticStyles | false | null | undefined>) =>
  stylex.props(...styles).className ?? '';
const motionStyle = {
  'from-end': navigationMenu.motionFromEnd,
  'from-start': navigationMenu.motionFromStart,
  'to-end': navigationMenu.motionToEnd,
  'to-start': navigationMenu.motionToStart,
} as const satisfies globalThis.Record<NavigationMotion, stylex.StaticStyles>;

const State = Html.component(NavigationMenuModel.navigationSpec).make({
  ...NavigationMenuModel.navigationState,
  parts: (p, raw) => {
    const model = NavigationMenuModel.effective(p.props, raw);
    const root = navigationRoot({
      value: model.value,
      delay: p.props.delay,
      skipDelay: p.props.skipDelay,
      isRoot: p.props.isRoot,
      controlled: p.props.value !== undefined,
      vertical: p.props.orientation === 'vertical',
      rtl: p.props.rtl,
      manual: p.props.manual,
      disableToggle: p.props.disableToggle,
    });
    const active = model.value || model.previous;
    return {
      ...model,
      baseId: p.id('navigation-menu'),
      root: p.part('nav', (b) => b.onMount(root)),
      subRoot: p.part('div', (b) => b.onMount(root)),
      viewport: p.part('div', (b) =>
        b.onMount(NavigationParts.navigationViewport({ present: model.value !== '', active })),
      ),
      content: p.part('div', (b, id: string, present: boolean) =>
        b.onMount(NavigationParts.navigationContent({ present, id })),
      ),
      indicator: p.part('div', (b) =>
        b.onMount(
          NavigationParts.navigationIndicator({
            present: model.value !== '',
            value: active,
            vertical: p.props.orientation === 'vertical',
          }),
        ),
      ),
    };
  },
});

/** A menu's own link, as `parts.link` draws it. */
function linkOf<M>(h: Html.H<M>, close: (() => void) | undefined, o: NavigationMenuLinkOptions<M>) {
  const link = h.a
    .attr('data-radix-collection-item', '')
    .attr('data-nm-link', '')
    .class(
      o.look === 'trigger'
        ? cls(navigationMenu.trigger, o.active === true && navigationMenu.lit)
        : '',
      o.className,
    );
  void close;
  const withHref = o.href === undefined ? link : link.attr('href', o.href);
  const active =
    o.active === true ? withHref.attr('data-active', '').attr('aria-current', 'page') : withHref;
  return o.onPress === undefined ? active : active.on('click', o.onPress);
}

/**
 * Draws a menu: the root with its list, viewport and indicator, or, for a sub
 * menu (`isRoot` false), its list with each panel in place.
 */
export function renderNavigationMenu<M, R>(
  h: Html.H<M>,
  options: WebNavigationMenuOptions<M, R> & WebNavigationMenuSubOptions<M, R>,
  isRoot: boolean,
  root?: NavigationMenuParts<M, Anchor<M>, Content<M, R>>,
): View.Child<M, R> {
  const vertical = options.orientation === 'vertical';
  const orientation = vertical ? 'vertical' : 'horizontal';
  const dir = options.dir ?? 'ltr';
  const { items } = options;
  return State(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      ...NavigationMenuState.navigationMenuProps(options),
      isRoot,
      skipDelay: 300,
    },
    onEmit: { ValueChanged: ({ value }) => options.onValueChange?.(value) },
    view: (parts) => {
      const { value, previous, baseId } = parts;
      const open = value !== '';
      const active = isRoot ? value || previous : value;
      const triggerId = (item: string) => `${baseId}-trigger-${item}`;
      const contentId = (item: string) => `${baseId}-content-${item}`;
      const menuParts: NavigationMenuParts<M, Anchor<M>, Content<M, R>> = {
        value,
        link: (o = {}) => linkOf(h, undefined, o),
        sub: (sub) => renderNavigationMenu(h, sub, false, root ?? menuParts),
      };
      const given = root ?? menuParts;

      // A panel in place, for as long as it is open or leaving.
      const panel = (item: Spec<M, R> & { readonly kind: 'panel' }) => {
        if (isRoot && !parts.viewportMounted) {
          return;
        }
        const isActive = item.value === active;
        if (!isActive && !parts.exiting.includes(item.value)) {
          return;
        }
        const motion = parts.motions.find((entry) => entry.id === item.value)?.motion ?? null;
        const element = h.div
          .attr('id', contentId(item.value))
          .attr('aria-labelledby', triggerId(item.value))
          .attr('data-motion', motion ?? undefined)
          .attr('data-state', item.value === value ? 'open' : 'closed')
          .attr('data-orientation', orientation)
          .attr('dir', dir)
          .attr('data-nm-content', item.value)
          .attr('data-nm-group', '')
          .class(
            cls(
              navigationMenu.content,
              isRoot && navigationMenu.contentOrigin,
              motion !== null && motionStyle[motion],
            ),
            item.className,
          )
          .key(`content-${item.value}`)
          .attr('style', isRoot && !open ? 'pointer-events:none' : undefined);
        return parts.content(element, item.value, isActive).children(item.content(given));
      };

      const listItems = items.map((item) => {
        if (item.kind === 'link') {
          return h.li
            .class(cls(vertical ? navigationMenu.itemVertical : navigationMenu.item))
            .key(`item-${item.value || 'link'}`)
            .children(item.content(given));
        }
        const isOpen = item.value === value;
        const trigger = h.button
          .attr('type', 'button')
          .attr('id', triggerId(item.value))
          .attr('data-state', isOpen ? 'open' : 'closed')
          .attr('aria-expanded', isOpen ? 'true' : 'false')
          .attr('aria-controls', isOpen ? contentId(item.value) : undefined)
          .attr('data-radix-collection-item', '')
          .attr('data-nm-trigger', item.value)
          .class(cls(navigationMenu.trigger, isOpen && navigationMenu.lit))
          .children(
            item.label,
            ' ',
            icon(h, {
              icon: ChevronDown,
              size: 12,
              className: cls(navigationMenu.chevron, isOpen && navigationMenu.chevronOpen),
            }),
          );
        const proxies =
          isOpen && (!isRoot || parts.viewportMounted)
            ? [
                h.span
                  .attr('aria-hidden', 'true')
                  .attr('tabindex', '0')
                  .class(cls(a11y.hidden))
                  .attr('data-nm-proxy', item.value)
                  .key(`proxy-${item.value}`),
                ...(isRoot
                  ? [h.span.attr('aria-owns', contentId(item.value)).key(`owns-${item.value}`)]
                  : []),
              ]
            : [];
        const inline = isRoot ? undefined : panel(item);
        return h.li
          .class(cls(vertical ? navigationMenu.itemVertical : navigationMenu.item))
          .key(`item-${item.value}`)
          .children(trigger, ...proxies, ...(inline === undefined ? [] : [inline]));
      });

      const contents = isRoot
        ? items.flatMap((item) => {
            const element = item.kind === 'panel' ? panel(item) : undefined;
            return element === undefined ? [] : [element];
          })
        : [];
      const { size } = parts;
      const viewportStyle = [
        open ? '' : 'pointer-events:none;',
        size === null
          ? ''
          : `--nm-viewport-width:${size.width}px;--nm-viewport-height:${size.height}px;`,
      ].join('');
      const list = h.ul
        .attr('data-orientation', orientation)
        .class(
          cls(navigationMenu.list, vertical && navigationMenu.listVertical),
          options.listClassName,
        )
        .children(...listItems);
      const track = h.div.class(cls(navigationMenu.track)).children(
        isRoot ? list.attr('dir', dir).attr('data-nm-group', '') : list,
        options.indicator === true && parts.indicatorMounted
          ? parts
              .indicator(
                h.div
                  .attr('aria-hidden', 'true')
                  .attr('data-state', open ? 'visible' : 'hidden')
                  .attr('data-orientation', orientation)
                  .class(
                    cls(
                      navigationMenu.indicator,
                      open ? navigationMenu.indicatorVisible : navigationMenu.indicatorHidden,
                    ),
                  )
                  .attr(
                    'style',
                    vertical ? 'position:absolute;top:0px' : 'position:absolute;left:0px',
                  )
                  .key('indicator'),
              )
              .children(h.div.class(cls(navigationMenu.arrow)))
          : '',
      );
      if (!isRoot) {
        return parts
          .subRoot(
            h.div
              .attr('data-orientation', orientation)
              .attr('data-nm-menu', '')
              .class(options.className),
          )
          .children(track);
      }
      return parts
        .root(
          h.nav
            .attr('aria-label', 'Main')
            .attr('data-orientation', orientation)
            .attr('dir', dir)
            .attr('data-nm-root', '')
            .attr('data-nm-menu', '')
            .class(cls(navigationMenu.root), options.className),
        )
        .children(
          track,
          h.div.class(cls(navigationMenu.viewportBox)).children(
            parts.viewportMounted
              ? parts
                  .viewport(
                    h.div
                      .attr('data-state', open ? 'open' : 'closed')
                      .attr('data-orientation', orientation)
                      .attr('data-nm-viewport', '')
                      .class(
                        cls(
                          navigationMenu.viewport,
                          open ? navigationMenu.viewportOpen : navigationMenu.viewportClosed,
                        ),
                        options.viewportClassName,
                      )
                      .attr('style', viewportStyle === '' ? undefined : viewportStyle)
                      .key('viewport'),
                  )
                  .children(...contents)
              : '',
          ),
        );
    },
  });
}
