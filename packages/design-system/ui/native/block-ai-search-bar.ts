import { Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import * as AgentKit from '@repo/design-system/ui/agent-kit';
import * as BlockAiSearchBarData from '@repo/design-system/ui/block-ai-search-bar-data';
import type { Entry } from '@repo/design-system/ui/block-ai-search-bar-data';
import type { BlockAiSearchBarOptions } from '@repo/design-system/ui/block-ai-search-bar-options';
import * as BlockAiSearchBarState from '@repo/design-system/ui/block-ai-search-bar-state';
import { copyButton } from '@repo/design-system/ui/native/copy-button';
import { icon } from '@repo/design-system/ui/native/icon';
import * as InternalAgentKit from '@repo/design-system/ui/native/internal/agent-kit';
import { nativeColor } from '@repo/design-system/ui/native/internal/block-color';
import { agentKit } from '@repo/design-system/ui/native/styles/agent-kit';
import { blockAiSearchBar as blockAiSearchBarStyles } from '@repo/design-system/ui/native/styles/block-ai-search-bar';
import { textField } from '@repo/design-system/ui/native/styles/text-field';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { Match } from 'effect';
import type { View as Ui } from 'effect/ui';
import { Clock, Search, Sparkles, X } from 'lucide';

type H = ThemedH<typeof BlockAiSearchBarState.SearchMessage.Type>;
type View = ReturnType<typeof BlockAiSearchBarState.searchView>;
type Body = (Ui.Content<typeof BlockAiSearchBarState.SearchMessage.Type, never> | string)[];

const textOf = (s: { readonly view: object; readonly text: object }) => ({ ...s.view, ...s.text });

/** A row that is a press target with its own spoken label. */
const pressRow = (h: H, i: number, e: Entry, label: string, active: boolean) => {
  const s = blockAiSearchBarStyles(h.reads.theme);
  return Pressable(h, { onPress: BlockAiSearchBarState.SearchMessage.Chose({ index: i }) })
    .key(`row-${i}-${e.type}-${BlockAiSearchBarData.textOf(e)}`)
    .prop('accessible', true)
    .prop('accessibilityRole', 'button')
    .prop('accessibilityLabel', label)
    .prop('accessibilityState', { selected: active })
    .style({
      ...s.row.view,
      ...(e.type === 'record' ? s.rowRecord.view : {}),
      ...(active ? s.rowActive.view : {}),
    });
};

/** The title with the part the query matched on a wash. */
const title = (h: H, text: string, query: string) => {
  const { before, match, after } = BlockAiSearchBarData.splitMatch(text, query);
  return match === ''
    ? [text]
    : [
        before,
        h.text
          .style({
            backgroundColor: nativeColor(`${AgentKit.toneColors.amber.solid}33`),
            color: h.reads.theme.fg,
          })
          .children(match),
        after,
      ];
};

const rowFor = (h: H, e: Entry, i: number, active: boolean, query: string) => {
  const s = blockAiSearchBarStyles(h.reads.theme);
  const { theme } = h.reads;
  return Match.value(e).pipe(
    Match.discriminator('type')('record', (entry) => {
      const badge = BlockAiSearchBarData.BADGE[entry.record.kind];
      return pressRow(
        h,
        i,
        entry,
        `${badge.label}: ${entry.record.title}, ${entry.record.meta}`,
        active,
      ).children(
        h.view.style(s.rowText.view).children(
          h.text
            .prop('numberOfLines', 1)
            .style(textOf(s.rowTitle))
            .children(...title(h, entry.record.title, query)),
          h.text.prop('numberOfLines', 1).style(textOf(s.rowMeta)).children(entry.record.meta),
        ),
        h.view
          .style({ ...s.badge.view, backgroundColor: nativeColor(badge.wash) })
          .children(
            h.text.style({ ...s.badge.text, color: nativeColor(badge.ink) }).children(badge.label),
          ),
      );
    }),
    Match.discriminator('type')('ask', (entry) =>
      pressRow(h, i, entry, `Ask Fernhill about ${query.trim()}`, active).children(
        icon(h, { icon: Sparkles, size: 16, color: theme.accent }),
        h.text
          .prop('numberOfLines', 1)
          .style({ ...s.rowText.view, ...s.rowTitle.text })
          .children(`Ask Fernhill about “${query.trim()}”`),
      ),
    ),
    Match.orElse((entry) =>
      pressRow(
        h,
        i,
        entry,
        `${entry.type === 'recent' ? 'Recent search' : 'Try'}: ${entry.query}`,
        active,
      ).children(
        icon(h, { icon: entry.type === 'recent' ? Clock : Search, size: 16, color: theme.fgMuted }),
        h.text
          .prop('numberOfLines', 1)
          .style({ ...s.rowText.view, ...s.rowTitle.text })
          .children(entry.query),
      ),
    ),
  );
};

const label = (h: H, text: string) => {
  const s = blockAiSearchBarStyles(h.reads.theme);
  return h.text
    .key(`label-${text}`)
    .prop('accessibilityRole', 'header')
    .style(textOf(s.label))
    .children(text);
};

const list = (h: H, v: View, active: number) => {
  const s = blockAiSearchBarStyles(h.reads.theme);
  const out = [];
  const at = (e: Entry, i: number) => rowFor(h, e, i, active === i, v.query);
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
    out.push(h.view.key('ask-wrap').style(s.askWrap.view).children(at(ask, 0)));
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
      h.text
        .key('empty')
        .style(textOf(s.empty))
        .children('No records match. Ask Fernhill instead.'),
    );
  }
  return out;
};

const answerText = (h: H, v: View) => {
  const s = blockAiSearchBarStyles(h.reads.theme);
  const body: Body = [];
  for (const [i, p] of v.shown.entries()) {
    if ('t' in p) {
      body.push(p.t);
    } else {
      const record = v.found[p.c - 1];
      body.push(
        h.text
          .key(`c-${i}`)
          .prop('accessibilityLabel', `Record ${p.c}: ${record?.title ?? ''}`)
          .style({ ...s.cite.text, backgroundColor: h.reads.theme.bg })
          .children(` ${p.c} `),
        ' ',
      );
    }
  }
  if (v.running && v.shown.length > 0) {
    body.push(InternalAgentKit.caret(h));
  }
  return h.text
    .prop('accessibilityLiveRegion', 'polite')
    .style({ ...s.answerText.view, ...s.answerText.text })
    .children(
      v.shown.length === 0
        ? [h.text.style({ color: h.reads.theme.fgMuted }).children('Reading records')]
        : body,
    );
};

const answerCard = (h: H, v: View, answer: string) => {
  const s = blockAiSearchBarStyles(h.reads.theme);
  const { theme } = h.reads;
  return answer === 'none'
    ? null
    : h.view
        .key('answer')
        .style({ ...s.answer.view, backgroundColor: `${theme.bg}99` })
        .children(
          icon(h, { icon: Sparkles, size: 16, color: theme.accent }),
          answerText(h, v),
          h.view.style(s.answerActions.view).children(
            v.running
              ? InternalAgentKit.iconButton(h, {
                  variant: 'ghost',
                  px: 8,
                  label: 'Stop the answer',
                  onPress: BlockAiSearchBarState.SearchMessage.Stopped(),
                })
                  .key('stop')
                  .children(InternalAgentKit.stopGlyph(h, theme.fg))
              : copyButton(h, {
                  key: 'copy-answer',
                  value: BlockAiSearchBarData.plainAnswer(v.pieces),
                  label: 'Copy the answer',
                  variant: 'plain',
                }),
            InternalAgentKit.iconButton(h, {
              variant: 'ghost',
              px: 8,
              label: 'Dismiss the answer',
              onPress: BlockAiSearchBarState.SearchMessage.Dismissed(),
            })
              .key('dismiss')
              .children(icon(h, { icon: X, size: 14, color: theme.fgMuted })),
          ),
        );
};

const Control = Native.component({
  ...BlockAiSearchBarState.searchSpec,
  reads: Theme.nativeThemeReads,
}).make({
  ...BlockAiSearchBarState.searchState,
  view: (h, model) => {
    const s = blockAiSearchBarStyles(h.reads.theme);
    const tf = textField(h.reads.theme);
    const kit = agentKit(h.reads.theme);
    const v = BlockAiSearchBarState.searchView(model, true);
    const { theme } = h.reads;
    return h.view
      .prop('accessibilityLabel', 'Search with answers')
      .style(kit.surface.view)
      .children(
        h.view.style(s.header.view).children(
          icon(h, { icon: Search, size: 16, color: theme.fgMuted }),
          h.input
            .prop('accessibilityLabel', 'Search Fernhill')
            .prop('placeholder', 'Search patients, bookings and guides')
            .prop('placeholderTextColor', tf.field.placeholderTextColor)
            .prop('returnKeyType', 'search')
            .prop('autoCorrect', false)
            .prop('autoCapitalize', 'none')
            .value(v.query)
            .style({ ...tf.field.view, ...tf.field.text, ...s.field.view, ...s.field.text })
            .on('input', ({ value }: { readonly value: string }) =>
              BlockAiSearchBarState.SearchMessage.Typed({ value }),
            )
            .on('submit', () => BlockAiSearchBarState.SearchMessage.Entered()),
          v.searching &&
            InternalAgentKit.iconButton(h, {
              variant: 'ghost',
              px: 8,
              label: 'Clear the search',
              onPress: BlockAiSearchBarState.SearchMessage.Cleared(),
            })
              .key('clear')
              .children(icon(h, { icon: X, size: 14, color: theme.fgMuted })),
        ),
        h.scroll
          .prop('nestedScrollEnabled', true)
          .prop('keyboardShouldPersistTaps', 'handled')
          .style(s.body.view)
          .children(answerCard(h, v, model.answer), ...list(h, v, model.active)),
        h.text.prop('accessibilityLiveRegion', 'polite').style(textOf(s.footer)).children(v.footer),
      );
  },
});

/**
 * Search with answers: search patients, bookings and guides as you type, and
 * ask for a short cited answer above the results. The answer is canned text
 * built from the records that matched, arriving one word at a time on a beat
 * the model asks for only while it runs. A tap on a row runs it, the keyboard's
 * search key asks, and Stop ends the answer at once.
 */
export function blockAiSearchBar<M>(h: ThemedH<M>, options: BlockAiSearchBarOptions = {}) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      ...(options.className === undefined ? {} : { className: options.className }),
      ...(options.wordMs === undefined ? {} : { wordMs: options.wordMs }),
      reducedMotion: options.reducedMotion ?? h.reads.theme.reducedMotion,
    },
  });
}
