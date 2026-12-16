import type { CommandSearchOptions } from '@repo/design-system/ui/command-options';
import { Schema } from 'effect';
import type { Component } from 'effect/ui';
import { UiSchema } from 'effect/ui';

export const commandSearchMessage = UiSchema.TaggedEnum({
  Typed: { value: Schema.String },
  Cleared: {},
  Picked: { item: Schema.String },
});
const events = UiSchema.TaggedEnum({ Selected: { suggestion: Schema.String } });

export const commandSearchSpec = {
  name: 'DesignSystemCommandSearch',
  props: Schema.Struct({
    suggestions: Schema.Array(Schema.String),
    label: Schema.String,
    placeholder: Schema.String,
    className: Schema.optional(Schema.String),
    clearLabel: Schema.String,
    noResults: Schema.String,
    noResultsHint: Schema.String,
    suggestionsLabel: Schema.String,
  }),
  model: Schema.Struct({ query: Schema.String }),
  message: commandSearchMessage,
  events,
} as const;

export const commandSearchState = {
  init: () => ({ query: '' }),
  update: (
    $: Component.Update<
      typeof commandSearchSpec.model.Type,
      typeof commandSearchMessage.Type,
      typeof events.Type,
      typeof commandSearchSpec.props.Type
    >,
    m: typeof commandSearchMessage.Type,
  ) => {
    if (m._tag === 'Typed') {
      return $.evolve({ query: m.value });
    }
    if (m._tag === 'Cleared') {
      return $.evolve({ query: '' });
    }
    return $.evolve({ query: m.item }).emit(events.Selected({ suggestion: m.item }));
  },
};

/** The props and events a command search binds from its options. */
export function commandSearchBindings<M>(options: CommandSearchOptions<M>) {
  return {
    key: options.key,
    props: {
      suggestions: options.suggestions,
      label: options.label,
      placeholder: options.placeholder ?? '',
      className: options.className,
      clearLabel: options.labels?.clear ?? 'Clear search',
      noResults: options.labels?.noResults ?? 'No results found',
      noResultsHint: options.labels?.noResultsHint ?? 'Adjust your search to try again',
      suggestionsLabel: options.labels?.suggestions ?? 'Suggestions',
    },
    onEmit: {
      Selected: ({ suggestion }: { readonly suggestion: string }) => options.onSelect?.(suggestion),
    },
  };
}

/** What the search lists: the first five, or what contains the query. Empty shows from three letters. */
export function commandSearchResults(suggestions: ReadonlyArray<string>, query: string) {
  const results = query
    ? suggestions.filter((item) => item.toLowerCase().includes(query.toLowerCase()))
    : suggestions.slice(0, 5);
  return { results, empty: query.length > 2 && results.length === 0 };
}

/** The search glyph of the design: a 7-unit lens, which Lucide's `Search` draws at 8. */
export const commandSearchGlyph = [
  ['circle', { cx: '11', cy: '11', r: '7' }],
  ['path', { d: 'M21 21l-4.3-4.3' }],
] as const;
