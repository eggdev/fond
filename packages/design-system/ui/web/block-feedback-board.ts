import * as BlockColors from '@repo/design-system/ui/block-colors';
import * as BlockFeedbackBoardData from '@repo/design-system/ui/block-feedback-board-data';
import type { FeedbackItem } from '@repo/design-system/ui/block-feedback-board-data';
import type { BlockFeedbackBoardOptions } from '@repo/design-system/ui/block-feedback-board-options';
import * as BlockFeedbackBoardState from '@repo/design-system/ui/block-feedback-board-state';
import { blockChrome } from '@repo/design-system/ui/styles/block-chrome';
import { button } from '@repo/design-system/ui/web/button';
import { icon } from '@repo/design-system/ui/web/icon';
import { input } from '@repo/design-system/ui/web/input';
import { blockChromeWeb } from '@repo/design-system/ui/web/internal/block-chrome.stylex';
import { feedbackFocusMover } from '@repo/design-system/ui/web/internal/block-feedback-board-mount';
import { blockFeedbackBoardWeb as web } from '@repo/design-system/ui/web/internal/block-feedback-board.stylex';
import { rollingNumber } from '@repo/design-system/ui/web/rolling-number';
import { toggleGroup } from '@repo/design-system/ui/web/toggle-group';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';
import { ChevronUp, MessageSquare, Plus } from 'lucide';

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className;

const Control = Html.component(BlockFeedbackBoardState.blockFeedbackBoardSpec).make({
  ...BlockFeedbackBoardState.blockFeedbackBoardState,
  view: (h, model) => {
    const { count, filterLabel, visible } = BlockFeedbackBoardState.blockFeedbackBoardView(model);

    const header = h.header.class(css(web.header)).children(
      h.div
        .class(css(blockChrome.headerLead))
        .children(
          h.h2
            .attr('id', 'feedback-board-title')
            .class(css(blockChrome.title))
            .children('Requests from clinics'),
          h.p
            .class(css(blockChrome.subtitle))
            .children('What front desks and practitioners asked for, and where each one stands.'),
        ),
      button(h, {
        size: 'sm',
        onPress: BlockFeedbackBoardState.BlockFeedbackBoardMessage.FormToggled(),
      })
        .attrs({
          'data-focus': 'new-request',
          'aria-expanded': model.composing ? 'true' : 'false',
        })
        .children(icon(h, { icon: Plus, size: 16 }), 'New request'),
    );

    const form = model.composing
      ? h.form
          .key('new-form')
          .class(css(web.form))
          .attr('aria-label', 'New request')
          .on('submit', BlockFeedbackBoardState.BlockFeedbackBoardMessage.Posted(), {
            preventDefault: true,
          })
          .on(
            'keydown',
            ({ key }: { readonly key: string }) => {
              let msg: typeof BlockFeedbackBoardState.BlockFeedbackBoardMessage.Type | undefined;
              if (key === 'Escape') {
                msg = BlockFeedbackBoardState.BlockFeedbackBoardMessage.Cancelled();
              }
              return msg;
            },
            { preventDefault: true },
          )
          .children(
            h.div.class(css(web.field)).children(
              h.label
                .attr('for', 'feedback-board-idea')
                .class(css(web.fieldLabel))
                .children('Your idea'),
              input(h, {})
                .attrs({
                  id: 'feedback-board-idea',
                  'data-focus': 'idea',
                  autocomplete: 'off',
                  placeholder: "For example, reminders in the patient's own language",
                })
                .value(model.idea)
                .on('input', ({ value }: { readonly value: string }) =>
                  BlockFeedbackBoardState.BlockFeedbackBoardMessage.IdeaTyped({ value }),
                ),
            ),
            h.div.class(css(web.field)).children(
              h.span.attr('id', 'feedback-board-area').class(css(web.fieldLabel)).children('Area'),
              h.div
                .attrs({ role: 'radiogroup', 'aria-labelledby': 'feedback-board-area' })
                .class(css(web.areaGroup))
                .children(
                  BlockFeedbackBoardData.FEEDBACK_AREAS.map((area, i) => {
                    const on = area.id === model.area;
                    const step = (d: number) =>
                      BlockFeedbackBoardData.FEEDBACK_AREAS[
                        (i + d + BlockFeedbackBoardData.FEEDBACK_AREAS.length) %
                          BlockFeedbackBoardData.FEEDBACK_AREAS.length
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
                        BlockFeedbackBoardState.BlockFeedbackBoardMessage.AreaPicked({
                          id: area.id,
                          focus: false,
                        }),
                      )
                      .on(
                        'keydown',
                        ({ key }: { readonly key: string }) => {
                          let msg:
                            | typeof BlockFeedbackBoardState.BlockFeedbackBoardMessage.Type
                            | undefined;
                          if (key === 'ArrowRight' || key === 'ArrowDown') {
                            msg = BlockFeedbackBoardState.BlockFeedbackBoardMessage.AreaPicked({
                              id: step(1),
                              focus: true,
                            });
                          } else if (key === 'ArrowLeft' || key === 'ArrowUp') {
                            msg = BlockFeedbackBoardState.BlockFeedbackBoardMessage.AreaPicked({
                              id: step(-1),
                              focus: true,
                            });
                          } else if (key === 'Escape') {
                            msg = BlockFeedbackBoardState.BlockFeedbackBoardMessage.Cancelled();
                          }
                          return msg;
                        },
                        { preventDefault: true },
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
                onPress: BlockFeedbackBoardState.BlockFeedbackBoardMessage.Cancelled(),
              }).children('Cancel'),
              button(h, {
                disabled: model.idea.trim() === '',
                onPress: BlockFeedbackBoardState.BlockFeedbackBoardMessage.Posted(),
              })
                .attr('type', 'submit')
                .children('Post idea'),
            ),
          )
      : '';

    const controls = h.div.class(css(web.controls)).children(
      h.div.class(css(web.filterScroll)).children(
        toggleGroup(h, {
          key: 'feedback-filter',
          type: 'single',
          value: model.filter,
          onValueChange: (value) =>
            value === '' || globalThis.Array.isArray(value)
              ? undefined
              : BlockFeedbackBoardState.BlockFeedbackBoardMessage.Filtered({ value }),
          attrs: { 'aria-label': 'Status' },
          view: (g) =>
            g
              .root()
              .children(
                BlockFeedbackBoardData.FEEDBACK_FILTERS.map((f) =>
                  g
                    .item(f.value)
                    .children(
                      h.span
                        .class(css(web.filterOption))
                        .children(
                          f.label,
                          h.span
                            .class(css(web.filterCount, blockChromeWeb.tabular))
                            .children(String(count(f.value))),
                        ),
                    ),
                ),
              ),
        }),
      ),
      toggleGroup(h, {
        key: 'feedback-sort',
        type: 'single',
        value: model.sort,
        onValueChange: (value) =>
          value === '' || globalThis.Array.isArray(value)
            ? undefined
            : BlockFeedbackBoardState.BlockFeedbackBoardMessage.Sorted({ value }),
        attrs: { 'aria-label': 'Sort requests' },
        view: (g) =>
          g
            .root()
            .children(
              BlockFeedbackBoardData.FEEDBACK_SORTS.map((s) => g.item(s.value).children(s.label)),
            ),
      }),
    );

    const row = (item: FeedbackItem, index: number, total: number) => {
      const status = BlockFeedbackBoardData.FEEDBACK_STATUS[item.status];
      const area = BlockFeedbackBoardData.FEEDBACK_AREAS.find((a) => a.id === item.area);
      const open = model.open.includes(item.id);
      const threadId = `feedback-board-thread-${item.id}`;
      const draft = model.drafts[item.id] ?? '';
      const statusHue = status.hue === null ? null : BlockColors.hueColors[status.hue];

      return h.li
        .key(`item-${item.id}`)
        .class(css(web.row, index === total - 1 && web.rowLast))
        .children(
          h.div.class(css(web.rowMain)).children(
            h.span.class(css(web.voteWrap)).children(
              h.button
                .attrs({
                  type: 'button',
                  'aria-pressed': item.voted ? 'true' : 'false',
                  'aria-label': `Vote for ${item.title}`,
                })
                .class(css(web.voteBtn, item.voted && web.voteBtnOn))
                .on(
                  'click',
                  BlockFeedbackBoardState.BlockFeedbackBoardMessage.Voted({ id: item.id }),
                )
                .children(
                  h.span
                    .class(css(web.voteChevron, item.voted && web.voteChevronOn))
                    .children(icon(h, { icon: ChevronUp, size: 16 })),
                  h.span
                    .class(css(web.voteNum, blockChromeWeb.tabular))
                    .children(
                      rollingNumber(h, { key: `votes-${item.id}`, text: String(item.votes) }),
                    ),
                ),
            ),
            h.div.class(css(web.rowContent)).children(
              h.h3.class(css(web.rowTitle)).children(item.title),
              h.p.class(css(web.rowDesc)).children(item.desc),
              h.p.class(css(web.rowMeta)).children(
                h.span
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
                      .class(
                        css(
                          web.statusDot,
                          status.hollow ? web.statusDotHollow : web.statusDotSolid,
                        ),
                      ),
                    status.label,
                  ),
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
                    rollingNumber(h, { key: `comments-${item.id}`, text: String(item.comments) }),
                    h.span.class(css(blockChromeWeb.srOnly)).children('comments'),
                  ),
                h.span.children(`${item.author}, ${item.when}`),
                button(h, {
                  variant: 'ghost',
                  size: 'sm',
                  onPress: BlockFeedbackBoardState.BlockFeedbackBoardMessage.ThreadToggled({
                    id: item.id,
                  }),
                })
                  .attrs({ 'aria-expanded': open ? 'true' : 'false', 'aria-controls': threadId })
                  .children(
                    open ? 'Hide comments' : 'Read comments',
                    h.span.class(css(blockChromeWeb.srOnly)).children(` on ${item.title}`),
                  ),
              ),
            ),
          ),
          open
            ? h.div
                .attr('id', threadId)
                .class(css(web.thread))
                .children(
                  item.thread.length === 0
                    ? h.p.class(css(web.rowDesc)).children('No comments yet.')
                    : h.ul.class(css(web.threadList)).children(
                        item.thread.map((c, i) =>
                          h.li
                            .key(`c-${item.id}-${i}`)
                            .class(css(web.commentRow))
                            .children(
                              h.span
                                .attr('aria-hidden', 'true')
                                .class(css(web.commentAvatar))
                                .children(BlockFeedbackBoardData.feedbackInitials(c.who)),
                              h.div
                                .class(css(web.commentBody))
                                .children(
                                  h.p
                                    .class(css(web.commentHeader))
                                    .children(
                                      h.span.class(css(web.commentAuthor)).children(c.who),
                                      h.span.class(css(web.commentWhen)).children(` ${c.when}`),
                                    ),
                                  h.p.class(css(web.commentText)).children(c.text),
                                ),
                            ),
                        ),
                      ),
                  h.form
                    .class(css(web.commentForm))
                    .on(
                      'submit',
                      BlockFeedbackBoardState.BlockFeedbackBoardMessage.CommentPosted({
                        id: item.id,
                      }),
                      { preventDefault: true },
                    )
                    .children(
                      input(h, { className: css(web.commentInput) })
                        .attrs({
                          'aria-label': `Add a comment on ${item.title}`,
                          placeholder: 'Add a comment',
                          autocomplete: 'off',
                        })
                        .value(draft)
                        .on('input', ({ value }: { readonly value: string }) =>
                          BlockFeedbackBoardState.BlockFeedbackBoardMessage.CommentTyped({
                            id: item.id,
                            value,
                          }),
                        ),
                      button(h, {
                        variant: 'outline',
                        disabled: draft.trim() === '',
                        onPress: BlockFeedbackBoardState.BlockFeedbackBoardMessage.CommentPosted({
                          id: item.id,
                        }),
                      })
                        .attr('type', 'submit')
                        .children('Comment'),
                    ),
                )
            : '',
        );
    };

    return h.section
      .attr('aria-labelledby', 'feedback-board-title')
      .class(css(blockChrome.card))
      .onMount(feedbackFocusMover({ seq: model.focusSeq, target: model.focusTarget }))
      .children(
        header,
        form,
        controls,
        visible.length === 0
          ? h.p.class(css(web.empty)).children('No requests here yet.')
          : h.ul
              .attr('aria-label', `Requests, ${filterLabel}, sorted by ${model.sort}`)
              .class(css(web.list))
              .children(visible.map((item, idx) => row(item, idx, visible.length))),
      );
  },
});

export function blockFeedbackBoard<M>(h: Html.H<M>, options: BlockFeedbackBoardOptions = {}) {
  return Control(h, {
    key: options.key,
    props: options.className === undefined ? {} : { className: options.className },
  });
}
