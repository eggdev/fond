import * as BlockKanbanBoardData from '@repo/design-system/ui/block-kanban-board-data';
import type { KanbanCard } from '@repo/design-system/ui/block-kanban-board-data';
import type { BlockKanbanBoardOptions } from '@repo/design-system/ui/block-kanban-board-options';
import * as BlockKanbanBoardState from '@repo/design-system/ui/block-kanban-board-state';
import { blockChrome } from '@repo/design-system/ui/styles/block-chrome';
import { button } from '@repo/design-system/ui/web/button';
import * as WebDialog from '@repo/design-system/ui/web/dialog';
import { icon } from '@repo/design-system/ui/web/icon';
import { input } from '@repo/design-system/ui/web/input';
import * as BlockKanbanBoardViews from '@repo/design-system/ui/web/internal/block-kanban-board-views';
import { blockKanbanBoardWeb as web } from '@repo/design-system/ui/web/internal/block-kanban-board.stylex';
import { kanban } from '@repo/design-system/ui/web/kanban';
import { rollingNumber } from '@repo/design-system/ui/web/rolling-number';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';
import { Plus } from 'lucide';

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className;

const Control = Html.component(BlockKanbanBoardState.blockKanbanBoardSpec).make({
  ...BlockKanbanBoardState.blockKanbanBoardState,
  view: (h, model) => {
    const { opened, statusCount } = BlockKanbanBoardState.blockKanbanBoardView(model);

    const buildColumns = (urgentFilter: boolean | null) =>
      BlockKanbanBoardData.KANBAN_COLUMNS.map((col) => {
        const count = statusCount(col.id);
        const title =
          col.limit === undefined
            ? `${col.title} (${count})`
            : `${col.title} (${count}/${col.limit})`;
        const items = model.cards.filter(
          (c) => c.status === col.id && (urgentFilter === null || c.urgent === urgentFilter),
        );
        return { id: col.id, title, items };
      });

    const renderBoard = (keySuffix: string, urgentFilter: boolean | null) =>
      kanban(h, {
        key: `kanban-${keySuffix}`,
        label: 'Clinic app board',
        columns: buildColumns(urgentFilter),
        getItemId: (c: KanbanCard) => c.id,
        getItemLabel: (c: KanbanCard) => `${c.id}, ${c.title}`,
        renderItem: (c: KanbanCard) =>
          BlockKanbanBoardViews.kanbanCardView(h, c, (id) =>
            BlockKanbanBoardState.BlockKanbanBoardMessage.Opened({ id }),
          ),
        onMove: (_move, next) =>
          BlockKanbanBoardState.BlockKanbanBoardMessage.ColumnsChanged({
            layout: next.map((col) => ({
              id: col.id,
              ids: col.items.map((c) => c.id),
            })),
            urgent: urgentFilter,
          }),
      });

    const addBar =
      model.addIn === null
        ? h.div.class(css(web.addBar)).children(
            BlockKanbanBoardData.KANBAN_COLUMNS.map((col) =>
              button(h, {
                variant: 'ghost',
                size: 'sm',
                onPress: BlockKanbanBoardState.BlockKanbanBoardMessage.OpenedAdd({
                  status: col.id,
                }),
              })
                .key(`add-btn-${col.id}`)
                .children(icon(h, { icon: Plus, size: 14 }), `Add to ${col.title}`),
            ),
          )
        : h.form
            .class(css(web.addForm))
            .on('submit', BlockKanbanBoardState.BlockKanbanBoardMessage.Added(), {
              preventDefault: true,
            })
            .children(
              input(h, {})
                .attr('aria-label', 'New card title')
                .attr('placeholder', 'Card title')
                .value(model.draft)
                .on('input', ({ value }: { readonly value: string }) =>
                  BlockKanbanBoardState.BlockKanbanBoardMessage.EditedDraft({ value }),
                ),
              button(h, {
                variant: 'ghost',
                size: 'sm',
                onPress: BlockKanbanBoardState.BlockKanbanBoardMessage.ClosedAdd(),
              }).children('Close'),
              button(h, {
                size: 'sm',
                disabled: model.draft.trim() === '',
                onPress: BlockKanbanBoardState.BlockKanbanBoardMessage.Added(),
              }).children('Add card'),
            );

    return h.section
      .attr('role', 'region')
      .attr('aria-label', 'Clinic app board')
      .class(css(blockChrome.card))
      .children(
        h.header.class(css(web.header)).children(
          h.h2
            .class(css(web.headerTitleRow))
            .children(
              'Clinic app board',
              h.span
                .class(css(web.countMuted))
                .children(
                  rollingNumber(h, { key: 'card-count', text: String(model.cards.length) }),
                  ' cards',
                ),
              model.notice === ''
                ? ''
                : h.span
                    .key('notice')
                    .attr('role', 'status')
                    .class(css(web.noticeText))
                    .children(model.notice),
            ),
          BlockKanbanBoardViews.kanbanModeSwitch(h, model.mode, (mode) =>
            BlockKanbanBoardState.BlockKanbanBoardMessage.SwitchedMode({ mode }),
          ),
        ),
        h.div
          .class(css(web.boardWrap))
          .children(
            model.mode === 'status'
              ? renderBoard('status', null)
              : BlockKanbanBoardData.KANBAN_LANES.flatMap((lane) => [
                  h.div.key(`lane-${lane.id}`).class(css(web.laneHeading)).children(lane.title),
                  renderBoard(lane.id, lane.id === 'urgent'),
                ]),
            addBar,
          ),
        WebDialog.dialog(h, {
          key: 'kanban-card-dialog',
          open: opened !== undefined,
          onClose: BlockKanbanBoardState.BlockKanbanBoardMessage.Closed(),
          title: opened?.title ?? '',
          description: opened?.about ?? '',
          ...(opened === undefined
            ? {}
            : { content: BlockKanbanBoardViews.kanbanDialogContent(h, opened) }),
        }),
      );
  },
});

export function blockKanbanBoard<M>(h: Html.H<M>, options: BlockKanbanBoardOptions = {}) {
  return Control(h, {
    key: options.key,
    props: options.className === undefined ? {} : { className: options.className },
  });
}
