import * as Native from '@effect/ui-native/Native';
import * as GalleryNavigation from '@repo/application/ui/gallery-navigation';
import type { NavigationEntry } from '@repo/application/ui/gallery-navigation';
import { button } from '@repo/design-system/ui/native/button';
import { megaMenu } from '@repo/design-system/ui/native/mega-menu';
import { navigationMenu } from '@repo/design-system/ui/native/navigation-menu';
import { navigationMenuSheet } from '@repo/design-system/ui/native/styles/navigation-menu-sheet';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import * as NavigationMenuNodes from '@repo/design-system/ui/navigation-menu-nodes';
import type {
  NavigationMenuItemSpec,
  NavigationMenuParts,
} from '@repo/design-system/ui/navigation-menu-options';

type Box<M> = ReturnType<ThemedH<M>['view']['attr']>;
type Content<M> = Native.NoTextInput<M>;
type Parts<M> = NavigationMenuParts<M, Box<M>, Content<M>>;
type Item<M> = NavigationMenuItemSpec<M, Box<M>, Content<M>>;

/** The rows and links the demos draw in their panels, in the menu's native look. */
function demoParts<M>(h: ThemedH<M>) {
  const sheet = navigationMenuSheet(h.reads.theme);
  /** A panel row: its title over a two-line description. */
  const row = (parts: Parts<M>, [title, href, description]: NavigationEntry) =>
    parts
      .link({ href })
      .key(title)
      .style(sheet.item.view)
      .children(
        h.text.style(sheet.itemTitle.text).children(title),
        h.text.style(sheet.itemText.text).prop('numberOfLines', 2).children(description),
      );
  /** A panel of rows. */
  const list =
    (entries: ReadonlyArray<NavigationEntry>, tight = false) =>
    (parts: Parts<M>) =>
      h.view
        .style({ ...sheet.panel.view, ...(tight && sheet.panelTight.view) })
        .children(entries.map((entry) => row(parts, entry)));
  /** A link in the bar, drawn like a trigger. */
  const barLink = (value: string, label: string, href: string): Item<M> =>
    NavigationMenuNodes.navigationLink(value, (parts: Parts<M>) =>
      parts
        .link({ href, look: 'trigger' })
        .children(h.text.style(sheet.trigger.text).children(label)),
    );
  /** Overview, Guides and a Pricing link: the right-to-left and vertical menus. */
  const triple = (): ReadonlyArray<Item<M>> => [
    NavigationMenuNodes.navigationPanel(
      'overview',
      'Overview',
      list(GalleryNavigation.navigationGuides, true),
    ),
    NavigationMenuNodes.navigationPanel(
      'guides',
      'Guides',
      list(GalleryNavigation.navigationReference, true),
    ),
    barLink('pricing', 'Pricing', '#pricing'),
  ];
  return { sheet, row, list, barLink, triple };
}

const setNavigationValue = (value: string) =>
  GalleryNavigation.NavigationVariantsMessage.SetValue({ value });

function navigationDemo<M>(h: ThemedH<M>) {
  const { sheet, row, list, barLink } = demoParts(h);
  const featured = (parts: Parts<M>) =>
    parts
      .link({ href: GalleryNavigation.navigationFeatured.href })
      .key('featured')
      .style(sheet.featured.view)
      .children(
        h.text.style(sheet.featuredTitle.text).children(GalleryNavigation.navigationFeatured.title),
        h.text
          .style(sheet.featuredText.text)
          .children(GalleryNavigation.navigationFeatured.description),
      );
  return navigationMenu(h, {
    key: 'main',
    indicator: true,
    items: [
      NavigationMenuNodes.navigationPanel('getting-started', 'Getting started', (parts: Parts<M>) =>
        h.view.style(sheet.panel.view).children(
          featured(parts),
          GalleryNavigation.navigationIntro.map((entry) => row(parts, entry)),
        ),
      ),
      NavigationMenuNodes.navigationPanel(
        'components',
        'Components',
        list(GalleryNavigation.navigationComponents),
      ),
      barLink('documentation', 'Documentation', '#documentation'),
    ],
  });
}

const VariantsDemo = Native.component({
  ...GalleryNavigation.navigationVariantsSpec,
  reads: Theme.nativeThemeReads,
}).make({
  ...GalleryNavigation.navigationVariantsState,
  view: (h, model) => {
    const { list, barLink, triple } = demoParts(h);
    const muted = { color: h.reads.theme.fgMuted, fontSize: 14, lineHeight: 20 } as const;
    const outline = (label: string, value: string) =>
      button(h, { variant: 'outline', size: 'sm', label, onPress: setNavigationValue(value) });
    return h.view.style({ gap: 32 }).children(
      h.view
        .key('controlled')
        .style({ gap: 12 })
        .children(
          h.view
            .style({ flexDirection: 'row', flexWrap: 'wrap', gap: 8 })
            .children(
              outline('Open guides', 'guides'),
              outline('Open reference', 'reference'),
              outline('Close', ''),
            ),
          h.text.style(muted).children(GalleryNavigation.controlledLabel(model.value)),
          navigationMenu(h, {
            key: 'ctl',
            value: model.value,
            onValueChange: setNavigationValue,
            items: [
              NavigationMenuNodes.navigationPanel(
                'guides',
                'Guides',
                list(GalleryNavigation.navigationGuides, true),
              ),
              NavigationMenuNodes.navigationPanel(
                'reference',
                'Reference',
                list(GalleryNavigation.navigationReference, true),
              ),
              barLink('blog', 'Blog', '#blog'),
            ],
          }),
        ),
      h.view.key('sub').children(
        navigationMenu(h, {
          key: 'sub-root',
          items: [
            NavigationMenuNodes.navigationPanel(
              'products',
              'Products',
              (parts: Parts<typeof GalleryNavigation.NavigationVariantsMessage.Type>) =>
                h.view.style({ padding: 12 }).children(
                  parts.sub({
                    key: 'products-sub',
                    defaultValue: 'hardware',
                    orientation: 'vertical',
                    items: [
                      NavigationMenuNodes.navigationPanel(
                        'hardware',
                        'Hardware',
                        list(GalleryNavigation.navigationHardware, true),
                      ),
                      NavigationMenuNodes.navigationPanel(
                        'software',
                        'Software',
                        list(GalleryNavigation.navigationSoftware, true),
                      ),
                    ],
                  }),
                ),
            ),
            barLink('pricing', 'Pricing', '#pricing'),
          ],
        }),
      ),
      h.view
        .key('rtl')
        .children(navigationMenu(h, { key: 'rtl-root', dir: 'rtl', items: triple() })),
      h.view.key('vertical').children(
        navigationMenu(h, {
          key: 'vertical-root',
          orientation: 'vertical',
          indicator: true,
          items: triple(),
        }),
      ),
    );
  },
});

export function galleryNavigation<M>(h: ThemedH<M>) {
  return {
    'navigation-menu': () => navigationDemo(h),
    'navigation-menu-variants': () => VariantsDemo(h, { key: 'gallery-navigation-variants' }),
    'mega-menu': () =>
      megaMenu(h, { key: 'gallery-mega-menu', items: GalleryNavigation.megaMenuItems }),
  };
}
