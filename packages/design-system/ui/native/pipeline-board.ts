import { Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import type { KanbanColumn, KanbanMove } from '@repo/design-system/ui/kanban-options';
import { fillLabel } from '@repo/design-system/ui/labels';
import { icon as uiIcon } from '@repo/design-system/ui/native/icon';
import * as DataState from '@repo/design-system/ui/native/internal/data-state';
import { kanban } from '@repo/design-system/ui/native/kanban';
import { searchInput } from '@repo/design-system/ui/native/search-input';
import { workspaceViews } from '@repo/design-system/ui/native/styles/workspace-views';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { PipelineBoardOptions } from '@repo/design-system/ui/pipeline-board-options';
import * as PipelineBoardState from '@repo/design-system/ui/pipeline-board-state';
import type { PipelineCardProps } from '@repo/design-system/ui/pipeline-board-state';
import { ArrowLeft, ArrowRight } from 'lucide';

const Control = Native.component({
  ...PipelineBoardState.pipelineBoardSpec,
  reads: Theme.nativeThemeReads,
}).make({
  ...PipelineBoardState.pipelineBoardState,
  view: (h, model) => {
    const { theme } = h.reads;
    const s = workspaceViews(theme);
    const { title, description, labels, pending } = h.props;
    const id = h.id('pipeline');
    const columns = PipelineBoardState.pipelineVisible(h.props, model);
    const query = model.query.trim();
    const emptyText = query === '' ? labels.empty : fillLabel(labels.noMatches, { query });

    const cardBody = (card: PipelineCardProps) =>
      h.view
        .style(s.cardBody.view)
        .children(
          h.text.style({ ...s.cardName.view, ...s.cardName.text }).children(card.name),
          ...[card.detail, card.age, card.note]
            .filter((line) => line !== '')
            .map((line) => h.text.style({ ...s.cardMeta.view, ...s.cardMeta.text }).children(line)),
        );

    const step = (card: PipelineCardProps, to: string, delta: number, icon: typeof ArrowLeft) => {
      const locked = pending.includes(card.id);
      return (
        locked
          ? h.view
          : Pressable(h, {
              onPress: PipelineBoardState.pipelineBoardMessage.Stepped({ id: card.id, delta }),
              props: { hitSlop: 8 },
            })
      )
        .key(`${card.id}-${delta}`)
        .prop('accessible', true)
        .prop('accessibilityRole', 'button')
        .prop('accessibilityLabel', fillLabel(labels.moveTo, { item: card.name, column: to }))
        .prop('accessibilityState', { disabled: locked })
        .style(s.moveButton.view)
        .children(uiIcon(h, { icon, size: 14, color: theme.fgMuted }));
    };

    const stages = () =>
      columns.map((column, index) =>
        h.view
          .key(column.id)
          .prop(
            'accessibilityLabel',
            fillLabel(labels.stage, { column: column.label, count: column.cards.length }),
          )
          .style(s.stage.view)
          .children(
            h.view
              .style(s.stageHeader.view)
              .children(
                h.text.style({ ...s.stageTitle.view, ...s.stageTitle.text }).children(column.label),
                h.text
                  .style({ ...s.stageCount.view, ...s.stageCount.text })
                  .children(String(column.cards.length)),
              ),
            ...(column.cards.length === 0
              ? [h.text.style({ ...s.cardMeta.view, ...s.cardMeta.text }).children(emptyText)]
              : column.cards.map((card) =>
                  h.view
                    .key(card.id)
                    .prop('accessibilityLabel', card.name)
                    .prop('accessibilityState', { busy: pending.includes(card.id) })
                    .style({ ...s.card.view, ...(pending.includes(card.id) && s.cardPending.view) })
                    .children(
                      cardBody(card),
                      h.view
                        .style(s.cardActions.view)
                        .children(
                          !(h.props.readOnly || columns[index - 1] === undefined) &&
                            step(card, columns[index - 1]?.label ?? '', -1, ArrowLeft),
                          !(h.props.readOnly || columns[index + 1] === undefined) &&
                            step(card, columns[index + 1]?.label ?? '', 1, ArrowRight),
                        ),
                    ),
                )),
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
      if (h.props.status === 'loading' && model.view === 'list') {
        return DataState.dataLoading(h, { label: labels.loading, rows: 4 });
      }
      if (model.view === 'list') {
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

    return h.view
      .prop('accessibilityLabel', title)
      .style(s.board.view)
      .children(
        h.view.style(s.boardHeader.view).children(
          h.view.children(
            h.text.style({ ...s.boardTitle.view, ...s.boardTitle.text }).children(title),
            description !== '' &&
              h.text
                .style({ ...s.boardDescription.view, ...s.boardDescription.text })
                .children(description),
          ),
          h.view.style(s.boardControls.view).children(
            searchInput(h, {
              value: model.query,
              attrs: { 'aria-label': labels.filter, placeholder: `${labels.filter}…` },
              onInput: (value) =>
                PipelineBoardState.pipelineBoardMessage.Searched({ query: value }),
              onClear: () => PipelineBoardState.pipelineBoardMessage.Searched({ query: '' }),
            }),
            h.view
              .prop('accessibilityRole', 'radiogroup')
              .prop('accessibilityLabel', labels.views)
              .style(s.viewSwitch.view)
              .children(
                ...PipelineBoardState.pipelineViews(labels).map((option) => {
                  const on = model.view === option.view;
                  return Pressable(h, {
                    onPress: PipelineBoardState.pipelineBoardMessage.ViewChosen({
                      view: option.view,
                    }),
                  })
                    .key(option.view)
                    .prop('accessible', true)
                    .prop('accessibilityRole', 'radio')
                    .prop('accessibilityLabel', option.label)
                    .prop('accessibilityState', { checked: on })
                    .style({ ...s.viewButton.view, ...(on ? s.viewButtonOn.view : {}) })
                    .children(
                      h.text
                        .style({
                          ...s.viewButton.text,
                          color: on ? theme.fg : theme.fgMuted,
                        })
                        .children(option.label),
                    );
                }),
              ),
          ),
        ),
        h.view.style(s.boardBody.view).children(body()),
        h.text
          .prop('accessibilityLiveRegion', 'polite')
          .style({ ...s.status.view, ...s.status.text })
          .children(PipelineBoardState.pipelineAnnouncement(h.props, model)),
      );
  },
});

/**
 * A titled board of stage columns of cards, in a Kanban and a List view of the
 * same data. The Kanban view moves a card with the arrows on it; the List view
 * moves it with a button to the stage before or after. A filter box narrows
 * the cards by name, detail or note. The caller owns the cards: each move
 * arrives as `onMove`, and `applyPipelineMove` applies it.
 */
export function pipelineBoard<M>(h: ThemedH<M>, options: PipelineBoardOptions<M>) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: PipelineBoardState.pipelineBoardProps(options),
    onEmit: PipelineBoardState.pipelineBoardEmit(options),
  });
}
