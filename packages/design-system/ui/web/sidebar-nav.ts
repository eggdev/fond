import type { IconShape } from '@repo/design-system/ui/options';
import { sidebarNavIcons } from '@repo/design-system/ui/sidebar-nav-icons';
import type { SidebarNavOptions } from '@repo/design-system/ui/sidebar-nav-options';
import * as SidebarNavState from '@repo/design-system/ui/sidebar-nav-state';
import { sidebarNav as s } from '@repo/design-system/ui/styles/sidebar-nav';
import { icon as uiIcon } from '@repo/design-system/ui/web/icon';
import { isPlainClick } from '@repo/design-system/ui/web/internal/plain-click';
import {
  sidebarNavAdd,
  sidebarNavMotion,
} from '@repo/design-system/ui/web/internal/sidebar-nav-motion.stylex';
import { sidebarNavPill } from '@repo/design-system/ui/web/internal/sidebar-nav-pill';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';

const Control = Html.component(SidebarNavState.sidebarNavSpec).make({
  ...SidebarNavState.sidebarNavState,
  view: (h, model) => {
    const {
      workspace,
      detail,
      switchable,
      className,
      sections,
      searchLabel,
      navLabel,
      actionLabel,
    } = h.props;
    const { hovered } = model;
    const { active, query } = SidebarNavState.sidebarNavCurrent(h.props, model);
    const glyph = (icon: ReadonlyArray<IconShape>, size: number, strokeWidth: number) =>
      uiIcon(h, { icon, size, strokeWidth });
    return h.nav
      .attr('aria-label', navLabel)
      .class(stylex.props(s.root).className, className)
      .children(
        (switchable
          ? h.button
              .attrs({
                type: 'button',
                'aria-label': detail ? `${workspace}, ${detail}` : workspace,
              })
              .on('click', SidebarNavState.sidebarNavMessage.PressedWorkspace())
          : h.div
        )
          .class(stylex.props(s.workspace).className)
          .children(
            h.span.class(stylex.props(s.avatar).className).children(workspace.charAt(0)),
            h.span
              .class(stylex.props(s.workspaceText).className)
              .children(
                h.span.class(stylex.props(s.workspaceName).className).children(workspace),
                detail && h.span.class(stylex.props(s.workspaceDetail).className).children(detail),
              ),
            switchable &&
              h.span
                .class(stylex.props(s.glyph).className)
                .children(glyph(sidebarNavIcons.chevrons, 12, 2)),
          ),
        h.label.class(stylex.props(s.search).className).children(
          h.span
            .class(stylex.props(s.glyph).className)
            .children(glyph(sidebarNavIcons.search, 12, 2)),
          h.input
            .value(query)
            .on('input', ({ value }) => SidebarNavState.sidebarNavMessage.Typed({ query: value }))
            .attrs({ type: 'search', placeholder: searchLabel, 'aria-label': searchLabel })
            .class(stylex.props(s.searchInput).className),
        ),
        actionLabel !== undefined &&
          h.button
            .attrs({ type: 'button' })
            .on('click', SidebarNavState.sidebarNavMessage.PressedAction())
            .class(stylex.props(s.action).className)
            .children(
              h.span.class(stylex.props(s.actionLabel).className).children(actionLabel),
              h.span
                .class(stylex.props(s.actionPlus).className)
                .children(glyph(sidebarNavIcons.plus, 9, 3)),
            ),
        h.div
          .class(stylex.props(s.list).className)
          .on('pointerleave', SidebarNavState.sidebarNavMessage.Hovered({ key: null }))
          .onMount(sidebarNavPill({ target: hovered ?? active }))
          .children(
            h.span
              .attrs({ 'aria-hidden': 'true' })
              .class(stylex.props(sidebarNavMotion.pill).className),
            sections.map((section) =>
              h.div
                .key(section.label)
                .class(stylex.props(s.section).className)
                .children(
                  h.div.class(stylex.props(s.sectionLabel).className).children(section.label),
                  h.div.class(stylex.props(s.items).className).children(
                    section.items.map((item) => {
                      const current = item.key === active;
                      const chose = SidebarNavState.sidebarNavMessage.Chose({ key: item.key });
                      // With an href the item is a link: a plain click stays in place, and a
                      // modified or middle click is the browser's, so it opens a new tab.
                      const target =
                        item.href === undefined
                          ? h.button.attrs({ type: 'button' }).on('click', chose)
                          : h.a
                              .attr('href', item.href)
                              .on('click', (click) => (isPlainClick(click) ? chose : undefined), {
                                preventDefault: true,
                              });
                      const button = target
                        .attrs({
                          'data-nav-key': item.key,
                          'aria-current': current ? 'page' : undefined,
                        })
                        .on(
                          'pointerenter',
                          SidebarNavState.sidebarNavMessage.Hovered({ key: item.key }),
                        )
                        .on('focus', SidebarNavState.sidebarNavMessage.Hovered({ key: item.key }))
                        .on('blur', SidebarNavState.sidebarNavMessage.Hovered({ key: null }))
                        .class(
                          stylex.props(
                            s.item,
                            s.entryButton,
                            item.addLabel !== undefined && sidebarNavAdd.room,
                          ).className,
                        )
                        .children(
                          h.span
                            .class(
                              stylex.props(
                                s.itemGlyph,
                                current ? s.itemGlyphActive : s.itemGlyphIdle,
                              ).className,
                            )
                            .children(glyph(item.icon, 13, 1.8)),
                          h.span
                            .class(
                              stylex.props(
                                s.itemLabel,
                                current ? s.itemLabelActive : s.itemLabelIdle,
                              ).className,
                            )
                            .children(item.label),
                          item.count !== undefined &&
                            h.span
                              .key(`badge-${item.count}`)
                              .class(
                                stylex.props(
                                  s.badge,
                                  current ? s.badgeActive : s.badgeIdle,
                                  sidebarNavMotion.pop,
                                ).className,
                              )
                              .children(new Intl.NumberFormat().format(item.count)),
                        );
                      return h.div
                        .key(item.key)
                        .class(stylex.props(s.entry).className)
                        .children(
                          button,
                          item.addLabel !== undefined &&
                            h.button
                              .attrs({ type: 'button', 'aria-label': item.addLabel })
                              .on(
                                'click',
                                SidebarNavState.sidebarNavMessage.Added({ key: item.key }),
                              )
                              .on(
                                'pointerenter',
                                SidebarNavState.sidebarNavMessage.Hovered({ key: item.key }),
                              )
                              .class(
                                stylex.props(
                                  s.plus,
                                  sidebarNavAdd.add,
                                  (current || hovered === item.key) && [
                                    s.plusShown,
                                    sidebarNavAdd.shown,
                                  ],
                                ).className,
                              )
                              .children(glyph(sidebarNavIcons.plus, 10, 2.5)),
                        );
                    }),
                  ),
                ),
            ),
          ),
      );
  },
});

/**
 * A compact app navigation: the workspace switcher, a quick search, one
 * primary action and the sections of destinations, with a pill that follows
 * the pointer.
 *
 * ```ts
 * SidebarNav(h, {
 *   workspace: { name: 'Creamery Ops', detail: 'Production workspace' },
 *   sections: model.sections,
 *   active: model.route,
 *   onNavigate: (key) => Message.Went({ key }),
 * });
 * ```
 */
export function sidebarNav<M>(h: Html.H<M>, options: SidebarNavOptions<M>) {
  return Control(h, SidebarNavState.sidebarNavBindings(options));
}
