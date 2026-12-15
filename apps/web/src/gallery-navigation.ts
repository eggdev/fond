import * as GalleryNavigation from '@repo/application/ui/gallery-navigation';
import type { NavigationEntry } from '@repo/application/ui/gallery-navigation';
import * as NavigationMenuNodes from '@repo/design-system/ui/navigation-menu-nodes';
import type { NavigationMenuParts } from '@repo/design-system/ui/navigation-menu-options';
import { button } from '@repo/design-system/ui/web/button';
import { megaMenu } from '@repo/design-system/ui/web/mega-menu';
import { navigationMenu } from '@repo/design-system/ui/web/navigation-menu';
import * as stylex from '@stylexjs/stylex';
import type { View } from 'effect/ui';
import { Html } from 'effect/ui/html';

import { navigationDemo } from '@/src/gallery-navigation-styles';

const cls = (...styles: ReadonlyArray<stylex.StaticStyles | false | null | undefined>) =>
  stylex.props(...styles).className ?? '';

type Anchor<M> = ReturnType<Html.H<M>['a']['attr']>;
type Content<M> = View.Content<M, never>;
type Parts<M> = NavigationMenuParts<M, Anchor<M>, Content<M>>;

const listItem = <M>(h: Html.H<M>, parts: Parts<M>, [title, href, description]: NavigationEntry) =>
  h.li
    .key(title)
    .children(
      parts
        .link({ href, className: cls(navigationDemo.link) })
        .children(
          h.div.class(cls(navigationDemo.title)).children(title),
          h.p.class(cls(navigationDemo.description)).children(description),
        ),
    );

const panel = <M>(h: Html.H<M>, parts: Parts<M>, items: ReadonlyArray<NavigationEntry>) =>
  h.ul
    .class(cls(navigationDemo.narrow))
    .children(...items.map((entry) => listItem(h, parts, entry)));

const flyout = <M>(h: Html.H<M>, parts: Parts<M>, items: ReadonlyArray<NavigationEntry>) =>
  h.ul
    .class(cls(navigationDemo.flyoutList))
    .children(...items.map((entry) => listItem(h, parts, entry)));

const triggerLink = <M>(value: string, label: string) =>
  NavigationMenuNodes.navigationLink<M, Anchor<M>, Content<M>>(value, (parts) =>
    parts.link({ href: `#${value}`, look: 'trigger' }).children(label),
  );

const featured = <M>(h: Html.H<M>, parts: Parts<M>) =>
  h.li
    .key('featured')
    .class(cls(navigationDemo.featuredCell))
    .children(
      parts
        .link({
          href: GalleryNavigation.navigationFeatured.href,
          className: cls(navigationDemo.featured),
        })
        .children(
          h.div
            .class(cls(navigationDemo.featuredTitle))
            .children(GalleryNavigation.navigationFeatured.title),
          h.p
            .class(cls(navigationDemo.featuredText))
            .children(GalleryNavigation.navigationFeatured.description),
        ),
    );

const main = <M>(h: Html.H<M>) =>
  h.div.class(cls(navigationDemo.tall)).children(
    navigationMenu(h, {
      key: 'main',
      indicator: true,
      items: [
        NavigationMenuNodes.navigationPanel<M, Anchor<M>, Content<M>>(
          'getting-started',
          'Getting started',
          (parts) =>
            h.ul
              .class(cls(navigationDemo.gettingStarted))
              .children(
                featured(h, parts),
                ...GalleryNavigation.navigationIntro.map((entry) => listItem(h, parts, entry)),
              ),
        ),
        NavigationMenuNodes.navigationPanel<M, Anchor<M>, Content<M>>(
          'components',
          'Components',
          (parts) =>
            h.ul
              .class(cls(navigationDemo.components))
              .children(
                ...GalleryNavigation.navigationComponents.map((entry) => listItem(h, parts, entry)),
              ),
        ),
        triggerLink('documentation', 'Documentation'),
      ],
    }),
  );

const controlled = <M>(h: Html.H<M>, value: string, set: (next: string) => M) =>
  h.div
    .key('controlled')
    .class(cls(navigationDemo.controlled))
    .children(
      h.div.class(cls(navigationDemo.buttons)).children(
        button(h, { variant: 'outline', size: 'sm', label: 'Open guides', onPress: set('guides') }),
        button(h, {
          variant: 'outline',
          size: 'sm',
          label: 'Open reference',
          onPress: set('reference'),
        }),
        button(h, { variant: 'outline', size: 'sm', label: 'Close', onPress: set('') }),
      ),
      h.p.class(cls(navigationDemo.note)).children(GalleryNavigation.controlledLabel(value)),
      navigationMenu(h, {
        key: 'ctl',
        value,
        onValueChange: set,
        items: [
          NavigationMenuNodes.navigationPanel<M, Anchor<M>, Content<M>>(
            'guides',
            'Guides',
            (parts) => panel(h, parts, GalleryNavigation.navigationGuides),
          ),
          NavigationMenuNodes.navigationPanel<M, Anchor<M>, Content<M>>(
            'reference',
            'Reference',
            (parts) => panel(h, parts, GalleryNavigation.navigationReference),
          ),
          triggerLink('blog', 'Blog'),
        ],
      }),
    );

const subMenu = <M>(h: Html.H<M>) =>
  h.div
    .key('sub')
    .class(cls(navigationDemo.cell))
    .children(
      navigationMenu(h, {
        key: 'sub-root',
        items: [
          NavigationMenuNodes.navigationPanel<M, Anchor<M>, Content<M>>(
            'products',
            'Products',
            (parts) =>
              h.div.class(cls(navigationDemo.subBox)).children(
                parts.sub({
                  key: 'products-sub',
                  defaultValue: 'hardware',
                  orientation: 'vertical',
                  listClassName: cls(navigationDemo.subList),
                  items: [
                    NavigationMenuNodes.navigationPanel<M, Anchor<M>, Content<M>>(
                      'hardware',
                      'Hardware',
                      (sub) => flyout(h, sub, GalleryNavigation.navigationHardware),
                      { className: cls(navigationDemo.flyout) },
                    ),
                    NavigationMenuNodes.navigationPanel<M, Anchor<M>, Content<M>>(
                      'software',
                      'Software',
                      (sub) => flyout(h, sub, GalleryNavigation.navigationSoftware),
                      { className: cls(navigationDemo.flyout) },
                    ),
                  ],
                }),
              ),
          ),
          triggerLink('pricing', 'Pricing'),
        ],
      }),
    );

/** The right-to-left menu and the vertical one: the same three items. */
const direction = <M>(h: Html.H<M>, key: 'rtl' | 'vertical') =>
  h.div
    .key(key)
    .class(cls(navigationDemo.cell))
    .children(
      navigationMenu(h, {
        key: `${key}-root`,
        ...(key === 'rtl'
          ? { dir: 'rtl' as const }
          : { orientation: 'vertical' as const, indicator: true }),
        items: [
          NavigationMenuNodes.navigationPanel<M, Anchor<M>, Content<M>>(
            'overview',
            'Overview',
            (parts) => panel(h, parts, GalleryNavigation.navigationGuides),
          ),
          NavigationMenuNodes.navigationPanel<M, Anchor<M>, Content<M>>(
            'guides',
            'Guides',
            (parts) => panel(h, parts, GalleryNavigation.navigationReference),
          ),
          triggerLink('pricing', 'Pricing'),
        ],
      }),
    );

const Variants = Html.component(GalleryNavigation.navigationVariantsSpec).make({
  ...GalleryNavigation.navigationVariantsState,
  view: (h, { value }) =>
    h.div.class(cls(navigationDemo.grid)).children(
      controlled(h, value, (next) =>
        GalleryNavigation.NavigationVariantsMessage.SetValue({ value: next }),
      ),
      subMenu(h),
      direction(h, 'rtl'),
      direction(h, 'vertical'),
    ),
});

export function galleryNavigation<M>(h: Html.H<M>) {
  return {
    'navigation-menu': () => main(h),
    'navigation-menu-variants': () => Variants(h, { key: 'gallery-navigation-variants' }),
    'mega-menu': () =>
      h.div
        .class(cls(navigationDemo.mega))
        .children(
          megaMenu(h, { key: 'gallery-mega-menu', items: GalleryNavigation.megaMenuItems }),
        ),
  };
}
