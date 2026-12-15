import type { BlockSearchResultsOptions } from '@repo/design-system/ui/block-search-results-options';
import * as BlockSearchResultsState from '@repo/design-system/ui/block-search-results-state';
import type {
  SearchFilters,
  SearchItem,
  SearchKind,
  SearchTeam,
} from '@repo/design-system/ui/block-search-results-state';
import { blockChrome } from '@repo/design-system/ui/styles/block-chrome';
import { button } from '@repo/design-system/ui/web/button';
import * as WebCheckbox from '@repo/design-system/ui/web/checkbox';
import { icon } from '@repo/design-system/ui/web/icon';
import { input } from '@repo/design-system/ui/web/input';
import { blockChromeWeb } from '@repo/design-system/ui/web/internal/block-chrome.stylex';
import * as BlockSearchResultsParts from '@repo/design-system/ui/web/internal/block-search-results-parts';
import { blockSearchResultsWeb as web } from '@repo/design-system/ui/web/internal/block-search-results.stylex';
import { rollingNumber } from '@repo/design-system/ui/web/rolling-number';
import { toggleGroup } from '@repo/design-system/ui/web/toggle-group';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';
import { Search, X } from 'lucide';

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className ?? '';

const optionId = (id: string) => `search-result-${id}`;

const Control = Html.component(BlockSearchResultsState.blockSearchResultsSpec).make({
  ...BlockSearchResultsState.blockSearchResultsState,
  view: (h, model) => {
    const filters: SearchFilters = {
      query: model.query,
      types: model.types,
      teams: model.teams,
      sort: model.sort,
    };
    const results = BlockSearchResultsState.runSearch(filters);
    const active = results.find((r) => r.id === model.selected) ?? results[0];
    const typeCount = (k: SearchKind) =>
      BlockSearchResultsState.SEARCH_ITEMS.filter(
        BlockSearchResultsState.searchPass(filters, 'types'),
      ).filter((i) => i.kind === k).length;
    const teamCount = (t: SearchTeam) =>
      BlockSearchResultsState.SEARCH_ITEMS.filter(
        BlockSearchResultsState.searchPass(filters, 'teams'),
      ).filter((i) => i.team === t).length;
    const suggesting = model.focused && model.query === '';

    const move = (key: string): string | undefined => {
      if (results.length === 0) {
        return undefined;
      }
      const i = Math.max(
        0,
        results.findIndex((r) => r.id === active?.id),
      );
      if (key === 'ArrowDown') {
        return results[Math.min(results.length - 1, i + 1)]?.id;
      }
      if (key === 'ArrowUp') {
        return results[Math.max(0, i - 1)]?.id;
      }
      if (key === 'Home') {
        return results[0]?.id;
      }
      if (key === 'End') {
        return results.at(-1)?.id;
      }
      return undefined;
    };

    const facet = (
      id: string,
      label: string,
      count: number,
      checked: boolean,
      onChange: (on: boolean) => typeof BlockSearchResultsState.BlockSearchResultsMessage.Type,
    ) =>
      h.div.key(id).children(
        h.label
          .attr('for', id)
          .class(css(web.facetLabel, count === 0 && !checked && web.facetMuted))
          .children(
            WebCheckbox.checkbox(h, { key: id, id, checked, onCheckedChange: onChange }),
            h.span.class(css(web.facetName, blockChromeWeb.truncate)).children(label),
            h.span
              .class(css(web.mutedXs, blockChromeWeb.tabular))
              .children(
                rollingNumber(h, { key: `facet-${id}-${label}`, text: String(count) }),
                h.span
                  .class(css(blockChromeWeb.srOnly))
                  .children(count === 1 ? ' result' : ' results'),
              ),
          ),
      );

    const sidebar = h.aside
      .attr('aria-label', 'Filters')
      .class(css(web.sidebar))
      .children(
        h.fieldset.class(css(web.fieldset)).children(
          h.legend.class(css(web.legend)).children('Type'),
          BlockSearchResultsState.SEARCH_KINDS.map((k) =>
            facet(
              `search-type-${k.id}`,
              k.label,
              typeCount(k.id),
              model.types.includes(k.id),
              (on) =>
                BlockSearchResultsState.BlockSearchResultsMessage.ToggledType({ id: k.id, on }),
            ),
          ),
        ),
        h.fieldset.class(css(web.fieldset)).children(
          h.legend.class(css(web.legend)).children('Team'),
          BlockSearchResultsState.SEARCH_TEAMS.map((t) =>
            facet(
              `search-team-${t.replace(' ', '-').toLowerCase()}`,
              t,
              teamCount(t),
              model.teams.includes(t),
              (on) => BlockSearchResultsState.BlockSearchResultsMessage.ToggledTeam({ id: t, on }),
            ),
          ),
        ),
      );

    const resultRow = (item: SearchItem) => {
      const on = item.id === active?.id;
      return h.li
        .key(item.id)
        .attr('id', optionId(item.id))
        .attr('role', 'option')
        .attr('aria-selected', on ? 'true' : 'false')
        .class(css(web.resultRow, on && web.resultRowOn))
        .on('click', BlockSearchResultsState.BlockSearchResultsMessage.Selected({ id: item.id }))
        .children(
          h.span
            .class(css(web.resultIcon))
            .children(BlockSearchResultsParts.searchKindIcon(h, item.kind)),
          h.span
            .class(css(web.resultCopy))
            .children(
              h.span
                .class(css(web.resultTitle, blockChromeWeb.truncate))
                .children(
                  BlockSearchResultsParts.renderHighlight(
                    h,
                    item.title,
                    model.query,
                    `t-${item.id}`,
                  ),
                ),
              h.span
                .class(css(web.resultBlurb))
                .children(
                  BlockSearchResultsParts.renderHighlight(
                    h,
                    item.blurb,
                    model.query,
                    `b-${item.id}`,
                  ),
                ),
              h.span
                .class(css(web.resultMeta, blockChromeWeb.truncate))
                .children(
                  `${item.path}. ${item.who}, ${BlockSearchResultsState.searchAge(item.days)}`,
                ),
            ),
        );
    };

    const list = h.div.class(css(web.listCol)).children(
      h.div.class(css(web.listHead)).children(
        h.p
          .class(css(web.countText))
          .attr('role', 'status')
          .children(
            h.span
              .class(css(web.countStrong))
              .children(rollingNumber(h, { key: 'result-count', text: String(results.length) })),
            ` ${results.length === 1 ? 'result' : 'results'}`,
          ),
        toggleGroup(h, {
          key: 'search-sort',
          type: 'single',
          value: model.sort,
          onValueChange: (v) =>
            v === '' || globalThis.Array.isArray(v)
              ? undefined
              : BlockSearchResultsState.BlockSearchResultsMessage.SetSort({ value: v }),
          className: css(web.sortGroup),
          attrs: { 'aria-label': 'Sort results' },
          view: (g) =>
            g
              .root()
              .children(
                BlockSearchResultsState.SEARCH_SORTS.map((s) =>
                  g.item(s.value, { className: css(web.sortItem) }).children(s.label),
                ),
              ),
        }),
      ),
      results.length === 0
        ? h.div
            .key('empty')
            .class(css(web.emptyBox))
            .children(
              h.p.class(css(web.emptyTitle)).children(`No results for “${model.query.trim()}”`),
              h.p.class(css(web.emptySub)).children('Try fewer words, or clear a filter.'),
            )
        : h.div
            .key('list')
            .class(css(web.listPad))
            .children(
              h.ul
                .attr('role', 'listbox')
                .attr('aria-label', 'Results')
                .attr('tabindex', '0')
                .attr('aria-activedescendant', active ? optionId(active.id) : undefined)
                .class(css(web.listbox))
                .on(
                  'keydown',
                  ({ key }: { readonly key: string }) => {
                    const to = move(key);
                    return to === undefined
                      ? undefined
                      : BlockSearchResultsState.BlockSearchResultsMessage.MovedSelection({ to });
                  },
                  { preventDefault: false },
                )
                .children(results.map(resultRow)),
            ),
    );

    return h.section
      .class(css(blockChrome.card, web.cardContainer), h.props.className)
      .attr('aria-label', 'Search Fernhill')
      .onMount(BlockSearchResultsParts.SlashFocus({}))
      .children(
        h.div.class(css(web.topBar)).children(
          h.h2.class(css(blockChrome.title)).children('Search Fernhill'),
          h.div.class(css(web.searchWrap)).children(
            icon(h, { icon: Search, size: 16, className: css(web.mutedIcon) }),
            h.div.class(css(web.searchInputBox)).children(
              input(h, { className: css(web.searchInput) })
                .attr('type', 'search')
                .attr('role', 'combobox')
                .attr('aria-label', 'Search documents, people and files')
                .attr('aria-expanded', suggesting ? 'true' : 'false')
                .attr('aria-controls', suggesting ? 'search-suggestions' : undefined)
                .attr(
                  'aria-activedescendant',
                  suggesting && model.suggest >= 0
                    ? `search-suggestion-${model.suggest}`
                    : undefined,
                )
                .attr('autocomplete', 'off')
                .attr('spellcheck', 'false')
                .attr('placeholder', 'Search documents, people and files')
                .value(model.query)
                .on('input', ({ value }: { readonly value: string }) =>
                  BlockSearchResultsState.BlockSearchResultsMessage.Typed({ value }),
                )
                .on('focus', BlockSearchResultsState.BlockSearchResultsMessage.Focused())
                .on('blur', BlockSearchResultsState.BlockSearchResultsMessage.Blurred())
                .on('keydown', ({ key }: { readonly key: string }) => {
                  let msg:
                    | typeof BlockSearchResultsState.BlockSearchResultsMessage.Type
                    | undefined;
                  if (suggesting) {
                    if (key === 'ArrowDown') {
                      msg = BlockSearchResultsState.BlockSearchResultsMessage.MovedSuggestion({
                        delta: 1,
                      });
                    } else if (key === 'ArrowUp') {
                      msg = BlockSearchResultsState.BlockSearchResultsMessage.MovedSuggestion({
                        delta: -1,
                      });
                    } else if (key === 'Enter' && model.suggest >= 0) {
                      const picked = BlockSearchResultsState.SEARCH_SUGGESTIONS[model.suggest];
                      if (picked !== undefined) {
                        msg = BlockSearchResultsState.BlockSearchResultsMessage.PickedSuggestion({
                          text: picked.text,
                        });
                      }
                    }
                  } else if (key === 'Escape' && model.query !== '') {
                    msg = BlockSearchResultsState.BlockSearchResultsMessage.Cleared();
                  }
                  return msg;
                }),
              suggesting ? BlockSearchResultsParts.renderWebSuggestions(h, model.suggest) : '',
            ),
            h.span.class(css(web.slashSlot)).children(
              model.query === ''
                ? h.kbd
                    .key('slash')
                    .attr('aria-hidden', 'true')
                    .class(css(web.slashKbd))
                    .children('/')
                : button(h, {
                    variant: 'ghost',
                    size: 'icon-sm',
                    onPress: BlockSearchResultsState.BlockSearchResultsMessage.Cleared(),
                  })
                    .key('clear')
                    .attr('aria-label', 'Clear search')
                    .children(icon(h, { icon: X, size: 16 })),
            ),
          ),
        ),
        h.div
          .class(css(web.mainGrid))
          .children(
            sidebar,
            list,
            BlockSearchResultsParts.renderWebSearchPreview(h, active, model.query, model.opened),
          ),
      );
  },
});

export function blockSearchResults<M>(h: Html.H<M>, options: BlockSearchResultsOptions = {}) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: options.className === undefined ? {} : { className: options.className },
  });
}
