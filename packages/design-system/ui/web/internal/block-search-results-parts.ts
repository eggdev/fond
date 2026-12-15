import * as BlockSearchResultsState from '@repo/design-system/ui/block-search-results-state';
import type { SearchItem, SearchKind } from '@repo/design-system/ui/block-search-results-state';
import { button } from '@repo/design-system/ui/web/button';
import { icon } from '@repo/design-system/ui/web/icon';
import { blockSearchResultsWeb as web } from '@repo/design-system/ui/web/internal/block-search-results.stylex';
import * as stylex from '@stylexjs/stylex';
import { Effect, Stream } from 'effect';
import { Component, Mount } from 'effect/ui';
import type { Html } from 'effect/ui/html';
import { Clock, FileText, Folder, Search, Users } from 'lucide';

type M = typeof BlockSearchResultsState.BlockSearchResultsMessage.Type;

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className ?? '';

export const SlashFocus = Mount.make(
  'BlockSearchResultsSlash',
  { args: {} },
  (node: unknown, _args, changes) =>
    Effect.gen(function* () {
      if (!(node instanceof HTMLElement)) {
        yield* Stream.runDrain(changes);
        return Component.noop;
      }
      const onKey = (event: KeyboardEvent) => {
        if (event.key !== '/' || event.metaKey || event.ctrlKey || event.altKey) {
          return;
        }
        const { target } = event;
        if (
          target instanceof HTMLElement &&
          (target.isContentEditable || /^(input|textarea|select)$/iu.test(target.tagName))
        ) {
          return;
        }
        const input = node.querySelector('input');
        if (!input) {
          return;
        }
        event.preventDefault();
        input.focus();
      };
      document.addEventListener('keydown', onKey);
      yield* Effect.addFinalizer(() =>
        Effect.sync(() => document.removeEventListener('keydown', onKey)),
      );
      yield* Stream.runDrain(changes);
      return Component.noop;
    }).pipe(Effect.scoped),
);

export const searchKindIcon = (h: Html.H<M>, k: SearchKind, size = 16) => {
  if (k === 'doc') {
    return icon(h, { icon: FileText, size, color: '#38bdf8' });
  }
  if (k === 'person') {
    return icon(h, { icon: Users, size, color: '#34d399' });
  }
  return icon(h, { icon: Folder, size, color: '#a78bfa' });
};

export const renderHighlight = (h: Html.H<M>, text: string, query: string, keyPrefix: string) =>
  BlockSearchResultsState.highlightParts(text, query).map((part, i) =>
    part.hit
      ? h.mark.key(`${keyPrefix}-${i}`).class(css(web.markHit)).children(part.text)
      : part.text,
  );

export function renderWebSearchPreview(
  h: Html.H<M>,
  active: SearchItem | undefined,
  query: string,
  opened: string,
) {
  const kind =
    active === undefined
      ? undefined
      : BlockSearchResultsState.SEARCH_KINDS.find((k) => k.id === active.kind);
  if (active === undefined || kind === undefined) {
    return '';
  }
  return h.div
    .key('preview')
    .class(css(web.previewCol))
    .children(
      h.article
        .attr('aria-label', `Preview of ${active.title}`)
        .class(css(web.previewArticle))
        .children(
          h.span
            .class(css(web.previewKicker))
            .children(searchKindIcon(h, kind.id, 14), `${kind.noun} in ${active.path}`),
          h.h3.class(css(web.previewTitle)).children(renderHighlight(h, active.title, query, 'pt')),
          h.p.class(css(web.previewBody)).children(renderHighlight(h, active.body, query, 'pb')),
          h.p
            .class(css(web.mutedXs))
            .children(
              `${active.team}. Edited by ${active.editor} ${BlockSearchResultsState.searchAge(active.days)}.`,
            ),
          h.div.class(css(web.previewActions)).children(
            button(h, {
              variant: 'outline',
              size: 'sm',
              className: css(web.openBtn),
              onPress: BlockSearchResultsState.BlockSearchResultsMessage.Opened({ id: active.id }),
            }).children(kind.open),
            opened === active.id
              ? h.span.attr('role', 'status').class(css(web.mutedXs)).children('Opened.')
              : '',
          ),
        ),
    );
}

export function renderWebSuggestions(h: Html.H<M>, suggest: number) {
  return h.ul
    .key('suggestions')
    .attr('role', 'listbox')
    .attr('id', 'search-suggestions')
    .attr('aria-label', 'Searches')
    .class(css(web.suggestions))
    .children(
      BlockSearchResultsState.SEARCH_SUGGESTIONS.map((s, i) =>
        h.li
          .key(`s-${i}`)
          .attr('id', `search-suggestion-${i}`)
          .attr('role', 'option')
          .attr('aria-selected', suggest === i ? 'true' : 'false')
          .class(css(web.suggestionItem, suggest === i && web.suggestionOn))
          .on(
            'mousedown',
            BlockSearchResultsState.BlockSearchResultsMessage.PickedSuggestion({ text: s.text }),
            { preventDefault: true },
          )
          .children(
            icon(h, {
              icon: i < BlockSearchResultsState.SEARCH_RECENT.length ? Clock : Search,
              size: 16,
              className: css(web.mutedIcon),
            }),
            h.span.class(css(web.flex1)).children(s.text),
            h.span.class(css(web.mutedXs)).children(s.label),
          ),
      ),
    );
}
