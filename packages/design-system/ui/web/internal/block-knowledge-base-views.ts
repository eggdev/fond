import * as BlockKnowledgeBaseData from '@repo/design-system/ui/block-knowledge-base-data';
import type { KbHit, KbSource } from '@repo/design-system/ui/block-knowledge-base-data';
import * as BlockKnowledgeBaseState from '@repo/design-system/ui/block-knowledge-base-state';
import type { BlockKnowledgeBaseModel } from '@repo/design-system/ui/block-knowledge-base-state';
import { button } from '@repo/design-system/ui/web/button';
import { icon } from '@repo/design-system/ui/web/icon';
import { input } from '@repo/design-system/ui/web/input';
import { blockChromeWeb } from '@repo/design-system/ui/web/internal/block-chrome.stylex';
import { blockKnowledgeBaseWeb as web } from '@repo/design-system/ui/web/internal/block-knowledge-base.stylex';
import { rollingNumber } from '@repo/design-system/ui/web/rolling-number';
import { spinner } from '@repo/design-system/ui/web/spinner';
import { switchControl } from '@repo/design-system/ui/web/switch';
import * as stylex from '@stylexjs/stylex';
import { Match } from 'effect';
import type { View } from 'effect/ui';
import type { Html } from 'effect/ui/html';
import {
  ChevronDown,
  ChevronUp,
  CircleCheck,
  File,
  FolderOpen,
  Globe,
  Pause,
  Play,
  RotateCw,
  Search,
  X,
} from 'lucide';

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className;

const STAGE_PX = 41;

function sourceRight(
  h: Html.H<typeof BlockKnowledgeBaseState.BlockKnowledgeBaseMessage.Type>,
  s: KbSource,
) {
  return Match.value(s.state).pipe(
    Match.when('ready', () =>
      button(h, {
        variant: 'ghost',
        size: 'icon-sm',
        onPress: BlockKnowledgeBaseState.BlockKnowledgeBaseMessage.Remove({ id: s.id }),
      })
        .key(`remove-${s.id}`)
        .attr('aria-label', `Remove ${s.name} from the knowledge base`)
        .children(icon(h, { icon: CircleCheck, size: 16 }), icon(h, { icon: X, size: 14 })),
    ),
    Match.when('failed', () =>
      button(h, {
        variant: 'outline',
        size: 'sm',
        onPress: BlockKnowledgeBaseState.BlockKnowledgeBaseMessage.Retry({ id: s.id }),
      })
        .key(`retry-${s.id}`)
        .attr('aria-label', `Retry indexing ${s.name}`)
        .children(icon(h, { icon: RotateCw, size: 14 }), 'Retry'),
    ),
    Match.when('paused', () =>
      button(h, {
        variant: 'outline',
        size: 'sm',
        onPress: BlockKnowledgeBaseState.BlockKnowledgeBaseMessage.Resume({ id: s.id }),
      })
        .key(`resume-${s.id}`)
        .attr('aria-label', `Resume indexing ${s.name}`)
        .children(icon(h, { icon: Play, size: 14 }), `${s.progress}%`),
    ),
    Match.orElse(() =>
      h.span.class(css(web.sourceRight)).children(
        button(h, {
          variant: 'ghost',
          size: 'icon-sm',
          onPress: BlockKnowledgeBaseState.BlockKnowledgeBaseMessage.Pause({ id: s.id }),
        })
          .key(`pause-${s.id}`)
          .attr('aria-label', `Pause indexing ${s.name}`)
          .children(icon(h, { icon: Pause, size: 14 })),
        h.span
          .class(css(web.pctText))
          .children(rollingNumber(h, { key: `pct-${s.id}`, text: `${s.progress}%` })),
      ),
    ),
  );
}

export function kbSourcesTab(
  h: Html.H<typeof BlockKnowledgeBaseState.BlockKnowledgeBaseMessage.Type>,
  model: BlockKnowledgeBaseModel,
) {
  const addWebForm = h.form
    .key('web-form')
    .class(css(web.webForm))
    .attr('aria-label', 'Add a web page')
    .on('submit', BlockKnowledgeBaseState.BlockKnowledgeBaseMessage.AddWeb(), {
      preventDefault: true,
    })
    .children(
      h.label.attr('for', 'kb-url').class(css(web.webFormLabel)).children('Web address'),
      h.div.class(css(web.webFormRow)).children(
        input(h, { className: css(web.webInput) })
          .attr('id', 'kb-url')
          .attr('placeholder', 'help.fernhill.app/rooms')
          .value(model.url)
          .on('input', ({ value }: { readonly value: string }) =>
            BlockKnowledgeBaseState.BlockKnowledgeBaseMessage.Url({ value }),
          ),
        button(h, {
          size: 'sm',
          onPress: BlockKnowledgeBaseState.BlockKnowledgeBaseMessage.AddWeb(),
        }).children('Add page'),
        button(h, {
          variant: 'ghost',
          size: 'sm',
          onPress: BlockKnowledgeBaseState.BlockKnowledgeBaseMessage.AddWebClose(),
        }).children('Cancel'),
      ),
      h.p
        .attr('id', 'kb-url-error')
        .attr('role', 'alert')
        .class(css(web.webError))
        .children(model.urlError),
    );

  const undoBar =
    model.removed === null
      ? ''
      : h.div
          .key('undo')
          .class(css(web.undoBar))
          .children(
            h.span.children(`Removed ${model.removed.source.name}.`),
            button(h, {
              variant: 'ghost',
              size: 'sm',
              onPress: BlockKnowledgeBaseState.BlockKnowledgeBaseMessage.Undo(),
            }).children('Undo'),
          );

  return h.div.key('tab-sources').children(
    model.adding ? addWebForm : '',
    h.ul
      .attr('aria-label', 'Sources')
      .class(css(web.sourceList))
      .children(
        model.sources.map((s) => {
          let sourceIcon = File;
          if (s.kind === 'web') {
            sourceIcon = Globe;
          } else if (s.kind === 'folder') {
            sourceIcon = FolderOpen;
          }
          return h.li
            .key(`source-${s.id}`)
            .class(css(web.sourceRow))
            .children(
              icon(h, {
                icon: sourceIcon,
                size: 16,
                className: css(web.sourceIcon),
              }),
              h.div
                .class(css(web.sourceBody))
                .children(
                  h.p.class(css(web.sourceName)).children(s.name),
                  h.p
                    .class(css(web.sourceMeta, s.state === 'failed' && web.sourceMetaFailed))
                    .children(BlockKnowledgeBaseData.kbMetaOf(s)),
                  h.span
                    .class(css(blockChromeWeb.srOnly))
                    .children(BlockKnowledgeBaseData.kbStatusText(s)),
                ),
              h.span
                .attr('aria-hidden', 'true')
                .class(css(web.stageBars))
                .children(
                  BlockKnowledgeBaseData.KB_STAGE_COLORS.map((barColor, i) => {
                    const fill = Math.max(0, Math.min(1, (s.progress - i * 25) / 25));
                    return h.span
                      .key(`stage-${s.id}-${i}`)
                      .class(css(web.stageBar, s.state === 'paused' && web.stageBarPaused))
                      .style({
                        width: `${Math.round(fill * STAGE_PX)}px`,
                        backgroundColor: barColor,
                      });
                  }),
                ),
              h.div.class(css(web.sourceRight)).children(sourceRight(h, s)),
            );
        }),
      ),
    undoBar,
  );
}

export function kbTestTab(
  h: Html.H<typeof BlockKnowledgeBaseState.BlockKnowledgeBaseMessage.Type>,
  model: BlockKnowledgeBaseModel,
  searchableCount: number,
) {
  const hits =
    model.asked === ''
      ? []
      : BlockKnowledgeBaseData.kbSearch(model.asked, model.sources, model.uploaded);
  const ordered = hits
    .toSorted(
      (a, b) => (model.applied ? b.reranked - a.reranked : b.base - a.base) || a.index - b.index,
    )
    .slice(0, 4);
  const scoreOf = (x: KbHit) => (model.applied ? x.reranked : x.base);
  const searching = model.busy === 'search';
  const reranking = model.busy === 'rerank';

  const resultCard = (x: KbHit, i: number) => {
    const open = !model.collapsed.includes(x.index);
    const score = scoreOf(x);
    return h.li
      .key(`hit-${x.index}`)
      .class(css(web.resultCard, reranking && web.resultCardDim))
      .children(
        h.div.class(css(web.resultRow)).children(
          h.span
            .attr('aria-hidden', 'true')
            .class(css(web.resultIdx))
            .children(String(i + 1)),
          h.div.class(css(web.resultBody)).children(
            h.p
              .class(css(web.resultSource))
              .children(
                h.span.class(css(web.resultSourceName)).children(x.source.name),
                h.span
                  .class(css(web.resultSourceWhere))
                  .children(x.passage.where === 'File' ? ', whole file' : `, ${x.passage.where}`),
              ),
            h.div.class(css(web.scoreRow)).children(
              h.span
                .attr('role', 'img')
                .attr('aria-label', `Score ${score.toFixed(2)} of 1`)
                .class(css(web.scoreTrack))
                .children(
                  h.span.class(css(web.scoreFill)).style({
                    width: `${Math.round(score * 100)}%`,
                    backgroundColor: BlockKnowledgeBaseData.KB_TONE_COLORS[x.source.tone],
                  }),
                ),
              h.span
                .class(css(web.scoreNum))
                .children(rollingNumber(h, { key: `score-${i}`, text: score.toFixed(2) })),
            ),
            open ? h.p.class(css(web.passageText)).children(x.passage.text) : '',
            h.p
              .class(css(web.matchedRow))
              .children(
                'Matched on',
                ...x.matched.map((m) =>
                  h.span.key(`m-${x.index}-${m}`).class(css(web.matchedChip)).children(m),
                ),
              ),
          ),
          button(h, {
            variant: 'ghost',
            size: 'icon-sm',
            onPress: BlockKnowledgeBaseState.BlockKnowledgeBaseMessage.Collapse({ key: x.index }),
          })
            .key(`collapse-${x.index}`)
            .attr('aria-expanded', open ? 'true' : 'false')
            .attr('aria-label', `${open ? 'Hide' : 'Show'} the passage from ${x.source.name}`)
            .children(icon(h, { icon: open ? ChevronUp : ChevronDown, size: 16 })),
        ),
      );
  };

  let results: View.Content<typeof BlockKnowledgeBaseState.BlockKnowledgeBaseMessage.Type, never> =
    h.div.children(
      h.div.class(css(web.resultsHead)).children(
        h.p
          .attr('role', 'status')
          .class(css(web.summaryText))
          .children(
            ordered.length === 0
              ? 'No passages match. Try other words, or wait for a source to finish indexing.'
              : `${ordered.length} ${ordered.length === 1 ? 'passage' : 'passages'} found. Top match: ${ordered[0]?.source.name ?? ''}.`,
          ),
        h.div.class(css(web.rerankLabel)).children(
          reranking ? spinner(h, { size: 'sm' }) : '',
          switchControl(h, {
            key: 'kb-rerank',
            label: 'Rerank results',
            checked: model.rerank,
            onCheckedChange: (on) =>
              BlockKnowledgeBaseState.BlockKnowledgeBaseMessage.Rerank({ on }),
          }),
        ),
      ),
      ordered.length === 0
        ? ''
        : h.ol
            .attr('aria-label', 'Passages')
            .class(css(web.resultList))
            .children(ordered.map(resultCard)),
    );
  if (model.asked === '') {
    results = h.div.class(css(web.suggestWrap)).children(
      h.p
        .class(css(web.suggestLead))
        .children('Ask what a patient or a colleague might ask. Try one of these:'),
      h.div.class(css(web.suggestRow)).children(
        BlockKnowledgeBaseData.KB_SUGGESTIONS.map((q) =>
          button(h, {
            variant: 'outline',
            size: 'sm',
            onPress: BlockKnowledgeBaseState.BlockKnowledgeBaseMessage.Ask({ value: q }),
          })
            .key(`suggest-${q}`)
            .children(q),
        ),
      ),
    );
  } else if (searching) {
    results = h.p
      .attr('role', 'status')
      .class(css(web.summaryText))
      .children(
        spinner(h, { size: 'sm' }),
        ` Searching ${BlockKnowledgeBaseData.kbPlural(searchableCount, 'source')}`,
      );
  }

  return h.div
    .key('tab-test')
    .class(css(web.testTab))
    .children(
      h.form
        .key('ask')
        .attr('role', 'search')
        .class(css(web.askForm))
        .on(
          'submit',
          BlockKnowledgeBaseState.BlockKnowledgeBaseMessage.Ask({ value: model.query }),
          { preventDefault: true },
        )
        .children(
          input(h, { className: css(web.askInput) })
            .attr('aria-label', 'Question to test')
            .attr('placeholder', 'Ask a question about the clinic')
            .value(model.query)
            .on('input', ({ value }: { readonly value: string }) =>
              BlockKnowledgeBaseState.BlockKnowledgeBaseMessage.Query({ value }),
            ),
          searching
            ? button(h, {
                variant: 'outline',
                onPress: BlockKnowledgeBaseState.BlockKnowledgeBaseMessage.Cancel(),
              }).children('Cancel')
            : button(h, {
                onPress: BlockKnowledgeBaseState.BlockKnowledgeBaseMessage.Ask({
                  value: model.query,
                }),
              }).children(icon(h, { icon: Search, size: 16 }), 'Search'),
        ),
      results,
    );
}
