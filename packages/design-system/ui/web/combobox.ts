import * as ComboboxState from '@repo/design-system/ui/combobox-state';
import type { ComboboxOptions } from '@repo/design-system/ui/select-options';
import { combobox as styles } from '@repo/design-system/ui/styles/combobox';
import { field } from '@repo/design-system/ui/styles/field';
import { selectInput } from '@repo/design-system/ui/styles/select-input';
import { button } from '@repo/design-system/ui/web/button';
import { icon } from '@repo/design-system/ui/web/icon';
import * as stylex from '@stylexjs/stylex';
import { constUndefined } from 'effect/Function';
import { Html } from 'effect/ui/html';
import { Popover } from 'effect/ui/kit';
import { Check, ChevronsUpDown, CircleAlert, Search } from 'lucide';

const Control = Html.component(ComboboxState.comboboxSpec).make({
  ...ComboboxState.comboboxState,
  view: (h, model) => {
    const { options, placeholder, searchPlaceholder, emptyText, className, label, error } = h.props;
    const disabled = h.props.disabled === true;
    const current = ComboboxState.comboboxValue(h.props, model);
    const matches = options.filter((o) =>
      o.label.toLowerCase().includes(model.query.toLowerCase()),
    );
    const listId = h.id('options');
    const noteId = h.id('error');
    return Popover(h, {
      props: {
        open: model.open,
        side: 'bottom',
        align: 'center',
        sideOffset: 4,
        initialFocus: true,
        finalFocus: true,
      },
      onEmit: {
        RequestedOpen: () => ComboboxState.comboboxMessage.Open(),
        RequestedClose: () => ComboboxState.comboboxMessage.Close(),
        Settled: constUndefined,
      },
      view: (p) =>
        h.div.class(stylex.props(field.item).className).children(
          // The visible name, in Field's label style; the trigger speaks it with the pick.
          h.div
            .attr('aria-hidden', 'true')
            .class(stylex.props(field.label, error !== undefined && field.error).className)
            .children(label),
          h.div.class(stylex.props(selectInput.scope).className).children(
            p
              .trigger({ element: button(h, { variant: 'outline', disabled }) })
              .class(
                stylex.props(styles.trigger, error !== undefined && selectInput.error).className,
                className,
              )
              .attrs({
                role: 'combobox',
                'aria-label': `${label}: ${options.find((o) => o.value === current)?.label ?? placeholder}`,
                'aria-haspopup': 'dialog',
                'aria-expanded': model.open ? 'true' : 'false',
                'aria-invalid': error === undefined ? undefined : 'true',
                'aria-describedby': error === undefined ? undefined : noteId,
              })
              .children(
                options.find((o) => o.value === current)?.label ?? placeholder,
                h.span
                  .class(stylex.props(selectInput.chevron).className)
                  .children(icon(h, { icon: ChevronsUpDown, size: 16 })),
              ),
            p.portal(h.div)?.children(
              p.positioner(h.div.class(stylex.props(styles.positioner).className)).children(
                p
                  .popup(h.div.class(stylex.props(styles.box).className))
                  .attr('aria-label', label)
                  .children(
                    h.div.class(stylex.props(styles.searchRow).className).children(
                      h.span
                        .class(stylex.props(styles.glyph).className)
                        .children(icon(h, { icon: Search, size: 16 })),
                      p
                        .initialFocus(h.input)
                        .attrs({
                          role: 'combobox',
                          'aria-controls': listId,
                          'aria-expanded': 'true',
                          placeholder: searchPlaceholder,
                          'aria-label': searchPlaceholder,
                          autocomplete: 'off',
                          spellcheck: 'false',
                        })
                        .class(stylex.props(styles.search).className)
                        .value(model.query)
                        .on('input', ({ value }) => ComboboxState.comboboxMessage.Query({ value })),
                    ),
                    h.div
                      .attrs({ role: 'listbox', id: listId, 'aria-label': label })
                      .class(stylex.props(styles.group).className)
                      .children(
                        matches.map((o) =>
                          h.button
                            .key(o.value)
                            .attrs({
                              type: 'button',
                              role: 'option',
                              'aria-selected': current === o.value ? 'true' : 'false',
                            })
                            .class(stylex.props(styles.choice).className)
                            .on('click', ComboboxState.comboboxMessage.Pick({ value: o.value }))
                            .children(
                              h.span
                                .class(
                                  stylex.props(styles.check, current !== o.value && styles.hidden)
                                    .className,
                                )
                                .children(icon(h, { icon: Check, size: 16 })),
                              o.label,
                            ),
                        ),
                      ),
                    matches.length === 0 &&
                      h.div
                        .attr('role', 'status')
                        .class(stylex.props(selectInput.empty).className)
                        .children(emptyText),
                  ),
              ),
            ),
          ),
          error !== undefined &&
            h.p
              .id(noteId)
              .attr('role', 'alert')
              .class(stylex.props(field.note, field.error, field.errorRow).className)
              .children(icon(h, { icon: CircleAlert, size: 12 }), error),
        ),
    });
  },
});
export function combobox<M>(h: Html.H<M>, options: ComboboxOptions<M>) {
  return Control(h, ComboboxState.comboboxBindings(options));
}
