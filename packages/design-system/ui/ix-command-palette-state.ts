import type { IxCommandItem } from '@repo/design-system/ui/ix-command-palette-options';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';
import type { Component } from 'effect/ui';

const BOUNDARY = /[\s\-_/.:]/u;

export const ixCommandItemSchema = Schema.Struct({
  id: Schema.String,
  label: Schema.String,
  hint: Schema.optional(Schema.String),
  keywords: Schema.optional(Schema.String),
  shortcut: Schema.optional(Schema.Array(Schema.String)),
});

function scoreSubsequence(text: string, query: string): number {
  const lower = text.toLowerCase();
  let cursor = 0;
  let total = 0;
  let streak = 0;
  for (let i = 0; i < query.length; i += 1) {
    const ch = query[i] ?? '';
    const at = lower.indexOf(ch, cursor);
    if (at === -1) {
      return -1;
    }
    streak = at === cursor && i > 0 ? streak + 1 : 0;
    total += 2 + streak * 4;
    if (at === 0) {
      total += 12;
    } else if (BOUNDARY.test(lower[at - 1] ?? '')) {
      total += 8;
    }
    cursor = at + 1;
  }
  return total;
}

/**
 * Filters and ranks command items against a search query using subsequence
 * scoring with word-boundary and streak bonuses.
 */
export function rankCommandItems<
  T extends { readonly label: string; readonly keywords?: string | undefined },
>(items: ReadonlyArray<T>, query: string): ReadonlyArray<T> {
  const trimmed = query.trim().toLowerCase();
  if (trimmed.length === 0) {
    return items;
  }
  const scored: { readonly item: T; readonly score: number; readonly order: number }[] = [];
  for (let i = 0; i < items.length; i += 1) {
    const item = items[i];
    if (item === undefined) {
      continue;
    }
    const direct = scoreSubsequence(item.label, trimmed);
    const aliased = item.keywords ? scoreSubsequence(item.keywords, trimmed) - 3 : -1;
    const best = Math.max(direct, item.keywords ? aliased : -1);
    if (best < 0) {
      continue;
    }
    scored.push({ item, score: best - item.label.length * 0.05, order: i });
  }
  scored.sort((a, b) => b.score - a.score || a.order - b.order);
  return scored.map((entry) => entry.item);
}

export function resolveActiveCommandId(
  results: ReadonlyArray<IxCommandItem>,
  pinnedId: string,
): string {
  if (pinnedId.length > 0 && results.some((item) => item.id === pinnedId)) {
    return pinnedId;
  }
  return results[0]?.id ?? '';
}

export const ixCommandPaletteMessage = UiSchema.TaggedEnum({
  QueryChanged: { value: Schema.String },
  Moved: { key: Schema.String },
  Pinned: { id: Schema.String },
  Selected: { id: Schema.String },
  ConfirmActive: {},
  Dismissed: {},
  Reset: {},
});

export const ixCommandPaletteEvent = UiSchema.TaggedEnum({
  Selected: { id: Schema.String },
  Dismissed: {},
});

export const ixCommandPaletteSpec = {
  name: 'IxCommandPalette',
  props: Schema.Struct({
    items: Schema.Array(ixCommandItemSchema),
    overlaid: Schema.Boolean,
    open: Schema.Boolean,
  }),
  model: Schema.Struct({
    query: Schema.String,
    pinnedId: Schema.String,
  }),
  message: ixCommandPaletteMessage,
  events: ixCommandPaletteEvent,
} as const;

type Update = Component.Update<
  typeof ixCommandPaletteSpec.model.Type,
  typeof ixCommandPaletteMessage.Type,
  typeof ixCommandPaletteEvent.Type,
  typeof ixCommandPaletteSpec.props.Type
>;

export const ixCommandPaletteState = {
  init: () => ({
    query: '',
    pinnedId: '',
  }),
  update: {
    QueryChanged: ($: Update, { value }: { readonly value: string }) =>
      $.evolve({ query: value, pinnedId: '' }),
    Moved: ($: Update, { key }: { readonly key: string }) => {
      const results = rankCommandItems($.props.items, $.model.query);
      if (results.length === 0) {
        return $.model;
      }
      const activeId = resolveActiveCommandId(results, $.model.pinnedId);
      const currentIndex = Math.max(
        0,
        results.findIndex((item) => item.id === activeId),
      );
      let nextIndex = currentIndex;
      if (key === 'ArrowDown') {
        nextIndex = (currentIndex + 1) % results.length;
      } else if (key === 'ArrowUp') {
        nextIndex = (currentIndex - 1 + results.length) % results.length;
      } else if (key === 'Home') {
        nextIndex = 0;
      } else if (key === 'End') {
        nextIndex = results.length - 1;
      } else {
        return $.model;
      }
      const target = results[nextIndex];
      return target ? $.evolve({ pinnedId: target.id }) : $.model;
    },
    Pinned: ($: Update, { id }: { readonly id: string }) =>
      $.model.pinnedId === id ? $.model : $.evolve({ pinnedId: id }),
    Selected: ($: Update, { id }: { readonly id: string }) =>
      $.emit(ixCommandPaletteEvent.Selected({ id })),
    ConfirmActive: ($: Update) => {
      const results = rankCommandItems($.props.items, $.model.query);
      const activeId = resolveActiveCommandId(results, $.model.pinnedId);
      if (activeId.length === 0) {
        return $.model;
      }
      return $.emit(ixCommandPaletteEvent.Selected({ id: activeId }));
    },
    Dismissed: ($: Update) =>
      $.evolve({ query: '', pinnedId: '' }).emit(ixCommandPaletteEvent.Dismissed()),
    Reset: ($: Update) =>
      $.model.query === '' && $.model.pinnedId === ''
        ? $.model
        : $.evolve({ query: '', pinnedId: '' }),
  },
};
