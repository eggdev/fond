import type { KanbanColumn, KanbanMove } from '@repo/design-system/ui/kanban-options';
import { fillLabel } from '@repo/design-system/ui/labels';
import type { PipelineBoardOptions } from '@repo/design-system/ui/pipeline-board-options';
import * as PipelineBoardState from '@repo/design-system/ui/pipeline-board-state';
import type { PipelineCardProps } from '@repo/design-system/ui/pipeline-board-state';
import { workspaceViews as styles } from '@repo/design-system/ui/styles/workspace-views';
import { icon as uiIcon } from '@repo/design-system/ui/web/icon';
import * as DataState from '@repo/design-system/ui/web/internal/data-state';
import { a11y } from '@repo/design-system/ui/web/internal/visually-hidden';
import { workspaceViewsWeb as web } from '@repo/design-system/ui/web/internal/workspace-views.stylex';
import { kanban } from '@repo/design-system/ui/web/kanban';
import { searchInput } from '@repo/design-system/ui/web/search-input';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';
import { ArrowLeft, ArrowRight } from 'lucide';

type Style = false | null | undefined | stylex.StaticStyles;
const css = (...parts: ReadonlyArray<Style>) => stylex.props(...parts).className;

const Control = Html.component(PipelineBoardState.pipelineBoardSpec).make({
  ...PipelineBoardState.pipelineBoardState,
  view: (h, model) => {
    const { title, description, labels, pending, className } = h.props;
    const id = h.id('pipeline');
    const columns = PipelineBoardState.pipelineVisible(h.props, model);
    const list = model.view === 'list';
    const query = model.query.trim();
    const emptyText = query === '' ? labels.empty : fillLabel(labels.noMatches, { query });

    const cardBody = (card: PipelineCardProps) =>
      h.span
        .class(css(styles.cardBody))
        .children(
          h.span.class(css(styles.cardName)).children(card.name),
          card.detail !== '' && h.span.class(css(styles.cardMeta)).children(card.detail),
          card.age !== '' && h.span.class(css(styles.cardMeta, web.tabular)).children(card.age),
          card.note !== '' && h.span.class(css(styles.cardMeta)).children(card.note),
        );

    const step = (card: PipelineCardProps, to: string, delta: number, icon: typeof ArrowLeft) =>
      h.button
        .key(`${card.id}-${delta}`)
        .attrs({
          type: 'button',
          'aria-label': fillLabel(labels.moveTo, { item: card.name, column: to }),
          disabled: pending.includes(card.id) ? '' : undefined,
        })
        .class(css(styles.moveButton, web.control))
        .on('click', PipelineBoardState.pipelineBoardMessage.Stepped({ id: card.id, delta }))
        .children(uiIcon(h, { icon, size: 14 }));

    const stages = () =>
      columns.map((column, index) =>
        h.section
          .key(column.id)
          .attr(
            'aria-label',
            fillLabel(labels.stage, { column: column.label, count: column.cards.length }),
          )
          .class(css(styles.stage))
          .children(
            h.header
              .class(css(styles.stageHeader))
              .children(
                h.h3.class(css(styles.stageTitle)).children(column.label),
                h.span
                  .class(css(styles.stageCount, web.tabular))
                  .children(String(column.cards.length)),
              ),
            column.cards.length === 0
              ? h.p.class(css(styles.cardMeta)).children(emptyText)
              : column.cards.map((card) =>
                  h.div
                    .key(card.id)
                    .attr('aria-busy', pending.includes(card.id) ? 'true' : undefined)
                    .class(css(styles.card, pending.includes(card.id) && styles.cardPending))
                    .children(
                      cardBody(card),
                      h.span
                        .class(css(styles.cardActions))
                        .children(
                          !(h.props.readOnly || columns[index - 1] === undefined) &&
                            step(card, columns[index - 1]?.label ?? '', -1, ArrowLeft),
                          !(h.props.readOnly || columns[index + 1] === undefined) &&
                            step(card, columns[index + 1]?.label ?? '', 1, ArrowRight),
                        ),
                    ),
                ),
          ),
      );

    const body = () => {
      if (h.props.status === 'error') {
        return DataState.dataError(h, {
          message: h.props.errorMessage === '' ? labels.error : h.props.errorMessage,
          retryLabel: labels.retry,
          onRetry: h.props.canRetry ? PipelineBoardState.pipelineBoardMessage.Retried() : undefined,
        });
      }
      if (h.props.status === 'loading' && list) {
        return DataState.dataLoading(h, { label: labels.loading, rows: 4 });
      }
      if (list) {
        return stages();
      }
      return kanban(h, {
        key: `${id}-board`,
        label: title,
        status: h.props.status === 'loading' ? 'loading' : 'ready',
        columns: columns.map((c) => ({ id: c.id, title: c.label, items: c.cards })),
        getItemId: (card) => card.id,
        getItemLabel: (card) => card.name,
        renderItem: cardBody,
        pending,
        labels: { empty: emptyText, moveTo: labels.moveTo, loading: labels.loading },
        // A read-only pipeline gives the board no onMove, so it draws plain columns.
        ...(h.props.readOnly
          ? {}
          : {
              onMove: (move: KanbanMove, next: ReadonlyArray<KanbanColumn<PipelineCardProps>>) =>
                PipelineBoardState.pipelineDropMessage(next, move),
            }),
      });
    };

    return h.div
      .attr('data-slot', 'pipeline-board')
      .class(css(styles.board), className)
      .children(
        h.div.class(css(styles.boardHeader)).children(
          h.div.children(
            h.p.class(css(styles.boardTitle)).children(title),
            description !== '' && h.p.class(css(styles.boardDescription)).children(description),
          ),
          h.div.class(css(styles.boardControls)).children(
            h.div.class(css(styles.boardSearch)).children(
              searchInput(h, {
                value: model.query,
                attrs: { 'aria-label': labels.filter, placeholder: `${labels.filter}…` },
                onInput: (value) =>
                  PipelineBoardState.pipelineBoardMessage.Searched({ query: value }),
                onClear: () => PipelineBoardState.pipelineBoardMessage.Searched({ query: '' }),
              }),
            ),
            h.div
              .attrs({ role: 'radiogroup', 'aria-label': labels.views })
              .class(css(styles.viewSwitch))
              .children(
                PipelineBoardState.pipelineViews(labels).map((option) =>
                  h.button
                    .key(option.view)
                    .attrs({
                      type: 'button',
                      role: 'radio',
                      'aria-checked': model.view === option.view ? 'true' : 'false',
                    })
                    .class(
                      css(
                        styles.viewButton,
                        web.control,
                        model.view === option.view && styles.viewButtonOn,
                      ),
                    )
                    .on(
                      'click',
                      PipelineBoardState.pipelineBoardMessage.ViewChosen({ view: option.view }),
                    )
                    .children(option.label),
                ),
              ),
          ),
        ),
        h.div.class(css(styles.boardBody, web.boardScroll)).children(body()),
        h.div
          .attrs({ role: 'status', 'aria-live': 'polite' })
          .class(css(a11y.hidden))
          .children(PipelineBoardState.pipelineAnnouncement(h.props, model)),
      );
  },
});

/**
 * A titled board of stage columns of cards, in a Kanban and a List view of the
 * same data. Cards drag between and within stages; from the keyboard, Space or
 * Enter picks a card up, the arrow keys move it, and Space or Enter drops it.
 * The List view moves a card with a button to the stage before or after it. A
 * filter box narrows the cards by name, detail or note. The caller owns the
 * cards: each move arrives as `onMove`, and `applyPipelineMove` applies it.
 */
export function pipelineBoard<M>(h: Html.H<M>, options: PipelineBoardOptions<M>) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: PipelineBoardState.pipelineBoardProps(options),
    onEmit: PipelineBoardState.pipelineBoardEmit(options),
  });
}
