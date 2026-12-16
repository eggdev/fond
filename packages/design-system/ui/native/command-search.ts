import { Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import type { CommandSearchOptions } from '@repo/design-system/ui/command-options';
import * as CommandSearchState from '@repo/design-system/ui/command-search-state';
import { icon } from '@repo/design-system/ui/native/icon';
import { commandSearch as styles } from '@repo/design-system/ui/native/styles/command-search';
import { field } from '@repo/design-system/ui/native/styles/field';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import * as Theme from '@repo/design-system/ui/native/theme';
import { X } from 'lucide';

const Control = Native.component({
  ...CommandSearchState.commandSearchSpec,
  reads: Theme.nativeThemeReads,
}).make({
  ...CommandSearchState.commandSearchState,
  view: (h, model) => {
    const { suggestions, label, placeholder } = h.props;
    const s = styles(h.reads.theme);
    const { results, empty } = CommandSearchState.commandSearchResults(suggestions, model.query);
    return h.view.style(s.root.view).children(
      // The visible name stays when the placeholder goes; the box speaks it as its own.
      h.text.prop('accessible', false).style(field(h.reads.theme).label.text).children(label),
      h.view.style(s.card.view).children(
        h.view.style(s.row.view).children(
          icon(h, {
            icon: CommandSearchState.commandSearchGlyph,
            size: 14,
            color: s.glyph.text.color,
          }),
          h.input
            .prop('placeholder', placeholder || undefined)
            .prop('placeholderTextColor', s.input.placeholderTextColor)
            .prop('accessibilityLabel', label)
            .prop('autoCorrect', false)
            .prop('autoCapitalize', 'none')
            .prop('returnKeyType', 'search')
            .style({ ...s.input.view, ...s.input.text })
            .value(model.query)
            .on('input', ({ value }) => CommandSearchState.commandSearchMessage.Typed({ value })),
          Boolean(model.query) &&
            Pressable(h, { onPress: CommandSearchState.commandSearchMessage.Cleared() })
              .prop('accessible', true)
              .prop('accessibilityRole', 'button')
              .prop('accessibilityLabel', h.props.clearLabel)
              .style(s.clear.view)
              .children(
                icon(h, { icon: X, size: 11, strokeWidth: 2.2, color: s.clear.text.color }),
              ),
        ),
        empty
          ? h.view
              .key('empty')
              .style(s.empty.view)
              .children(
                h.view.style(s.emptyIcon.view).children(
                  icon(h, {
                    icon: CommandSearchState.commandSearchGlyph,
                    size: 15,
                    strokeWidth: 1.8,
                    color: s.emptyIcon.text.color,
                  }),
                ),
                h.text.style({ ...s.title.view, ...s.title.text }).children(h.props.noResults),
                h.text.style({ ...s.hint.view, ...s.hint.text }).children(h.props.noResultsHint),
              )
          : h.view
              .key('results')
              .prop('accessibilityRole', 'list')
              .prop('accessibilityLabel', h.props.suggestionsLabel)
              .style(s.results.view)
              .children(
                results.map((item) =>
                  Pressable(h, {
                    onPress: CommandSearchState.commandSearchMessage.Picked({ item }),
                  })
                    .key(item)
                    .prop('accessible', true)
                    .prop('accessibilityRole', 'menuitem')
                    .prop('accessibilityLabel', item)
                    .style(s.result.view)
                    .children(h.text.style(s.result.text).children(item)),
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
export function commandSearch<M>(h: ThemedH<M>, options: CommandSearchOptions<M>) {
  return Control(h, CommandSearchState.commandSearchBindings(options));
}
