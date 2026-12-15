import { Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import type { BlockSearchResultsOptions } from '@repo/design-system/ui/block-search-results-options';
import * as BlockSearchResultsState from '@repo/design-system/ui/block-search-results-state';
import type {
  SearchFilters,
  SearchItem,
  SearchKind,
  SearchTeam,
} from '@repo/design-system/ui/block-search-results-state';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import * as NativeCheckbox from '@repo/design-system/ui/native/checkbox';
import { icon } from '@repo/design-system/ui/native/icon';
import { input } from '@repo/design-system/ui/native/input';
import * as BlockSearchResultsParts from '@repo/design-system/ui/native/internal/block-search-results-parts';
import { rollingNumber } from '@repo/design-system/ui/native/rolling-number';
import { blockChrome } from '@repo/design-system/ui/native/styles/block-chrome';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { toggleGroup } from '@repo/design-system/ui/native/toggle-group';
import { Search, X } from 'lucide';

const sp = NativeTokens.nativeMetrics.spacing;

const Control = Native.component({
  ...BlockSearchResultsState.blockSearchResultsSpec,
  reads: Theme.nativeThemeReads,
}).make({
  ...BlockSearchResultsState.blockSearchResultsState,
  view: (h, model) => {
    const t = h.reads.theme;
    const chrome = blockChrome(t);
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
    const teamCount = (team: SearchTeam) =>
      BlockSearchResultsState.SEARCH_ITEMS.filter(
        BlockSearchResultsState.searchPass(filters, 'teams'),
      ).filter((i) => i.team === team).length;
    const suggesting = model.focused && model.query === '';

    const facetRow = (
      id: string,
      label: string,
      count: number,
      checked: boolean,
      onChange: (on: boolean) => typeof BlockSearchResultsState.BlockSearchResultsMessage.Type,
    ) =>
      h.view
        .key(id)
        .style({
          flexDirection: 'row',
          alignItems: 'center',
          gap: sp * 2,
          minHeight: 36,
          paddingHorizontal: sp * 2,
        })
        .children(
          NativeCheckbox.checkbox(h, {
            key: id,
            id,
            checked,
            attrs: { 'aria-label': label },
            onCheckedChange: onChange,
          }),
          h.text
            .style({
              flex: 1,
              fontFamily: NativeTokens.nativeMetrics.fontFamily,
              fontSize: sp * 3.5,
              color: count === 0 && !checked ? t.fgMuted : t.fg,
            })
            .children(label),
          h.text
            .style({
              fontFamily: NativeTokens.nativeMetrics.fontFamily,
              fontSize: NativeTokens.nativeMetrics.textCaption,
              color: t.fgMuted,
            })
            .children(String(count)),
        );

    const resultRow = (item: SearchItem) => {
      const on = item.id === active?.id;
      return Pressable(h, {
        onPress: BlockSearchResultsState.BlockSearchResultsMessage.Selected({ id: item.id }),
        props: { pressedStyle: { opacity: 0.8 } },
      })
        .key(item.id)
        .prop('accessible', true)
        .prop('accessibilityRole', 'button')
        .prop('accessibilityLabel', item.title)
        .prop('accessibilityState', { selected: on })
        .style({
          flexDirection: 'row',
          gap: sp * 3,
          borderRadius: sp * 2.5,
          padding: sp * 3,
          backgroundColor: on ? t.press : 'transparent',
        })
        .children(
          h.view
            .style({ marginTop: 2 })
            .children(BlockSearchResultsParts.nativeSearchKindIcon(h, item.kind)),
          h.view.style({ flex: 1, minWidth: 0, gap: 2 }).children(
            BlockSearchResultsParts.renderNativeHighlight(
              h,
              item.title,
              model.query,
              `t-${item.id}`,
              {
                fontFamily: NativeTokens.nativeMetrics.fontFamily,
                fontSize: sp * 3.5,
                fontWeight: '500',
                color: t.fg,
              },
              1,
            ),
            BlockSearchResultsParts.renderNativeHighlight(
              h,
              item.blurb,
              model.query,
              `b-${item.id}`,
              {
                fontFamily: NativeTokens.nativeMetrics.fontFamily,
                fontSize: sp * 3.5,
                color: t.fgMuted,
              },
              2,
            ),
            h.text
              .prop('numberOfLines', 1)
              .style({
                fontFamily: NativeTokens.nativeMetrics.fontFamily,
                fontSize: NativeTokens.nativeMetrics.textCaption,
                color: t.fgMuted,
              })
              .children(
                `${item.path}. ${item.who}, ${BlockSearchResultsState.searchAge(item.days)}`,
              ),
          ),
        );
    };

    return h.view.style(chrome.card.view).children(
      h.view
        .style({
          ...chrome.header.view,
          flexDirection: 'column',
          alignItems: 'stretch',
          gap: sp * 3,
        })
        .children(
          h.text.style(chrome.title.text).children('Search Fernhill'),
          h.view.style({ flexDirection: 'row', alignItems: 'center', gap: sp * 2 }).children(
            icon(h, { icon: Search, size: 16, color: t.fgMuted }),
            input(h)
              .style({ flex: 1, backgroundColor: t.bg })
              .prop('accessibilityLabel', 'Search documents, people and files')
              .prop('placeholder', 'Search documents, people and files')
              .value(model.query)
              .on('input', ({ value }: { readonly value: string }) =>
                BlockSearchResultsState.BlockSearchResultsMessage.Typed({ value }),
              )
              .on('focus', BlockSearchResultsState.BlockSearchResultsMessage.Focused())
              .on('blur', BlockSearchResultsState.BlockSearchResultsMessage.Blurred()),
            model.query !== '' &&
              Pressable(h, {
                onPress: BlockSearchResultsState.BlockSearchResultsMessage.Cleared(),
                props: { pressedStyle: { opacity: 0.7 } },
              })
                .key('clear')
                .prop('accessible', true)
                .prop('accessibilityRole', 'button')
                .prop('accessibilityLabel', 'Clear search')
                .style({ width: 32, height: 32, alignItems: 'center', justifyContent: 'center' })
                .children(icon(h, { icon: X, size: 16, color: t.fgMuted })),
          ),
          suggesting && BlockSearchResultsParts.renderNativeSuggestions(h),
        ),
      h.view
        .style({ ...chrome.divider.view, flexDirection: 'row', padding: sp * 4, gap: sp * 4 })
        .children(
          h.view.style({ flex: 1, gap: 2 }).children(
            h.text
              .style({
                paddingHorizontal: sp * 2,
                marginBottom: sp,
                fontFamily: NativeTokens.nativeMetrics.fontFamily,
                fontSize: NativeTokens.nativeMetrics.textCaption,
                fontWeight: '500',
                color: t.fgMuted,
              })
              .children('Type'),
            BlockSearchResultsState.SEARCH_KINDS.map((k) =>
              facetRow(
                `search-type-${k.id}`,
                k.label,
                typeCount(k.id),
                model.types.includes(k.id),
                (on) =>
                  BlockSearchResultsState.BlockSearchResultsMessage.ToggledType({ id: k.id, on }),
              ),
            ),
          ),
          h.view.style({ flex: 1, gap: 2 }).children(
            h.text
              .style({
                paddingHorizontal: sp * 2,
                marginBottom: sp,
                fontFamily: NativeTokens.nativeMetrics.fontFamily,
                fontSize: NativeTokens.nativeMetrics.textCaption,
                fontWeight: '500',
                color: t.fgMuted,
              })
              .children('Team'),
            BlockSearchResultsState.SEARCH_TEAMS.map((team) =>
              facetRow(
                `search-team-${team.replace(' ', '-').toLowerCase()}`,
                team,
                teamCount(team),
                model.teams.includes(team),
                (on) =>
                  BlockSearchResultsState.BlockSearchResultsMessage.ToggledTeam({ id: team, on }),
              ),
            ),
          ),
        ),
      h.view.style({ ...chrome.divider.view, padding: sp * 3, gap: sp * 2 }).children(
        h.view
          .style({
            flexDirection: 'row',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: sp * 2,
            paddingHorizontal: sp,
          })
          .children(
            h.view.style({ flexDirection: 'row', alignItems: 'center', gap: 4 }).children(
              rollingNumber(h, { key: 'result-count', text: String(results.length) }),
              h.text
                .style({
                  fontFamily: NativeTokens.nativeMetrics.fontFamily,
                  fontSize: sp * 3.5,
                  color: t.fgMuted,
                })
                .children(results.length === 1 ? 'result' : 'results'),
            ),
            toggleGroup(h, {
              key: 'search-sort',
              type: 'single',
              value: model.sort,
              onValueChange: (v) =>
                v === '' || globalThis.Array.isArray(v)
                  ? undefined
                  : BlockSearchResultsState.BlockSearchResultsMessage.SetSort({ value: v }),
              attrs: { 'aria-label': 'Sort results' },
              view: (g) =>
                g
                  .root()
                  .children(
                    BlockSearchResultsState.SEARCH_SORTS.map((s) =>
                      g.item(s.value).children(s.label),
                    ),
                  ),
            }),
          ),
        results.length === 0
          ? h.view
              .key('empty')
              .style({ alignItems: 'center', paddingVertical: sp * 10, gap: sp })
              .children(
                h.text
                  .style({
                    fontFamily: NativeTokens.nativeMetrics.fontFamily,
                    fontSize: sp * 3.5,
                    fontWeight: '500',
                    color: t.fg,
                  })
                  .children(`No results for “${model.query.trim()}”`),
                h.text
                  .style({
                    fontFamily: NativeTokens.nativeMetrics.fontFamily,
                    fontSize: sp * 3.5,
                    color: t.fgMuted,
                  })
                  .children('Try fewer words, or clear a filter.'),
              )
          : h.view.key('list').children(results.map(resultRow)),
      ),
      BlockSearchResultsParts.renderNativeSearchPreview(h, active, model.query, model.opened),
    );
  },
});

export function blockSearchResults<M>(h: ThemedH<M>, options: BlockSearchResultsOptions = {}) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: options.className === undefined ? {} : { className: options.className },
  });
}
