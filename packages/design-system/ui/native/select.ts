import { Modal, Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import { icon } from '@repo/design-system/ui/native/icon';
import { label } from '@repo/design-system/ui/native/label';
import { field } from '@repo/design-system/ui/native/styles/field';
import { selectInput } from '@repo/design-system/ui/native/styles/select-input';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import type {
  CompoundSelectOptions,
  SelectOptions,
  SelectParts,
} from '@repo/design-system/ui/select-options';
import * as SelectState from '@repo/design-system/ui/select-state';
import { constUndefined } from 'effect/Function';
import { View } from 'effect/ui';

type Box<M> = ReturnType<Native.H<M>['view']['attr']>;
type Text<M> = ReturnType<Native.H<M>['text']['attr']>;
type Parts<M, R> = SelectParts<
  M,
  View.WithRequirements<Box<M>, R>,
  View.WithRequirements<Text<M>, R>,
  View.WithRequirements<Box<M>, R>,
  R
>;
type Options<M, R> = CompoundSelectOptions<M, Parts<M, R>, View.Input<M, R>>;
function elements<M, R>(h: ThemedH<M>, ...inputs: View.Input<M, R>[]) {
  const result: Exclude<View.Node<M, R>, View.Text>[] = [];
  const list = (input: View.Input<M, R>): input is View.Children<M, R> =>
    globalThis.Array.isArray(input);
  for (const input of inputs) {
    if (list(input)) {
      result.push(...elements(h, ...input));
      continue;
    }
    if (!input) {
      continue;
    }
    const node =
      typeof input === 'string' ? View.toNode(h.text.children(input)) : View.toNode(input);
    if (node._tag === 'Text') {
      const text = View.toNode(h.text.children(node.text));
      if (text._tag === 'Element') {
        result.push(text);
      }
    } else {
      result.push(node);
    }
  }
  return result;
}
const Control = Native.component(SelectState.selectSpec).make({
  ...SelectState.selectState,
  parts: (p, m) => ({
    open: p.props.open ?? m.open,
    value: p.props.value ?? m.value,
    press: p.part(
      'view',
      (element, disabled: boolean, message: typeof SelectState.SelectMessage.Type) =>
        Pressable({ view: element }, { props: { disabled }, onPress: message }),
    ),
    portal: p.part((view) =>
      view.on('requestClose', SelectState.SelectMessage.SetOpen({ open: false })),
    ),
  }),
});
function compound<M, R>(h: ThemedH<M>, options: Options<M, R>) {
  const s = selectInput(h.reads.theme);
  const items = new Map(options.items.map((item) => [item.value, item]));
  const close = SelectState.SelectMessage.SetOpen({ open: false });
  return Control(h, {
    ...SelectState.selectBindings(options),
    view: (p) => {
      const current = p.value === null ? undefined : items.get(p.value);
      return h.view.children(
        elements(
          h,
          options.view({
            open: p.open,
            selected: p.value,
            trigger: (o = {}, ...children) =>
              p
                .press(
                  h.view,
                  !!options.disabled,
                  SelectState.SelectMessage.SetOpen({ open: !p.open }),
                )
                .prop('nativeID', options.id)
                .prop('accessible', true)
                .prop('accessibilityRole', 'combobox')
                .prop(
                  'accessibilityLabel',
                  o.attrs?.['aria-label'] ?? current?.label ?? options.placeholder,
                )
                .prop('accessibilityHint', o.attrs?.['accessibilityHint'])
                .prop('accessibilityState', { disabled: !!options.disabled, expanded: p.open })
                .style({
                  ...s.trigger.view,
                  ...(o.size === 'sm' && s.small.view),
                  ...(o.attrs?.['aria-invalid'] === 'true' && s.error.view),
                  ...(options.disabled && s.nativeDisabled.view),
                })
                .children(
                  elements(h, ...children),
                  icon(h, {
                    icon: SelectState.selectChevron,
                    size: 16,
                    color: options.disabled ? h.reads.theme.disabledFg : h.reads.theme.fgMuted,
                  }),
                ),
            value: () =>
              h.text
                .style({
                  ...s.trigger.text,
                  ...(!current && s.muted.text),
                  ...(options.disabled && s.nativeDisabled.text),
                })
                .children(current?.label ?? options.placeholder ?? ''),
            content: (_o = {}, ...children) =>
              p.open
                ? h.view
                    .forward((node) =>
                      p
                        .portal(
                          Modal(h, {
                            onRequestClose: constUndefined,
                            animationType: h.reads.theme.reducedMotion ? 'none' : 'fade',
                            transparent: true,
                          }),
                        )
                        .children(node),
                    )
                    .prop('accessibilityViewIsModal', true)
                    .style(s.modalBackdrop.view)
                    .children(
                      p
                        .press(h.view, false, close)
                        .prop('accessible', false)
                        .style(s.backdrop.view),
                      h.view
                        .style(s.popup.view)
                        .children(
                          h.scroll.style(s.list.view).children(elements(h, ...children)),
                          p
                            .press(h.view, false, close)
                            .prop('accessible', true)
                            .prop('accessibilityRole', 'button')
                            .prop('accessibilityLabel', 'Cancel')
                            .style(s.cancel.view)
                            .children(h.text.style(s.cancel.text).children('Cancel')),
                        ),
                    )
                : undefined,
            group: (id, ...children) =>
              h.view.prop('nativeID', id).children(elements(h, ...children)),
            label: (id, _o = {}, ...children) =>
              h.view
                .prop('nativeID', `${id}-label`)
                .children(h.text.style({ ...s.label.text, ...s.label.view }).children(...children)),
            item: (o, ...children) => {
              const item = items.get(o.value);
              const selected = p.value === o.value;
              return p
                .press(
                  h.view,
                  !!item?.disabled,
                  SelectState.SelectMessage.PickAndClose({ value: o.value }),
                )
                .key(o.value)
                .prop('accessible', true)
                .prop('accessibilityRole', 'button')
                .prop(
                  'accessibilityLabel',
                  item?.hint === undefined ? item?.label : `${item.label}, ${item.hint}`,
                )
                .prop('accessibilityState', { selected, disabled: !!item?.disabled })
                .style({ ...s.item.view, ...(item?.disabled && s.dim.view) })
                .children(
                  selected &&
                    h.view
                      .style(s.itemMark.view)
                      .children(icon(h, { icon: SelectState.selectCheck, size: 16 })),
                  h.text
                    .style({ ...s.item.text, ...(item?.disabled && s.dim.text) })
                    .children(...(children.length ? children : [item?.label ?? o.value])),
                  item?.hint !== undefined &&
                    h.text.style({ ...s.hint.view, ...s.hint.text }).children(item.hint),
                );
            },
            separator: () => h.view.style(s.line.view),
          }),
        ),
      );
    },
  });
}
export function select<M, R = never>(
  h: ThemedH<M>,
  options: SelectOptions<M, Parts<M, R>, View.Input<M, R>>,
) {
  if ('items' in options) {
    return compound(h, options);
  }
  const s = selectInput(h.reads.theme);
  const f = field(h.reads.theme);
  const id = h.id('select', options.label);
  return compound<M, never>(h, {
    ...SelectState.legacyBindings(options, id),
    view: (p) =>
      h.view
        .style(f.item.view)
        .children(
          label(h, { htmlFor: id, disabled: options.disabled })
            .prop('accessibilityElementsHidden', true)
            .prop('importantForAccessibility', 'no')
            .children(options.label),
          p.trigger({ attrs: { 'aria-label': options.label } }, p.value()),
          p.content(
            {},
            ...(options.options.length === 0
              ? [
                  h.text
                    .style({ ...s.empty.view, ...s.empty.text })
                    .children(SelectState.legacyEmpty(options)),
                ]
              : options.options.map((item) => p.item({ value: item.value }))),
          ),
        ),
  });
}
