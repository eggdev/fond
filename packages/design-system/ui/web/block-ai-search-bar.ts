import * as AgentKit from '@repo/design-system/ui/agent-kit';
import * as BlockAiSearchBarData from '@repo/design-system/ui/block-ai-search-bar-data';
import type { Entry } from '@repo/design-system/ui/block-ai-search-bar-data';
import type { BlockAiSearchBarOptions } from '@repo/design-system/ui/block-ai-search-bar-options';
import * as BlockAiSearchBarState from '@repo/design-system/ui/block-ai-search-bar-state';
import { blockAiSearchBar as styles } from '@repo/design-system/ui/styles/block-ai-search-bar';
import { blockChrome } from '@repo/design-system/ui/styles/block-chrome';
import { textField } from '@repo/design-system/ui/styles/text-field';
import { copyButton } from '@repo/design-system/ui/web/copy-button';
import { icon } from '@repo/design-system/ui/web/icon';
import * as InternalAgentKit from '@repo/design-system/ui/web/internal/agent-kit';
import { searchFocusMover } from '@repo/design-system/ui/web/internal/block-ai-search-bar-mount';
import { blockAiSearchBarWeb as web } from '@repo/design-system/ui/web/internal/block-ai-search-bar.stylex';
import * as stylex from '@stylexjs/stylex';
import { Match } from 'effect';
import type { View as Ui } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { Clock, Search, Sparkles, X } from 'lucide';

type H = Html.H<typeof BlockAiSearchBarState.SearchMessage.Type>;
type View = ReturnType<typeof BlockAiSearchBarState.searchView>;
type Body = (Ui.Content<typeof BlockAiSearchBarState.SearchMessage.Type, never> | string)[];

const optionId = (i: number) => `search-option-${i}`;
const MARK = `color-mix(in oklab, ${AgentKit.toneColors.amber.solid} 20%, transparent)`;

const title = (h: H, text: string, query: string) => {
  const { before, match, after } = BlockAiSearchBarData.splitMatch(text, query);
  return match === ''
    ? [text]
    : [
        before,
        h.mark
          .class(InternalAgentKit.css(styles.mark))
          .style({ backgroundColor: MARK, color: 'var(--fg)' })
          .children(match),
        after,
      ];
};

const rowBody = (h: H, e: Entry, query: string) =>
  Match.value(e).pipe(
    Match.discriminator('type')('record', (entry) => {
      const badge = BlockAiSearchBarData.BADGE[entry.record.kind];
      return [
        h.span
          .class(InternalAgentKit.css(styles.rowText))
          .children(
            h.span
              .class(InternalAgentKit.css(styles.rowTitle, web.truncate))
              .children(...title(h, entry.record.title, query)),
            h.span
              .class(InternalAgentKit.css(styles.rowMeta, web.truncate))
              .children(entry.record.meta),
          ),
        h.span
          .class(InternalAgentKit.css(styles.badge))
          .style({ backgroundColor: badge.wash, color: badge.ink })
          .children(badge.label),
      ];
    }),
    Match.discriminator('type')('ask', () => [
      icon(h, {
        icon: Sparkles,
        size: 16,
        color: 'var(--accent)',
        className: InternalAgentKit.css(styles.rowIcon),
      }),
      h.span
        .class(InternalAgentKit.css(styles.rowText, styles.rowTitle, web.truncate))
        .children(`Ask Fernhill about “${query.trim()}”`),
      h.kbd.class(InternalAgentKit.css(styles.kbd)).children('Enter'),
    ]),
    Match.orElse((entry) => [
      icon(h, {
        icon: entry.type === 'recent' ? Clock : Search,
        size: 16,
        color: 'var(--fg-muted)',
        className: InternalAgentKit.css(styles.rowIcon),
      }),
      h.span
        .class(InternalAgentKit.css(styles.rowText, styles.rowTitle, web.truncate))
        .children(entry.query),
    ]),
  );

const row = (h: H, e: Entry, i: number, active: boolean, query: string) =>
  h.div
    .key(`row-${i}-${e.type}-${BlockAiSearchBarData.textOf(e)}`)
    .attr('id', optionId(i))
    .attr('role', 'option')
    .attr('aria-selected', active ? 'true' : 'false')
    .class(
      InternalAgentKit.css(
        styles.row,
        web.row,
        e.type === 'record' && styles.rowRecord,
        active && styles.rowActive,
      ),
    )
    .on('pointermove', BlockAiSearchBarState.SearchMessage.Hovered({ index: i }))
    .on('click', BlockAiSearchBarState.SearchMessage.Chose({ index: i }))
    .children(...rowBody(h, e, query));

const label = (h: H, text: string) =>
  h.p
    .key(`label-${text}`)
    .attr('role', 'presentation')
    .class(InternalAgentKit.css(styles.label))
    .children(text);

const list = (h: H, v: View, active: number) => {
  const out: Body = [];
  const at = (e: Entry, i: number) => row(h, e, i, active === i, v.query);
  if (!v.searching) {
    out.push(label(h, 'Recent'));
    for (const [i, e] of v.entries.entries()) {
      if (e.type === 'recent') {
        out.push(at(e, i));
      }
    }
    out.push(label(h, 'Try'));
    for (const [i, e] of v.entries.entries()) {
      if (e.type === 'try') {
        out.push(at(e, i));
      }
    }
    return out;
  }
  const ask = v.entries[0];
  if (ask !== undefined) {
    out.push(
      h.div.key('ask-wrap').class(InternalAgentKit.css(styles.askWrap)).children(at(ask, 0)),
    );
  }
  for (const kind of BlockAiSearchBarData.KINDS) {
    const inKind = v.entries
      .map((e, i) => ({ e, i }))
      .filter(({ e }) => e.type === 'record' && e.record.kind === kind);
    if (inKind.length > 0) {
      out.push(label(h, kind), ...inKind.map(({ e, i }) => at(e, i)));
    }
  }
  if (v.found.length === 0) {
    out.push(
      h.p
        .key('empty')
        .class(InternalAgentKit.css(styles.empty))
        .children('No records match. Ask Fernhill instead.'),
    );
  }
  return out;
};

const answerBody = (h: H, v: View) => {
  const body: Body = [];
  for (const [i, p] of v.shown.entries()) {
    if ('t' in p) {
      body.push(p.t);
    } else {
      const record = v.found[p.c - 1];
      body.push(
        h.span
          .key(`c-${i}`)
          .class(InternalAgentKit.css(web.nowrap))
          .children(
            h.button
              .key(`cite-${p.c}`)
              .attr('type', 'button')
              .attr('aria-label', `Record ${p.c}: ${record?.title ?? ''}`)
              .class(InternalAgentKit.css(styles.cite, web.cite))
              .on('click', BlockAiSearchBarState.SearchMessage.Hovered({ index: p.c }))
              .children(String(p.c)),
          ),
        ' ',
      );
    }
  }
  if (v.running && v.shown.length > 0) {
    body.push(InternalAgentKit.caret(h));
  }
  return body;
};

const answerCard = (h: H, v: View, model: { answer: string }) =>
  model.answer === 'none'
    ? ''
    : h.div
        .key('answer')
        .class(InternalAgentKit.css(styles.answer, web.answer))
        .children(
          icon(h, {
            icon: Sparkles,
            size: 16,
            color: 'var(--accent)',
            className: InternalAgentKit.css(
              styles.answerIcon,
              v.running && v.shown.length === 0 && web.pulse,
            ),
          }),
          h.p
            .attr('aria-live', 'polite')
            .class(InternalAgentKit.css(styles.answerText))
            .children(
              v.shown.length === 0
                ? [h.span.class(InternalAgentKit.css(styles.reading)).children('Reading records')]
                : answerBody(h, v),
            ),
          h.div.class(InternalAgentKit.css(styles.answerActions)).children(
            v.running
              ? InternalAgentKit.agentButton(h, {
                  variant: 'ghost',
                  height: 7,
                  square: true,
                  extra: [styles.sq7],
                })
                  .key('stop')
                  .attr('aria-label', 'Stop the answer')
                  .on('click', BlockAiSearchBarState.SearchMessage.Stopped())
                  .children(InternalAgentKit.stopGlyph(h))
              : copyButton(h, {
                  key: 'copy-answer',
                  value: BlockAiSearchBarData.plainAnswer(v.pieces),
                  label: 'Copy the answer',
                  variant: 'plain',
                }),
            InternalAgentKit.agentButton(h, {
              variant: 'ghost',
              height: 7,
              square: true,
              extra: [styles.sq7],
            })
              .key('dismiss')
              .attr('aria-label', 'Dismiss the answer')
              .on('click', BlockAiSearchBarState.SearchMessage.Dismissed())
              .children(icon(h, { icon: X, size: 14 })),
          ),
        );

const Control = Html.component(BlockAiSearchBarState.searchSpec).make({
  ...BlockAiSearchBarState.searchState,
  view: (h, model) => {
    const v = BlockAiSearchBarState.searchView(model);
    const hasActive = model.active >= 0 && model.active < v.entries.length;
    return h.section
      .attr('aria-label', 'Search with answers')
      .class(InternalAgentKit.css(blockChrome.card), h.props.className)
      .on(
        'keydown',
        ({ key }) => (key === 'Escape' ? BlockAiSearchBarState.SearchMessage.Escaped() : undefined),
        {
          preventDefault: false,
        },
      )
      .children(
        h.div
          .class(InternalAgentKit.css(styles.header))
          .onMount(searchFocusMover({ seq: model.focusSeq, target: 'input' }))
          .children(
            icon(h, {
              icon: Search,
              size: 16,
              color: 'var(--fg-muted)',
              className: InternalAgentKit.css(styles.searchIcon),
            }),
            h.input
              .class(stylex.props(textField.field, styles.field).className ?? '')
              .attr('data-focus', 'input')
              .attr('role', 'combobox')
              .attr('aria-label', 'Search Fernhill')
              .attr('aria-expanded', 'true')
              .attr('aria-controls', 'search-listbox')
              .attr('aria-autocomplete', 'list')
              .attr('aria-activedescendant', hasActive ? optionId(model.active) : undefined)
              .attr('placeholder', 'Search patients, bookings and guides')
              .attr('autocomplete', 'off')
              .attr('spellcheck', 'false')
              .value(v.query)
              .on('input', ({ value }) => BlockAiSearchBarState.SearchMessage.Typed({ value }))
              .on('keydown', ({ key }) => BlockAiSearchBarState.searchKey(key), {
                preventDefault: true,
              }),
            v.searching
              ? InternalAgentKit.agentButton(h, {
                  variant: 'ghost',
                  height: 7,
                  square: true,
                  extra: [styles.sq7],
                })
                  .key('clear')
                  .attr('aria-label', 'Clear the search')
                  .on('click', BlockAiSearchBarState.SearchMessage.Cleared())
                  .children(icon(h, { icon: X, size: 14 }))
              : '',
          ),
        h.div.class(InternalAgentKit.css(styles.body)).children(
          answerCard(h, v, model),
          h.div
            .attr('id', 'search-listbox')
            .attr('role', 'listbox')
            .attr('aria-label', v.searching ? 'Results' : 'Suggestions')
            .children(list(h, v, model.active)),
        ),
        h.p.attr('role', 'status').class(InternalAgentKit.css(styles.footer)).children(v.footer),
      );
  },
});

/**
 * Search with answers: search patients, bookings and guides as you type, and
 * ask for a short cited answer above the results. The answer is canned text
 * built from the records that matched, arriving one word at a time on a beat
 * the model asks for only while it runs. Escape stops it, then dismisses it,
 * then clears the search. The box is a combobox: the arrows move, Enter
 * opens, Escape clears.
 */
export function blockAiSearchBar<M>(h: Html.H<M>, options: BlockAiSearchBarOptions = {}) {
  const reducedMotion =
    options.reducedMotion ??
    (typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      ...(options.className === undefined ? {} : { className: options.className }),
      ...(options.wordMs === undefined ? {} : { wordMs: options.wordMs }),
      reducedMotion,
    },
  });
}
