import type { IxPollResultsOptions } from '@repo/design-system/ui/ix-poll-results-options';
import * as IxPollResultsState from '@repo/design-system/ui/ix-poll-results-state';
import { ixPollResults as ixPollResultsStyles } from '@repo/design-system/ui/styles/ix-poll-results';
import { icon } from '@repo/design-system/ui/web/icon';
import { ixCardsWeb } from '@repo/design-system/ui/web/internal/ix-cards.stylex';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';
import { Check } from 'lucide';

const IxPollResultsControl = Html.component(IxPollResultsState.ixPollResultsSpec).make({
  init: ($) => IxPollResultsState.initialIxPollResultsModel($.props),
  update: {
    Pressed: ($, { id }) => {
      const controlled = $.props.value !== undefined;
      const chosen = controlled ? $.props.value : $.model.internal;
      if (chosen !== null) {
        return $.model;
      }
      return (controlled ? $ : $.evolve({ internal: id })).emit(
        IxPollResultsState.ixPollResultsEvents.Voted({ id }),
      );
    },
  },
  parts: (p, model) => {
    const chosen = p.props.value === undefined ? model.internal : p.props.value;
    const poll = IxPollResultsState.ixPollRows(p.props.options, chosen);
    return {
      poll,
      announcement: IxPollResultsState.ixPollAnnouncement(poll.rows, poll.total, poll.revealed),
      option: p.part('button', (button, id: string) =>
        button.on('click', IxPollResultsState.ixPollResultsMessage.Pressed({ id })),
      ),
    };
  },
});

/** `<IxPollResults>`: a poll that reveals animated percentage bars and tabular vote counts after voting. */
export function ixPollResults<M>(h: Html.H<M>, options: IxPollResultsOptions<M>) {
  return IxPollResultsControl(h, {
    key: options.key,
    props: {
      label: options.label,
      options: options.options.map((entry) => ({ ...entry })),
      ...(options.value === undefined ? {} : { value: options.value }),
      ...(options.defaultValue === undefined ? {} : { defaultValue: options.defaultValue }),
    },
    onEmit: {
      Voted: ({ id }) => options.onVote?.(id),
    },
    view: ({ poll, announcement, option }) =>
      h.div
        .attrs({ role: 'group', 'aria-label': options.label })
        .class(stylex.props(ixPollResultsStyles.root).className, options.className)
        .children(
          h.p.class(stylex.props(ixPollResultsStyles.question).className).children(options.label),
          h.div.class(stylex.props(ixPollResultsStyles.list).className).children(
            poll.rows.map((row) =>
              option(
                h.button
                  .key(`row-${row.id}`)
                  .attrs({
                    type: 'button',
                    'aria-disabled': `${poll.revealed}`,
                    'aria-pressed': poll.revealed ? `${row.mine}` : undefined,
                    'aria-label': poll.revealed ? `${row.label}, ${row.percent}%` : row.label,
                  })
                  .class(
                    stylex.props(
                      ixPollResultsStyles.optionButton,
                      poll.revealed
                        ? ixPollResultsStyles.optionButtonRevealed
                        : ixCardsWeb.pollOptionInteractive,
                      poll.revealed && ixCardsWeb.pollOptionRevealed,
                      ixCardsWeb.focusRing,
                    ).className,
                  ),
                row.id,
              ).children(
                h.span
                  .key('bar-track')
                  .attr('aria-hidden', 'true')
                  .class(stylex.props(ixPollResultsStyles.barTrack).className)
                  .children(
                    h.span
                      .key('bar-fill')
                      .class(
                        stylex.props(
                          ixPollResultsStyles.barFill,
                          row.mine && ixPollResultsStyles.barFillMine,
                          ixCardsWeb.pollBarFill,
                        ).className,
                      )
                      .style({
                        transform: `scaleX(${poll.revealed ? row.share : 0})`,
                      }),
                  ),
                h.span
                  .key('body')
                  .class(stylex.props(ixPollResultsStyles.rowBody).className)
                  .children(
                    h.span
                      .class(
                        stylex.props(
                          ixPollResultsStyles.optionLabel,
                          ixCardsWeb.truncate,
                          poll.revealed && row.winner && ixPollResultsStyles.optionLabelWinner,
                        ).className,
                      )
                      .children(row.label),
                    h.span
                      .attr('aria-hidden', 'true')
                      .class(stylex.props(ixPollResultsStyles.winnerIcon).className)
                      .children(poll.revealed && row.winner && icon(h, { icon: Check, size: 12 })),
                    h.span
                      .attr('aria-hidden', 'true')
                      .class(
                        stylex.props(
                          ixPollResultsStyles.percent,
                          ixCardsWeb.tabular,
                          ixCardsWeb.pollReadout,
                          !poll.revealed && ixPollResultsStyles.percentHidden,
                        ).className,
                      )
                      .children(`${row.percent}%`),
                  ),
              ),
            ),
          ),
          h.p
            .class(
              stylex.props(
                ixPollResultsStyles.total,
                ixCardsWeb.tabular,
                ixCardsWeb.pollReadout,
                !poll.revealed && ixPollResultsStyles.totalHidden,
              ).className,
            )
            .children(`${poll.total.toLocaleString('en-US')} votes`),
          h.span
            .attrs({ role: 'status', 'aria-live': 'polite', 'aria-atomic': 'true' })
            .class(stylex.props(ixCardsWeb.srOnly).className)
            .children(announcement),
        ),
  });
}
