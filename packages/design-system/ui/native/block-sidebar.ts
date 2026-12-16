import { Modal, Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import * as BlockSidebarData from '@repo/design-system/ui/block-sidebar-data';
import type { SidebarGroupItem, SidebarLink } from '@repo/design-system/ui/block-sidebar-data';
import type { BlockSidebarOptions } from '@repo/design-system/ui/block-sidebar-options';
import * as BlockSidebarState from '@repo/design-system/ui/block-sidebar-state';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import { dropdownMenu } from '@repo/design-system/ui/native/dropdown-menu';
import { icon } from '@repo/design-system/ui/native/icon';
import { nativeColor } from '@repo/design-system/ui/native/internal/block-color';
import * as BlockSidebarPages from '@repo/design-system/ui/native/internal/block-sidebar-pages';
import { blockChrome } from '@repo/design-system/ui/native/styles/block-chrome';
import { tabs } from '@repo/design-system/ui/native/tabs';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { ChevronDown, Menu, PanelLeft, X } from 'lucide';

const sp = NativeTokens.nativeMetrics.spacing;

const Control = Native.component({
  ...BlockSidebarState.blockSidebarSpec,
  reads: Theme.nativeThemeReads,
}).make({
  ...BlockSidebarState.blockSidebarState,
  view: (h, model) => {
    const { theme } = h.reads;
    const chrome = blockChrome(theme);
    const { layout, meta, sections, current, clinic, crumbs, brandTitle } =
      BlockSidebarState.blockSidebarView(model);
    const clinicName = clinic?.name ?? 'Harbour Street';

    const navLink = (item: SidebarLink, sub: boolean) => {
      const on = item.id === current;
      return Pressable(h, {
        onPress: BlockSidebarState.BlockSidebarMessage.Picked({ id: item.id }),
        props: { pressedStyle: { opacity: 0.85 } },
      })
        .key(item.id)
        .prop('accessible', true)
        .prop('accessibilityRole', 'button')
        .prop('accessibilityLabel', item.label)
        .prop('accessibilityState', { selected: on })
        .style({
          flexDirection: 'row',
          alignItems: 'center',
          gap: sp * 2,
          height: sub ? sp * 8 : sp * 9,
          paddingHorizontal: sp * 3,
          borderRadius: sp * 2,
          backgroundColor: on ? theme.press : 'transparent',
        })
        .children(
          item.icon && icon(h, { icon: item.icon, size: 16, color: on ? theme.fg : theme.fgMuted }),
          h.text
            .prop('numberOfLines', 1)
            .style({
              flex: 1,
              fontFamily: NativeTokens.nativeMetrics.fontFamily,
              fontSize: sp * 3.5,
              fontWeight: sub ? '400' : '500',
              color: on ? theme.fg : theme.fgMuted,
            })
            .children(item.label),
          Boolean(item.badge) &&
            h.view
              .style({
                borderRadius: NativeTokens.nativeMetrics.radiusPill,
                backgroundColor: theme.press,
                paddingHorizontal: sp * 1.5,
              })
              .children(
                h.text
                  .style({
                    fontFamily: NativeTokens.nativeMetrics.fontFamily,
                    fontSize: sp * 3,
                    color: theme.fgMuted,
                    fontVariant: ['tabular-nums'],
                  })
                  .children(item.badge),
              ),
        );
    };

    const navGroup = (item: SidebarGroupItem) => {
      const open = model.open.includes(item.id);
      return h.view
        .key(item.id)
        .style({ gap: sp * 0.5 })
        .children(
          Pressable(h, {
            onPress: BlockSidebarState.BlockSidebarMessage.ToggledGroup({ id: item.id }),
            props: { pressedStyle: { opacity: 0.85 } },
          })
            .prop('accessible', true)
            .prop('accessibilityRole', 'button')
            .prop('accessibilityLabel', item.label)
            .prop('accessibilityState', { expanded: open })
            .style({
              flexDirection: 'row',
              alignItems: 'center',
              gap: sp * 2,
              height: sp * 9,
              paddingHorizontal: sp * 3,
              borderRadius: sp * 2,
            })
            .children(
              icon(h, { icon: item.icon, size: 16, color: theme.fgMuted }),
              h.text
                .prop('numberOfLines', 1)
                .style({
                  flex: 1,
                  fontFamily: NativeTokens.nativeMetrics.fontFamily,
                  fontSize: sp * 3.5,
                  fontWeight: '500',
                  color: theme.fgMuted,
                })
                .children(item.label),
              icon(h, { icon: ChevronDown, size: 16, color: theme.fgMuted }),
            ),
          open &&
            h.view
              .style({
                marginLeft: sp * 4.5,
                paddingLeft: sp * 2,
                borderLeftWidth: 1,
                borderStyle: 'solid',
                borderLeftColor: theme.line,
                gap: sp * 0.5,
              })
              .children(item.children.map((c) => navLink(c, true))),
        );
    };

    const navList = h.view.style({ padding: sp * 3, gap: sp * 4 }).children(
      layout === 'workspace'
        ? dropdownMenu(h, {
            key: 'clinic-switcher',
            trigger: { label: clinicName, variant: 'ghost' },
            nodes: [
              {
                kind: 'radioGroup',
                value: model.clinic,
                onValueChange: (id: string) =>
                  BlockSidebarState.BlockSidebarMessage.PickedClinic({ id }),
                nodes: BlockSidebarData.CLINICS.map((c) => ({
                  kind: 'radio',
                  value: c.id,
                  label: c.name,
                  disabled: false,
                  className: undefined,
                })),
              },
            ],
          })
        : h.view.style({ flexDirection: 'row', alignItems: 'center', gap: sp * 2.5 }).children(
            h.view
              .style({
                width: sp * 7,
                height: sp * 7,
                borderRadius: sp * 2,
                borderWidth: 2,
                borderStyle: 'solid',
                borderColor: nativeColor(BlockSidebarData.SIDEBAR_HUE_RING.green),
                alignItems: 'center',
                justifyContent: 'center',
              })
              .children(
                h.text
                  .style({
                    fontFamily: NativeTokens.nativeMetrics.fontFamily,
                    fontSize: sp * 3,
                    fontWeight: '600',
                    color: theme.fg,
                  })
                  .children('F'),
              ),
            h.text
              .style({
                fontFamily: NativeTokens.nativeMetrics.fontFamily,
                fontSize: sp * 3.5,
                fontWeight: '600',
                color: theme.fg,
              })
              .children(brandTitle),
          ),
      ...sections.map((s, si) =>
        h.view
          .key(`section-${si}`)
          .style({ gap: sp * 0.5 })
          .children(
            Boolean(s.label) &&
              h.text
                .style({
                  fontFamily: NativeTokens.nativeMetrics.fontFamily,
                  fontSize: sp * 3,
                  fontWeight: '500',
                  color: theme.fgMuted,
                  paddingHorizontal: sp * 3,
                  paddingBottom: sp * 1,
                })
                .children(s.label),
            ...s.items.map((i) => (i.kind === 'group' ? navGroup(i) : navLink(i, false))),
          ),
      ),
    );

    const topBar = h.view
      .style({
        flexDirection: 'row',
        alignItems: 'center',
        gap: sp * 2,
        height: sp * 12,
        paddingHorizontal: sp * 3,
        borderBottomWidth: 1,
        borderStyle: 'solid',
        borderBottomColor: theme.line,
      })
      .children(
        Pressable(h, {
          onPress: BlockSidebarState.BlockSidebarMessage.ToggledSheet(),
          props: { pressedStyle: { opacity: 0.85 } },
        })
          .prop('accessible', true)
          .prop('accessibilityRole', 'button')
          .prop('accessibilityLabel', 'Open navigation')
          .prop('accessibilityState', { expanded: model.sheet })
          .style({
            width: sp * 8,
            height: sp * 8,
            alignItems: 'center',
            justifyContent: 'center',
          })
          .children(icon(h, { icon: Menu, size: 16, color: theme.fg })),
        Pressable(h, {
          onPress: BlockSidebarState.BlockSidebarMessage.ToggledFold(),
          props: { pressedStyle: { opacity: 0.85 } },
        })
          .prop('accessible', true)
          .prop('accessibilityRole', 'button')
          .prop('accessibilityLabel', model.folded ? 'Unfold sidebar' : 'Fold sidebar')
          .prop('accessibilityState', { selected: model.folded })
          .style({
            width: sp * 8,
            height: sp * 8,
            alignItems: 'center',
            justifyContent: 'center',
          })
          .children(icon(h, { icon: PanelLeft, size: 16, color: theme.fg })),
        h.text
          .prop('numberOfLines', 1)
          .style({
            flex: 1,
            fontFamily: NativeTokens.nativeMetrics.fontFamily,
            fontSize: sp * 3.5,
            fontWeight: '500',
            color: theme.fg,
          })
          .children(crumbs.join(' / ')),
      );

    let pageContent: ReturnType<typeof BlockSidebarPages.renderNativeSidebarMailPage>;
    if (layout === 'inbox') {
      pageContent = BlockSidebarPages.renderNativeSidebarMailPage(h, model, current);
    } else if (layout === 'docs') {
      pageContent = BlockSidebarPages.renderNativeSidebarDocsPage(h, model, current);
    } else {
      pageContent = BlockSidebarPages.renderNativeSidebarStatsPage(
        h,
        layout,
        sections,
        current,
        clinicName,
      );
    }

    const frame = h.view
      .style({
        borderRadius: sp * 3,
        borderWidth: 1,
        borderStyle: 'solid',
        borderColor: theme.line,
        overflow: 'hidden',
      })
      .children(topBar, pageContent);

    return h.view
      .key('sidebar-block')
      .prop('accessibilityLabel', 'Sidebars')
      .style(chrome.card.view)
      .children(
        h.view
          .style(chrome.header.view)
          .children(
            h.view
              .style(chrome.headerLead.view)
              .children(
                h.text
                  .prop('accessibilityRole', 'header')
                  .style(chrome.title.text)
                  .children('Sidebars'),
                h.text.style(chrome.subtitle.text).children(meta?.blurb ?? ''),
              ),
          ),
        tabs(h, {
          key: 'sidebar-layouts',
          value: layout,
          onSelect: (value) => BlockSidebarState.BlockSidebarMessage.SetLayout({ layout: value }),
          tabs: BlockSidebarData.LAYOUTS.map((l) => ({
            value: l.id,
            label: l.label,
            content: h.view.style({ padding: sp * 3 }).children(frame),
          })),
        }),
        model.sheet &&
          Modal(h, {
            transparent: true,
            onRequestClose: () => BlockSidebarState.BlockSidebarMessage.ClosedSheet(),
          }).children(
            h.view
              .style({
                flex: 1,
                backgroundColor: theme.scrim,
                justifyContent: 'flex-start',
              })
              .children(
                h.view
                  .prop('accessibilityLabel', `${brandTitle} navigation`)
                  .style({
                    width: '80%',
                    flex: 1,
                    backgroundColor: theme.surfaceRaised,
                    borderRightWidth: 1,
                    borderStyle: 'solid',
                    borderRightColor: theme.line,
                  })
                  .children(
                    h.view
                      .style({
                        flexDirection: 'row',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        height: sp * 12,
                        paddingHorizontal: sp * 4,
                        borderBottomWidth: 1,
                        borderStyle: 'solid',
                        borderBottomColor: theme.line,
                      })
                      .children(
                        h.text
                          .style({
                            fontFamily: NativeTokens.nativeMetrics.fontFamily,
                            fontSize: sp * 3.5,
                            fontWeight: '500',
                            color: theme.fg,
                          })
                          .children(brandTitle),
                        Pressable(h, {
                          onPress: BlockSidebarState.BlockSidebarMessage.ClosedSheet(),
                          props: { pressedStyle: { opacity: 0.85 } },
                        })
                          .prop('accessible', true)
                          .prop('accessibilityRole', 'button')
                          .prop('accessibilityLabel', 'Close navigation')
                          .children(icon(h, { icon: X, size: 16, color: theme.fg })),
                      ),
                    navList,
                  ),
              ),
          ),
      );
  },
});

export function blockSidebar<M>(h: ThemedH<M>, options: BlockSidebarOptions = {}) {
  return Control(h, { key: options.key, props: { className: options.className } });
}
