import type { IxScrollSpyOptions } from '@repo/design-system/ui/ix-scroll-spy-options';
import * as IxScrollSpyState from '@repo/design-system/ui/ix-scroll-spy-state';
import { ixScrollSpy as ixScrollSpyStyles } from '@repo/design-system/ui/styles/ix-scroll-spy';
import * as IxScrollSpyMounts from '@repo/design-system/ui/web/internal/ix-scroll-spy-mounts';
import { ixScrollWeb } from '@repo/design-system/ui/web/internal/ix-scroll.stylex';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';

const IxScrollSpyControl = Html.component(IxScrollSpyState.ixScrollSpySpec).make({
  init: ($) => ({
    activeId: $.props.activeId ?? $.props.sections[0]?.id ?? '',
    announce: '',
    seq: 0,
  }),
  update: {
    Started: ($) => {
      const activeId = IxScrollSpyState.currentIxScrollSpyActiveId($.props, $.model);
      return activeId === ''
        ? $.model
        : $.emit(IxScrollSpyState.ixScrollSpyEvents.Changed({ id: activeId }));
    },
    Selected: ($, { id }) => {
      const current = IxScrollSpyState.currentIxScrollSpyActiveId($.props, $.model);
      if (id === current) {
        return $.model;
      }
      const label = IxScrollSpyState.findIxScrollSpyLabel($.props.sections, id);
      const next =
        $.props.activeId === undefined
          ? $.evolve({ activeId: id, announce: label, seq: (n: number) => n + 1 })
          : $.evolve({ announce: label, seq: (n: number) => n + 1 });
      return next.emit(IxScrollSpyState.ixScrollSpyEvents.Changed({ id }));
    },
    Active: ($, { id }) => {
      const current = IxScrollSpyState.currentIxScrollSpyActiveId($.props, $.model);
      if (id === current) {
        return $.model;
      }
      const label = IxScrollSpyState.findIxScrollSpyLabel($.props.sections, id);
      const next =
        $.props.activeId === undefined
          ? $.evolve({ activeId: id, announce: label, seq: (n: number) => n + 1 })
          : $.evolve({ announce: label, seq: (n: number) => n + 1 });
      return next.emit(IxScrollSpyState.ixScrollSpyEvents.Changed({ id }));
    },
    Announced: ($, { token }) => {
      if (token !== String($.model.seq)) {
        return $.model;
      }
      const activeId = IxScrollSpyState.currentIxScrollSpyActiveId($.props, $.model);
      return $.evolve({
        announce: IxScrollSpyState.findIxScrollSpyLabel($.props.sections, activeId),
      });
    },
  },
  parts: (p, model) => {
    const activeId = IxScrollSpyState.currentIxScrollSpyActiveId(p.props, model);
    return {
      activeId,
      announce: model.announce,
      activeIndex: p.props.sections.findIndex((section) => section.id === activeId),
      nav: p.part('nav', (nav) =>
        nav.onMount(
          IxScrollSpyMounts.watchScrollSpy({
            ids: p.props.sections.map((section) => section.id),
            offset: p.props.offset,
            rootId: p.props.rootId,
          }),
        ),
      ),
      list: p.part('ol', (list, index: number) =>
        list.onMount(IxScrollSpyMounts.keepChipInView({ index })),
      ),
      link: p.part('a', (anchor, id: string) =>
        anchor.on('click', IxScrollSpyState.ixScrollSpyMessage.Selected({ id }), {
          preventDefault: true,
        }),
      ),
    };
  },
});

export function ixScrollSpy<M>(h: Html.H<M>, options: IxScrollSpyOptions<M>) {
  return IxScrollSpyControl(h, {
    key: options.key,
    props: {
      sections: options.sections.map((section) => ({ id: section.id, label: section.label })),
      ...(options.activeId === undefined ? {} : { activeId: options.activeId }),
      offset: options.offset ?? 96,
      rootId: options.rootId ?? '',
      label: options.label ?? 'On this page',
    },
    onEmit: {
      Changed: ({ id }) => options.onChange?.(id),
    },
    view: (parts) =>
      parts
        .nav(
          h.nav
            .attr('aria-label', options.label ?? 'On this page')
            .class(stylex.props(ixScrollSpyStyles.nav).className, options.className),
        )
        .children(
          h.div.class(stylex.props(ixScrollSpyStyles.track).className).children(
            parts
              .list(
                h.ol.class(stylex.props(ixScrollSpyStyles.list, ixScrollWeb.spyList).className),
                parts.activeIndex,
              )
              .children(
                options.sections.map((section) => {
                  const active = section.id === parts.activeId;
                  return h.li
                    .key(section.id)
                    .class(stylex.props(ixScrollSpyStyles.item).className)
                    .children(
                      active &&
                        h.span
                          .key('thumb')
                          .attr('aria-hidden', 'true')
                          .class(
                            stylex.props(ixScrollSpyStyles.thumb, ixScrollWeb.spyThumb).className,
                          ),
                      parts
                        .link(
                          h.a
                            .key('link')
                            .attrs({
                              href: `#${section.id}`,
                              'aria-current': active ? 'location' : undefined,
                            })
                            .class(
                              stylex.props(
                                ixScrollSpyStyles.link,
                                ixScrollWeb.spyLink,
                                active && ixScrollWeb.spyLinkActive,
                              ).className,
                            ),
                          section.id,
                        )
                        .children(
                          h.span.class(stylex.props(ixScrollWeb.spyLabelStack).className).children(
                            h.span
                              .key('widest')
                              .attr('aria-hidden', 'true')
                              .class(
                                stylex.props(ixScrollSpyStyles.label, ixScrollWeb.spyLabelWidest)
                                  .className,
                              )
                              .children(section.label),
                            h.span
                              .key('label')
                              .class(
                                stylex.props(
                                  active ? ixScrollSpyStyles.labelActive : ixScrollSpyStyles.label,
                                  ixScrollWeb.spyLabelText,
                                ).className,
                              )
                              .children(section.label),
                          ),
                        ),
                    );
                }),
              ),
          ),
          h.p
            .attr('aria-live', 'polite')
            .class(stylex.props(ixScrollWeb.srOnly).className)
            .children(parts.announce),
        ),
  });
}
