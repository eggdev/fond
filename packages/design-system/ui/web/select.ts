import type {
  CompoundSelectOptions,
  SelectOptions,
  SelectParts,
} from '@repo/design-system/ui/select-options';
import * as SelectState from '@repo/design-system/ui/select-state';
import { field } from '@repo/design-system/ui/styles/field';
import { selectInput as s } from '@repo/design-system/ui/styles/select-input';
import { icon } from '@repo/design-system/ui/web/icon';
import { selectOpening } from '@repo/design-system/ui/web/internal/select-opening';
import { selectList } from '@repo/design-system/ui/web/internal/select.stylex';
import { label } from '@repo/design-system/ui/web/label';
import * as stylex from '@stylexjs/stylex';
import { constUndefined } from 'effect/Function';
import type { View } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { Select as Kit } from 'effect/ui/kit';

type Element<M, T extends 'div' | 'span' | 'button'> = ReturnType<Html.H<M>[T]['attr']>;
type Parts<M, R> = SelectParts<
  M,
  View.WithRequirements<Element<M, 'div'>, R>,
  View.WithRequirements<Element<M, 'span'>, R>,
  View.WithRequirements<Element<M, 'button'>, R>,
  R
>;
type Options<M, R> = CompoundSelectOptions<M, Parts<M, R>, View.Input<M, R>>;
const Control = Html.component(SelectState.selectSpec).make({
  ...SelectState.selectState,
  parts: (p, m) =>
    p.child(Kit, {
      props: {
        ...p.props,
        value: p.props.value ?? m.value,
        open: p.props.open ?? m.open,
        alignItemWithTrigger: false,
        side: p.props.side ?? 'bottom',
        align: p.props.align ?? 'start',
        sideOffset: p.props.sideOffset ?? 4,
        collisionPadding: p.props.collisionPadding ?? 10,
      },
      onEmit: {
        RequestedOpen: () => SelectState.SelectMessage.SetOpen({ open: true }),
        RequestedClose: () => SelectState.SelectMessage.SetOpen({ open: false }),
        Picked: ({ value }) =>
          typeof value === 'string' ? SelectState.SelectMessage.Pick({ value }) : undefined,
        Settled: constUndefined,
      },
      parts: (kit) => kit,
    }),
});
function compound<M, R>(h: Html.H<M>, options: Options<M, R>) {
  const items = new Map(options.items.map((item) => [item.value, item]));
  return Control(h, {
    ...SelectState.selectBindings(options),
    view: (p) => {
      const state = p.open ? 'open' : 'closed';
      return h.div.class(stylex.props(s.scope).className).children(
        options.view({
          open: p.open,
          selected: typeof p.selected === 'string' ? p.selected : null,
          trigger: (o = {}, ...children) =>
            p
              .trigger(h.button.attrs({ id: options.id, type: 'button', ...o.attrs }))
              .attr('data-state', state)
              .class(
                stylex.props(
                  s.trigger,
                  o.size === 'sm' && s.small,
                  options.disabled && s.nativeDisabled,
                ).className,
                o.className,
              )
              .children(
                ...children,
                p
                  .icon(h.span.class(stylex.props(s.chevron).className))
                  .children(icon(h, { icon: SelectState.selectChevron, size: 16 })),
              ),
          value: () => p.value(h.span.class(stylex.props(s.value).className)),
          content: (o = {}, ...children) =>
            p.mounted
              ? h.div
                  .class(stylex.props(s.scope).className)
                  .onMount(selectOpening())
                  .children(
                    p.backdrop(h.div.class(stylex.props(s.backdrop).className)),
                    p.positioner(h.div.class(stylex.props(s.positioner).className)).children(
                      p
                        .popup(h.div.class(stylex.props(s.popup).className, o.className))
                        .attr('data-state', state)
                        .children(
                          p
                            .list(h.div.class(stylex.props(s.list, selectList.list).className))
                            .children(...children),
                        ),
                    ),
                  )
              : undefined,
          group: (id, ...children) => p.group({ element: h.div, group: id }).children(...children),
          label: (id, o = {}, ...children) =>
            p
              .groupLabel({
                element: h.div.class(
                  stylex.props(s.label, selectList.label).className,
                  o.className,
                ),
                group: id,
              })
              .children(...children),
          item: (o, ...children) =>
            p
              .item({
                element: h.div
                  .key(o.value)
                  .class(
                    stylex.props(s.item, items.get(o.value)?.disabled && s.dim).className,
                    o.className,
                  ),
                value: o.value,
              })
              .attr('data-state', p.selected === o.value ? 'checked' : 'unchecked')
              .children(
                h.span
                  .class(stylex.props(s.itemMark).className)
                  .children(
                    p
                      .itemIndicator({ element: h.span, value: o.value })
                      ?.children(icon(h, { icon: SelectState.selectCheck, size: 16 })),
                  ),
                p
                  .itemText(h.div)
                  .children(
                    ...(children.length ? children : [items.get(o.value)?.label ?? o.value]),
                  ),
                items.get(o.value)?.hint !== undefined &&
                  h.span.class(stylex.props(s.hint).className).children(items.get(o.value)?.hint),
              ),
          separator: (o = {}) =>
            p.separator(h.div.class(stylex.props(s.line, selectList.line).className, o.className)),
        }),
      );
    },
  });
}
export function select<M, R = never>(
  h: Html.H<M>,
  options: SelectOptions<M, Parts<M, R>, View.Input<M, R>>,
) {
  if ('items' in options) {
    return compound(h, options);
  }
  const id = h.id('select', options.label);
  return compound<M, never>(h, {
    ...SelectState.legacyBindings(options, id),
    view: (p) =>
      h.div
        .class(stylex.props(field.item).className)
        .children(
          label(h, { htmlFor: id, disabled: options.disabled }).children(options.label),
          p.trigger({}, p.value()),
          p.content(
            {},
            ...(options.options.length === 0
              ? [
                  h.div
                    .class(stylex.props(s.empty).className)
                    .children(SelectState.legacyEmpty(options)),
                ]
              : options.options.map((item) => p.item({ value: item.value }))),
          ),
        ),
  });
}
