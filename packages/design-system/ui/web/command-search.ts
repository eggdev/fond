import type { CommandSearchOptions } from '@repo/design-system/ui/command-options';
import * as CommandSearchState from '@repo/design-system/ui/command-search-state';
import { commandSearch as styles } from '@repo/design-system/ui/styles/command-search';
import { field } from '@repo/design-system/ui/styles/field';
import { icon } from '@repo/design-system/ui/web/icon';
import { fadeIn } from '@repo/design-system/ui/web/internal/command-search-motion.stylex';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';
import { X } from 'lucide';

const Control = Html.component(CommandSearchState.commandSearchSpec).make({
  ...CommandSearchState.commandSearchState,
  view: (h, model) => {
    const { suggestions, label, placeholder, className } = h.props;
    const { results, empty } = CommandSearchState.commandSearchResults(suggestions, model.query);
    return h.div.class(stylex.props(styles.root).className, className).children(
      // The visible name stays when the placeholder goes; the box speaks it as its own.
      h.div.attr('aria-hidden', 'true').class(stylex.props(field.label).className).children(label),
      h.div.class(stylex.props(styles.card).className).children(
        h.div.class(stylex.props(styles.row).className).children(
          icon(h, {
            icon: CommandSearchState.commandSearchGlyph,
            size: 14,
            className: stylex.props(styles.glyph).className,
          }),
          h.input
            .value(model.query)
            .attrs({ placeholder: placeholder || undefined, 'aria-label': label })
            .class(stylex.props(styles.input).className)
            .on('input', ({ value }) => CommandSearchState.commandSearchMessage.Typed({ value })),
          model.query &&
            h.button
              .attrs({ type: 'button', 'aria-label': h.props.clearLabel })
              .class(stylex.props(styles.clear, fadeIn.clear).className)
              .on('click', CommandSearchState.commandSearchMessage.Cleared())
              .children(icon(h, { icon: X, size: 11, strokeWidth: 2.2 })),
        ),
        empty
          ? h.div
              .key('empty')
              .class(stylex.props(styles.empty, fadeIn.empty).className)
              .children(
                h.span.class(stylex.props(styles.emptyIcon).className).children(
                  icon(h, {
                    icon: CommandSearchState.commandSearchGlyph,
                    size: 15,
                    strokeWidth: 1.8,
                  }),
                ),
                h.span.class(stylex.props(styles.title).className).children(h.props.noResults),
                h.span.class(stylex.props(styles.hint).className).children(h.props.noResultsHint),
              )
          : h.div
              .key('results')
              .class(stylex.props(styles.results).className)
              .attrs({ role: 'listbox', 'aria-label': h.props.suggestionsLabel })
              .children(
                results.map((item) =>
                  h.button
                    .key(item)
                    .attrs({ type: 'button', role: 'option', 'aria-selected': 'false' })
                    .class(stylex.props(styles.result, fadeIn.result).className)
                    .on('click', CommandSearchState.commandSearchMessage.Picked({ item }))
                    .children(item),
                ),
              ),
      ),
    );
  },
});

/**
 * A command search: live filtering over suggestions, a clear action and an
 * empty state.
 *
 * ```ts
 * CommandSearch(h, { label: 'Search suppliers', suggestions: model.suggestions, onSelect: (s) => Message.Ran({ s }) })
 * ```
 */
export function commandSearch<M>(h: Html.H<M>, options: CommandSearchOptions<M>) {
  return Control(h, CommandSearchState.commandSearchBindings(options));
}
