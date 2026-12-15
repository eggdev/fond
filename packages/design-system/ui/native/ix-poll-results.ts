import { LayoutAnimation, Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import type { IxPollResultsOptions } from '@repo/design-system/ui/ix-poll-results-options';
import * as IxPollResultsState from '@repo/design-system/ui/ix-poll-results-state';
import { icon } from '@repo/design-system/ui/native/icon';
import { ixPollResults as ixPollResultsStyles } from '@repo/design-system/ui/native/styles/ix-poll-results';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { Check } from 'lucide';

const IxPollResultsControl = Native.component({
  ...IxPollResultsState.ixPollResultsSpec,
  reads: Theme.nativeThemeReads,
}).make({
  init: ($) => IxPollResultsState.initialIxPollResultsModel($.props),
  update: {
    Pressed: ($, { id }) => {
      const controlled = $.props.value !== undefined;
      const chosen = controlled ? $.props.value : $.model.internal;
      if (chosen !== null) {
        return $.model;
      }
      const next = (controlled ? $ : $.evolve({ internal: id })).emit(
        IxPollResultsState.ixPollResultsEvents.Voted({ id }),
      );
      return $.reads.theme.reducedMotion ? next : next.viewTransition([LayoutAnimation.spring]);
    },
  },
  parts: (p, model) => {
    const chosen = p.props.value === undefined ? model.internal : p.props.value;
    const poll = IxPollResultsState.ixPollRows(p.props.options, chosen);
    return {
      poll,
      announcement: IxPollResultsState.ixPollAnnouncement(poll.rows, poll.total, poll.revealed),
      option: p.part('view', (view, id: string, label: string, revealed: boolean, mine: boolean) =>
        Pressable(
          { view },
          {
            onPress: IxPollResultsState.ixPollResultsMessage.Pressed({ id }),
            props: { pressedStyle: { opacity: 0.9 } },
          },
        )
          .prop('accessible', true)
          .prop('accessibilityRole', 'button')
          .prop('accessibilityLabel', label)
          .prop('accessibilityState', { disabled: revealed, selected: revealed ? mine : false }),
      ),
    };
  },
});

/** `<IxPollResults>`: a poll that reveals animated percentage bars and tabular vote counts after voting. */
export function ixPollResults<M>(h: ThemedH<M>, options: IxPollResultsOptions<M>) {
  const styles = ixPollResultsStyles(h.reads.theme);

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
      h.view
        .prop('role', 'group')
        .prop('accessibilityLabel', options.label)
        .style(styles.root.view)
        .children(
          h.text.style(styles.question.text).children(options.label),
          h.view.style(styles.list.view).children(
            poll.rows.map((row) =>
              option(
                h.view.key(`row-${row.id}`),
                row.id,
                poll.revealed ? `${row.label}, ${row.percent}%` : row.label,
                poll.revealed,
                row.mine,
              )
                .style({
                  ...styles.optionButton.view,
                  ...(poll.revealed && styles.optionButtonRevealed.view),
                })
                .children(
                  h.view.style(styles.barTrack.view).children(
                    h.view.style({
                      ...styles.barFill.view,
                      ...(row.mine && styles.barFillMine.view),
                      width: `${poll.revealed ? row.percent : 0}%`,
                    }),
                  ),
                  h.view.style(styles.rowBody.view).children(
                    h.text
                      .style({
                        ...styles.optionLabel.text,
                        ...(poll.revealed && row.winner && styles.optionLabelWinner.text),
                      })
                      .children(row.label),
                    h.view
                      .style(styles.winnerIcon.view)
                      .children(
                        poll.revealed &&
                          row.winner &&
                          icon(h, { icon: Check, size: 12, color: h.reads.theme.accentText }),
                      ),
                    h.text
                      .style({
                        ...styles.percent.text,
                        fontVariant: ['tabular-nums'],
                        ...(!poll.revealed && styles.percentHidden.text),
                      })
                      .children(`${row.percent}%`),
                  ),
                ),
            ),
          ),
          h.text
            .style({
              ...styles.total.text,
              fontVariant: ['tabular-nums'],
              ...(!poll.revealed && styles.totalHidden.text),
            })
            .children(`${poll.total.toLocaleString('en-US')} votes`),
          announcement !== '' &&
            h.view
              .prop('accessibilityLiveRegion', 'polite')
              .prop('accessibilityLabel', announcement)
              .style({ width: 0, height: 0, overflow: 'hidden' }),
        ),
  });
}
