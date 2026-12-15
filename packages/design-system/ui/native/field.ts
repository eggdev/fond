import type { FieldOptions } from '@repo/design-system/ui/field-options';
import { icon } from '@repo/design-system/ui/native/icon';
import { label as uiLabel } from '@repo/design-system/ui/native/label';
import { field as fieldStyles } from '@repo/design-system/ui/native/styles/field';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { CircleAlert } from 'lucide';

type Control<M> = ReturnType<ThemedH<M>['input']['attr']>;

/** What native reads after the label: required or optional, then the error or the description. */
function fieldHint<C>(options: FieldOptions<C>) {
  const { required, optional, error, description, count, labels } = options;
  return [
    required && (labels?.required ?? 'Required'),
    !required && optional && (labels?.optionalHint ?? 'Optional'),
    error ?? description,
    count,
  ]
    .filter(Boolean)
    .join('. ');
}
export function field<M>(h: ThemedH<M>, options: FieldOptions<Control<M>>) {
  const { label, htmlFor, description, error, required, optional, disabled, count, children } =
    options;
  const id = htmlFor ?? h.id('field', label);
  const style = fieldStyles(h.reads.theme);
  const hint = fieldHint(options);
  const note = error
    ? h.view.style(style.errorRow.view).children(
        icon(h, { icon: CircleAlert, size: 12, color: h.reads.theme.errorFg }),
        h.text
          .prop('accessibilityLiveRegion', 'polite')
          .style({ ...style.note.text, ...style.error.text })
          .children(error),
      )
    : Boolean(description) && h.text.style(style.note.text).children(description);
  const control = label === undefined ? children : children.prop('accessibilityLabel', label);
  return h.view.style(style.item.view).children(
    Boolean(label) &&
      h.view.style(style.caption.view).children(
        uiLabel(h, { htmlFor: id, disabled })
          .style(error ? style.error.text : {})
          .children(label),
        required
          ? h.text
              .prop('accessibilityElementsHidden', true)
              .style({ ...style.label.text, ...style.error.text })
              .children('*')
          : optional &&
              h.text.style(style.optional.text).children(options.labels?.optional ?? '(optional)'),
      ),
    control
      .prop('nativeID', id)
      .prop('accessibilityLabelledBy', label ? `${id}-label` : undefined)
      .prop('accessibilityHint', hint || undefined)
      .style(error ? style.invalid.view : {}),
    count
      ? h.view.style(style.noteRow.view).children(
          h.view.style({ flexShrink: 1, flexGrow: 1 }).children(note),
          h.text
            .prop('accessibilityElementsHidden', true)
            .prop('importantForAccessibility', 'no')
            .style({
              ...style.note.text,
              ...style.count.view,
              flexShrink: 0,
              fontVariant: ['tabular-nums'],
            })
            .children(count),
        )
      : note,
  );
}
