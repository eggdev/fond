import type { FieldOptions } from '@repo/design-system/ui/field-options';
import { field as fieldStyles } from '@repo/design-system/ui/styles/field';
import { fieldWeb } from '@repo/design-system/ui/web/internal/field.stylex';
import { label as uiLabel } from '@repo/design-system/ui/web/label';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';

/** The error, with its icon, or else the description under the control. */
function fieldNote<M>(h: Html.H<M>, note: string, error?: string, description?: string) {
  return error
    ? h.p
        .id(note)
        .attr('role', 'alert')
        .class(stylex.props(fieldStyles.note, fieldStyles.error, fieldStyles.errorRow).className)
        .children(
          h.svg
            .attrs({
              width: '12',
              height: '12',
              viewBox: '0 0 16 16',
              fill: 'currentColor',
              'aria-hidden': 'true',
            })
            .children(
              h.path.attrs({
                'fill-rule': 'evenodd',
                d: 'M8 15A7 7 0 1 0 8 1a7 7 0 0 0 0 14Zm0-10a.75.75 0 0 1 .75.75v3.5a.75.75 0 0 1-1.5 0v-3.5A.75.75 0 0 1 8 5Zm0 6.5a.75.75 0 1 0 0-1.5.75.75 0 0 0 0 1.5Z',
              }),
            ),
          error,
        )
    : description &&
        h.p.id(note).class(stylex.props(fieldStyles.note).className).children(description);
}

/** The note and a count at the end of one row. */
function noteRow<M>(
  h: Html.H<M>,
  id: string,
  count: string,
  note: ReturnType<typeof fieldNote<M>>,
) {
  return h.div.class(stylex.props(fieldStyles.noteRow).className).children(
    note || h.span,
    h.span
      .id(id)
      .class(stylex.props(fieldStyles.note, fieldStyles.count, fieldWeb.count).className)
      .children(count),
  );
}

type Control<M> = ReturnType<Html.H<M>['input' | 'textarea' | 'select']['attr']>;
export function field<M>(h: Html.H<M>, options: FieldOptions<Control<M>>) {
  const { label, htmlFor, description, error, required, optional, disabled, count, children } =
    options;
  const id = htmlFor ?? h.id('field', label);
  const note = `${id}-description`;
  const counter = `${id}-count`;
  const describedBy =
    [error || description ? note : '', count ? counter : ''].filter(Boolean).join(' ') || undefined;
  return h.div
    .attrs(options.attrs ?? {})
    .class(stylex.props(fieldStyles.item).className, options.className)
    .children(
      label &&
        h.div.class(stylex.props(fieldStyles.caption).className).children(
          uiLabel(h, { htmlFor: id, disabled })
            .class(stylex.props(Boolean(error) && fieldStyles.error).className)
            .children(label),
          required
            ? h.span
                .attr('aria-hidden', 'true')
                .class(stylex.props(fieldStyles.label, fieldStyles.error).className)
                .children('*')
            : optional &&
                h.span
                  .class(stylex.props(fieldStyles.optional).className)
                  .children(options.labels?.optional ?? '(optional)'),
        ),
      children.attrs({
        id,
        'aria-describedby': describedBy,
        'aria-invalid': error ? 'true' : undefined,
        'aria-required': required ? 'true' : undefined,
        'data-field-error': error ? '' : undefined,
      }),
      count
        ? noteRow(h, counter, count, fieldNote(h, note, error, description))
        : fieldNote(h, note, error, description),
    );
}
