import { select } from '@repo/design-system/ui/native/select';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import type { NativeSelectOptions, SelectOption } from '@repo/design-system/ui/select-options';
import type { View } from 'effect/ui';

function isSelectOption<M, R>(child: SelectOption | View.Content<M, R>): child is SelectOption {
  return (
    typeof child === 'object' &&
    child !== null &&
    'value' in child &&
    typeof child.value === 'string' &&
    'label' in child &&
    typeof child.label === 'string'
  );
}

/** Native adapter for the web NativeSelect API. */
export function nativeSelect<M, R = never>(h: ThemedH<M>, options: NativeSelectOptions<M, R>) {
  // Native selects receive data, rather than HTML <option> nodes. Keep the
  // public children shape shared with the web peer and consume its option data.
  const items = options.children.filter(isSelectOption);
  const firstEnabled = items.find((item) => !item.disabled)?.value;
  const attrs = options.attrs ?? {};
  const label = attrs['aria-label'];
  const invalid = options.error === true;

  return select(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    ...(attrs['id'] === undefined ? {} : { id: attrs['id'] }),
    items,
    ...(options.value === undefined ? {} : { value: options.value }),
    ...(options.value === undefined && firstEnabled !== undefined
      ? { defaultValue: firstEnabled }
      : {}),
    ...(options.disabled === undefined ? {} : { disabled: options.disabled }),
    ...(options.onChange === undefined ? {} : { onValueChange: options.onChange }),
    view: (parts) =>
      h.view.children(
        parts.trigger(
          {
            ...(options.className === undefined ? {} : { className: options.className }),
            ...(label === undefined && !invalid
              ? {}
              : {
                  attrs: {
                    ...(label === undefined ? {} : { 'aria-label': label }),
                    ...(invalid ? { 'aria-invalid': 'true', accessibilityHint: 'Error' } : {}),
                  },
                }),
          },
          parts.value(),
        ),
        parts.content({}, ...items.map((item) => parts.item({ value: item.value }))),
      ),
  });
}
