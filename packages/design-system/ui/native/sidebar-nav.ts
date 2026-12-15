import { Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import { icon as uiIcon } from '@repo/design-system/ui/native/icon';
import { accentTint } from '@repo/design-system/ui/native/internal/accent-tint';
import { sidebarNav as styles } from '@repo/design-system/ui/native/styles/sidebar-nav';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import type { IconShape } from '@repo/design-system/ui/options';
import { sidebarNavIcons } from '@repo/design-system/ui/sidebar-nav-icons';
import type { SidebarNavOptions } from '@repo/design-system/ui/sidebar-nav-options';
import * as SidebarNavState from '@repo/design-system/ui/sidebar-nav-state';

const Control = Native.component({
  ...SidebarNavState.sidebarNavSpec,
  reads: Theme.nativeThemeReads,
}).make({
  ...SidebarNavState.sidebarNavState,
  view: (h, model) => {
    const s = styles(h.reads.theme);
    const activeBackground = accentTint(h.reads.theme.accent);
    const { active, query } = SidebarNavState.sidebarNavCurrent(h.props, model);
    const glyph = (
      icon: ReadonlyArray<IconShape>,
      size: number,
      strokeWidth: number,
      color: string,
    ) => uiIcon(h, { icon, size, strokeWidth, color });
    const button = (label: string, onPress?: typeof SidebarNavState.sidebarNavMessage.Type) =>
      (onPress === undefined ? Pressable(h, {}) : Pressable(h, { onPress }))
        .prop('accessible', true)
        .prop('accessibilityRole', 'button')
        .prop('accessibilityLabel', label);
    return h.view
      .prop('role', 'navigation')
      .prop('accessibilityLabel', h.props.navLabel)
      .style({ ...s.root.view, ...s.root.text })
      .children(
        (h.props.switchable
          ? button(
              h.props.detail ? `${h.props.workspace}, ${h.props.detail}` : h.props.workspace,
              SidebarNavState.sidebarNavMessage.PressedWorkspace(),
            )
          : h.view.prop('accessibilityRole', 'header')
        )
          .style({ ...s.workspace.view, ...s.workspace.text })
          .children(
            h.view
              .style(s.avatar.view)
              .children(h.text.style(s.avatar.text).children(h.props.workspace.charAt(0))),
            h.view
              .style(s.workspaceText.view)
              .children(
                h.text.style(s.workspaceName.text).children(h.props.workspace),
                Boolean(h.props.detail) &&
                  h.text.style(s.workspaceDetail.text).children(h.props.detail),
              ),
            h.props.switchable &&
              h.view
                .style(s.glyph.view)
                .children(glyph(sidebarNavIcons.chevrons, 12, 2, s.glyph.text.color)),
          ),
        h.view.style({ ...s.search.view, ...s.search.text }).children(
          h.view
            .style(s.glyph.view)
            .children(glyph(sidebarNavIcons.search, 12, 2, s.glyph.text.color)),
          h.input
            .prop('placeholder', h.props.searchLabel)
            .prop('placeholderTextColor', s.searchInput.placeholderTextColor)
            .prop('accessibilityLabel', h.props.searchLabel)
            .style({ ...s.searchInput.view, ...s.searchInput.text })
            .value(query)
            .on('input', ({ value }) => SidebarNavState.sidebarNavMessage.Typed({ query: value })),
        ),
        h.props.actionLabel !== undefined &&
          button(h.props.actionLabel, SidebarNavState.sidebarNavMessage.PressedAction())
            .style({ ...s.action.view, ...s.action.text })
            .children(
              h.text
                .style({ ...s.action.text, ...s.actionLabel.text })
                .children(h.props.actionLabel),
              h.view
                .style(s.actionPlus.view)
                .children(glyph(sidebarNavIcons.plus, 9, 3, s.actionPlus.text.color)),
            ),
        h.view
          .prop('accessibilityRole', 'list')
          .style(s.list.view)
          .children(
            h.props.sections.map((section) =>
              h.view
                .key(section.label)
                .style(s.section.view)
                .children(
                  h.text.style(s.sectionLabel.text).children(section.label),
                  h.view.style(s.items.view).children(
                    section.items.map((item) => {
                      const current = item.key === active;
                      const itemStyle = current ? s.itemLabelActive : s.itemLabelIdle;
                      const glyphStyle = current ? s.itemGlyphActive : s.itemGlyphIdle;
                      const entry = button(
                        item.label,
                        SidebarNavState.sidebarNavMessage.Chose({ key: item.key }),
                      )
                        .prop('accessibilityRole', item.href === undefined ? 'button' : 'link')
                        .prop('accessibilityState', { selected: current })
                        .style({
                          ...s.item.view,
                          ...s.entryButton.view,
                          ...(current ? { backgroundColor: activeBackground } : {}),
                        })
                        .children(
                          h.view
                            .style({ ...s.itemGlyph.view, ...glyphStyle.view })
                            .children(glyph(item.icon, 13, 1.8, glyphStyle.text.color)),
                          h.text
                            .style({ ...s.itemLabel.text, ...itemStyle.text, ...itemStyle.view })
                            .children(item.label),
                          item.count !== undefined &&
                            h.text
                              .key(`badge-${item.count}`)
                              .style({
                                ...s.badge.view,
                                ...s.badge.text,
                                ...(current
                                  ? s.badgeActive.view
                                  : { backgroundColor: activeBackground }),
                                ...(current ? s.badgeActive.text : s.badgeIdle.text),
                              })
                              .children(new Intl.NumberFormat().format(item.count)),
                        );
                      // The quick-add sits beside the item, never inside its button, and shows on
                      // the current item only, since a finger does not hover.
                      return h.view
                        .key(item.key)
                        .style(s.entry.view)
                        .children(
                          entry,
                          item.addLabel !== undefined &&
                            current &&
                            button(
                              item.addLabel,
                              SidebarNavState.sidebarNavMessage.Added({ key: item.key }),
                            )
                              .style({ ...s.plus.view, ...s.plusShown.view })
                              .children(glyph(sidebarNavIcons.plus, 10, 2.5, s.plus.text.color)),
                        );
                    }),
                  ),
                ),
            ),
          ),
      );
  },
});

/** A compact app navigation: the workspace switcher, a quick search, one primary action and the sections of destinations. */
export function sidebarNav<M>(h: ThemedH<M>, options: SidebarNavOptions<M>) {
  return Control(h, SidebarNavState.sidebarNavBindings(options));
}
