import * as BlockColors from '@repo/design-system/ui/block-colors';
import * as BlockFeatureVotingData from '@repo/design-system/ui/block-feature-voting-data';
import type { FeatureIdea, FeatureStatus } from '@repo/design-system/ui/block-feature-voting-data';
import type { BlockFeatureVotingOptions } from '@repo/design-system/ui/block-feature-voting-options';
import * as BlockFeatureVotingState from '@repo/design-system/ui/block-feature-voting-state';
import { blockChrome } from '@repo/design-system/ui/styles/block-chrome';
import { button } from '@repo/design-system/ui/web/button';
import { icon } from '@repo/design-system/ui/web/icon';
import { input } from '@repo/design-system/ui/web/input';
import { blockChromeWeb } from '@repo/design-system/ui/web/internal/block-chrome.stylex';
import { featureVotingFocusMover } from '@repo/design-system/ui/web/internal/block-feature-voting-mount';
import { blockFeatureVotingWeb as web } from '@repo/design-system/ui/web/internal/block-feature-voting.stylex';
import { rollingNumber } from '@repo/design-system/ui/web/rolling-number';
import { tabs as uiTabs } from '@repo/design-system/ui/web/tabs';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';
import { ChevronUp, MessageSquare, Plus } from 'lucide';

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className;

const Control = Html.component(BlockFeatureVotingState.blockFeatureVotingSpec).make({
  ...BlockFeatureVotingState.blockFeatureVotingState,
  view: (h, model) => {
    const { total, votedCount, sorted, similar, typedEnough } =
      BlockFeatureVotingState.blockFeatureVotingView(model);

    const statusChip = (s: FeatureStatus) => {
      const look = BlockFeatureVotingData.FEATURE_STATUS[s];
      const statusHue = look.hue === null ? null : BlockColors.hueColors[look.hue];
      return h.span
        .class(css(web.statusPill, statusHue === null && web.statusPillDashed))
        .style(
          statusHue === null
            ? {}
            : {
                backgroundColor: BlockColors.withAlpha(statusHue.fill, 0.15),
                color: statusHue.ink,
              },
        )
        .children(
          h.span
            .attr('aria-hidden', 'true')
            .class(css(web.statusDot, look.hollow ? web.statusDotHollow : web.statusDotSolid)),
          look.label,
        );
    };

    const voteButton = (idea: FeatureIdea, compact: boolean) =>
      h.button
        .attrs({
          type: 'button',
          'aria-pressed': idea.voted ? 'true' : 'false',
          'aria-label': `Vote for ${idea.title}`,
        })
        .class(css(web.voteBtn, compact && web.voteBtnCompact, idea.voted && web.voteBtnOn))
        .on('click', BlockFeatureVotingState.BlockFeatureVotingMessage.Voted({ id: idea.id }))
        .children(
          h.span
            .class(css(web.voteChevron, idea.voted && web.voteChevronOn))
            .children(icon(h, { icon: ChevronUp, size: 16 })),
          h.span.class(css(web.voteNum, blockChromeWeb.tabular)).children(
            rollingNumber(h, {
              key: `votes-${compact ? 's-' : ''}${idea.id}`,
              text: String(idea.votes),
            }),
          ),
        );

    const row = (idea: FeatureIdea, index: number, count: number) => {
      const area = BlockFeatureVotingData.FEATURE_AREAS.find((a) => a.id === idea.area);
      return h.li
        .key(idea.id)
        .class(css(web.row, index === count - 1 && web.rowLast))
        .children(
          voteButton(idea, false),
          h.div.class(css(web.rowContent)).children(
            h.h3.class(css(web.rowTitle)).children(idea.title),
            h.p.class(css(web.rowMeta)).children(
              statusChip(idea.status),
              h.span.class(css(web.metaInline)).children(
                h.span
                  .attr('aria-hidden', 'true')
                  .class(css(web.areaDot))
                  .style(
                    area === undefined
                      ? {}
                      : { backgroundColor: BlockColors.hueColors[area.hue].fill },
                  ),
                area?.label ?? '',
              ),
              h.span
                .class(css(web.metaInline, blockChromeWeb.tabular))
                .children(
                  icon(h, { icon: MessageSquare, size: 14 }),
                  rollingNumber(h, { key: `comments-${idea.id}`, text: String(idea.comments) }),
                  h.span.class(css(blockChromeWeb.srOnly)).children('comments'),
                ),
            ),
          ),
        );
    };

    const form = model.composing
      ? h.form
          .key('form')
          .attr('aria-label', 'Suggest an idea')
          .class(css(web.form))
          .on('submit', BlockFeatureVotingState.BlockFeatureVotingMessage.Posted(), {
            preventDefault: true,
          })
          .on(
            'keydown',
            ({ key }: { readonly key: string }) => {
              let msg: typeof BlockFeatureVotingState.BlockFeatureVotingMessage.Type | undefined;
              if (key === 'Escape') {
                msg = BlockFeatureVotingState.BlockFeatureVotingMessage.Cancelled();
              }
              return msg;
            },
            { preventDefault: false },
          )
          .children(
            h.div.class(css(web.field)).children(
              h.label
                .attr('for', 'feature-voting-idea')
                .class(css(web.fieldLabel))
                .children('Your idea'),
              input(h, {})
                .attrs({
                  id: 'feature-voting-idea',
                  'data-focus': 'idea',
                  autocomplete: 'off',
                  'aria-describedby': similar.length > 0 ? 'feature-voting-similar' : undefined,
                  placeholder: "For example, reminders in the patient's own language",
                })
                .value(model.idea)
                .on('input', ({ value }: { readonly value: string }) =>
                  BlockFeatureVotingState.BlockFeatureVotingMessage.IdeaTyped({ value }),
                ),
              similar.length > 0
                ? h.div
                    .key('similar')
                    .attr('id', 'feature-voting-similar')
                    .class(css(web.similarWrap))
                    .children(
                      h.p
                        .attr('role', 'status')
                        .class(css(web.similarHint))
                        .children(
                          `${BlockFeatureVotingData.pluralWord(similar.length, 'idea')} ${similar.length === 1 ? 'looks' : 'look'} the same. A vote counts for more than a second post.`,
                        ),
                      h.ul
                        .attr('aria-label', 'Ideas that look the same')
                        .class(css(web.similarList))
                        .children(
                          similar.map((idea) =>
                            h.li
                              .key(`similar-${idea.id}`)
                              .class(css(web.similarRow))
                              .children(
                                voteButton(idea, true),
                                h.span
                                  .class(css(web.similarTitle, blockChromeWeb.truncate))
                                  .children(idea.title),
                                statusChip(idea.status),
                              ),
                          ),
                        ),
                    )
                : '',
            ),
            h.div.class(css(web.field)).children(
              h.span.attr('id', 'feature-voting-area').class(css(web.fieldLabel)).children('Area'),
              h.div
                .attrs({ role: 'radiogroup', 'aria-labelledby': 'feature-voting-area' })
                .class(css(web.areaGroup))
                .children(
                  BlockFeatureVotingData.FEATURE_AREAS.map((area, i) => {
                    const on = area.id === model.area;
                    const step = (d: number) =>
                      BlockFeatureVotingData.FEATURE_AREAS[
                        (i + d + BlockFeatureVotingData.FEATURE_AREAS.length) %
                          BlockFeatureVotingData.FEATURE_AREAS.length
                      ]?.id ?? area.id;
                    return h.button
                      .key(`area-${area.id}`)
                      .attrs({
                        type: 'button',
                        role: 'radio',
                        'data-focus': `area-${area.id}`,
                        'aria-checked': on ? 'true' : 'false',
                        tabindex: on ? '0' : '-1',
                      })
                      .class(css(web.areaBtn, on && web.areaBtnOn))
                      .on(
                        'click',
                        BlockFeatureVotingState.BlockFeatureVotingMessage.AreaPicked({
                          id: area.id,
                          focus: false,
                        }),
                      )
                      .on(
                        'keydown',
                        ({ key }: { readonly key: string }) => {
                          let msg:
                            | typeof BlockFeatureVotingState.BlockFeatureVotingMessage.Type
                            | undefined;
                          if (key === 'ArrowRight' || key === 'ArrowDown') {
                            msg = BlockFeatureVotingState.BlockFeatureVotingMessage.AreaPicked({
                              id: step(1),
                              focus: true,
                            });
                          } else if (key === 'ArrowLeft' || key === 'ArrowUp') {
                            msg = BlockFeatureVotingState.BlockFeatureVotingMessage.AreaPicked({
                              id: step(-1),
                              focus: true,
                            });
                          }
                          return msg;
                        },
                        { preventDefault: false },
                      )
                      .children(
                        h.span
                          .attr('aria-hidden', 'true')
                          .class(css(web.areaDot))
                          .style({ backgroundColor: BlockColors.hueColors[area.hue].fill }),
                        area.label,
                      );
                  }),
                ),
            ),
            h.div.class(css(web.formActions)).children(
              button(h, {
                variant: 'ghost',
                onPress: BlockFeatureVotingState.BlockFeatureVotingMessage.Cancelled(),
              }).children('Cancel'),
              button(h, {
                disabled: !typedEnough,
                onPress: BlockFeatureVotingState.BlockFeatureVotingMessage.Posted(),
              })
                .attr('type', 'submit')
                .children(similar.length > 0 ? 'Post anyway' : 'Post idea'),
            ),
          )
      : '';

    return h.section
      .attr('aria-labelledby', 'feature-voting-title')
      .class(css(blockChrome.card))
      .onMount(featureVotingFocusMover({ seq: model.focusSeq, target: model.focusTarget }))
      .children(
        h.header.class(css(web.header)).children(
          h.div
            .class(css(blockChrome.headerLead))
            .children(
              h.h2
                .attr('id', 'feature-voting-title')
                .class(css(blockChrome.title))
                .children('Ideas for Fernhill'),
              h.p
                .class(css(blockChrome.subtitle))
                .children('Vote on what we build next. The team reads every idea.'),
            ),
          button(h, { onPress: BlockFeatureVotingState.BlockFeatureVotingMessage.FormToggled() })
            .attrs({
              'data-focus': 'suggest',
              'aria-expanded': model.composing ? 'true' : 'false',
            })
            .children(icon(h, { icon: Plus, size: 16 }), 'Suggest an idea'),
        ),
        form,
        h.div.class(css(web.sortBar)).children(
          uiTabs(h, {
            key: 'feature-voting-sort',
            value: model.sort,
            onValueChange: (value) =>
              BlockFeatureVotingState.BlockFeatureVotingMessage.Sorted({ value }),
            tabs: BlockFeatureVotingData.FEATURE_SORTS.map((s) => s.id),
            view: (tabs) =>
              tabs.root().children(
                tabs
                  .list()
                  .attr('aria-label', 'Sort ideas')
                  .children(
                    BlockFeatureVotingData.FEATURE_SORTS.map((s) =>
                      tabs.trigger(s.id).children(s.label),
                    ),
                  ),
              ),
          }),
          h.p.class(css(web.totalVotes)).children(
            h.span.class(css(web.totalVotesStrong, blockChromeWeb.tabular)).children(
              rollingNumber(h, {
                key: 'feature-voting-total',
                text: total.toLocaleString('en-US'),
              }),
            ),
            ' votes',
          ),
        ),
        h.ul
          .attr('aria-label', `Ideas, sorted by ${model.sort}`)
          .class(css(web.list))
          .children(sorted.map((idea, idx) => row(idea, idx, sorted.length))),
        h.footer
          .class(css(web.footer))
          .children(
            votedCount === 0
              ? 'You have not voted yet.'
              : `You voted on ${votedCount} of ${model.ideas.length} ideas.`,
          ),
        h.p
          .attrs({ role: 'status', 'aria-live': 'polite' })
          .class(css(blockChromeWeb.srOnly))
          .children(model.announce),
      );
  },
});

export function blockFeatureVoting<M>(h: Html.H<M>, options: BlockFeatureVotingOptions = {}) {
  return Control(h, {
    key: options.key,
    props: options.className === undefined ? {} : { className: options.className },
  });
}
