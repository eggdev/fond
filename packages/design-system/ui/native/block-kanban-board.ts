import * as Native from '@effect/ui-native/Native';
import * as BlockKanbanBoardData from '@repo/design-system/ui/block-kanban-board-data';
import type { KanbanCard } from '@repo/design-system/ui/block-kanban-board-data';
import type { BlockKanbanBoardOptions } from '@repo/design-system/ui/block-kanban-board-options';
import * as BlockKanbanBoardState from '@repo/design-system/ui/block-kanban-board-state';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import { button } from '@repo/design-system/ui/native/button';
import * as NativeDialog from '@repo/design-system/ui/native/dialog';
import { icon } from '@repo/design-system/ui/native/icon';
import { input } from '@repo/design-system/ui/native/input';
import * as BlockKanbanBoardViews from '@repo/design-system/ui/native/internal/block-kanban-board-views';
import { kanban } from '@repo/design-system/ui/native/kanban';
import { rollingNumber } from '@repo/design-system/ui/native/rolling-number';
import { blockChrome } from '@repo/design-system/ui/native/styles/block-chrome';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { Plus } from 'lucide';

const Control = Native.component({
  ...BlockKanbanBoardState.blockKanbanBoardSpec,
  reads: Theme.nativeThemeReads,
}).make({
  ...BlockKanbanBoardState.blockKanbanBoardState,
  view: (h, model) => {
    const { theme } = h.reads;
    const chrome = blockChrome(theme);
    const sp = NativeTokens.nativeMetrics.spacing;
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
          BlockKanbanBoardViews.nativeKanbanCard(h, theme, c, (id) =>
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
        ? h.view.style({ flexDirection: 'row', flexWrap: 'wrap', gap: sp * 2 }).children(
            ...BlockKanbanBoardData.KANBAN_COLUMNS.map((col) =>
              button(h, {
                variant: 'ghost',
                size: 'sm',
                onPress: BlockKanbanBoardState.BlockKanbanBoardMessage.OpenedAdd({
                  status: col.id,
                }),
              })
                .key(`add-btn-${col.id}`)
                .prop('accessibilityLabel', `Add to ${col.title}`)
                .children(
                  icon(h, { icon: Plus, size: 14, color: theme.fgMuted }),
                  `Add to ${col.title}`,
                ),
            ),
          )
        : h.view.style({ flexDirection: 'column', gap: sp * 2 }).children(
            input(h, {})
              .prop('accessibilityLabel', 'New card title')
              .prop('placeholder', 'Card title')
              .value(model.draft)
              .on('input', ({ value }) =>
                BlockKanbanBoardState.BlockKanbanBoardMessage.EditedDraft({ value }),
              ),
            h.view
              .style({ flexDirection: 'row', justifyContent: 'flex-end', gap: sp * 2 })
              .children(
                button(h, {
                  variant: 'ghost',
                  size: 'sm',
                  onPress: BlockKanbanBoardState.BlockKanbanBoardMessage.ClosedAdd(),
                }).children('Close'),
                button(h, {
                  size: 'sm',
                  disabled: model.draft.trim() === '',
                  onPress: BlockKanbanBoardState.BlockKanbanBoardMessage.Added(),
                })
                  .prop('accessibilityLabel', 'Add card')
                  .children('Add card'),
              ),
          );

    return h.view
      .prop('accessible', true)
      .prop('accessibilityLabel', 'Clinic app board')
      .style(chrome.card.view)
      .children(
        h.view
          .style({
            flexDirection: 'row',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: sp * 3,
            paddingHorizontal: sp * 5,
            paddingVertical: sp * 4,
            borderBottomWidth: 1,
            borderStyle: 'solid',
            borderColor: theme.line,
          })
          .children(
            h.view.style({ flexDirection: 'row', alignItems: 'center', gap: sp * 2 }).children(
              h.text.style(chrome.title.text).children('Clinic app board'),
              rollingNumber(h, {
                key: 'card-count',
                text: String(model.cards.length),
              }).style(chrome.subtitle.text),
              h.text.style(chrome.subtitle.text).children('cards'),
              model.notice !== '' &&
                h.text
                  .style({
                    fontFamily: NativeTokens.nativeMetrics.fontFamily,
                    fontSize: 12,
                    color: theme.errorFg,
                  })
                  .children(model.notice),
            ),
            BlockKanbanBoardViews.nativeKanbanModeSwitch(h, theme, model.mode, (mode) =>
              BlockKanbanBoardState.BlockKanbanBoardMessage.SwitchedMode({ mode }),
            ),
          ),
        h.view.style({ flexDirection: 'column', gap: sp * 3, padding: sp * 4 }).children(
          ...(model.mode === 'status'
            ? [renderBoard('status', null)]
            : BlockKanbanBoardData.KANBAN_LANES.flatMap((lane) => [
                h.text
                  .key(`lane-${lane.id}`)
                  .style({
                    fontFamily: NativeTokens.nativeMetrics.fontFamily,
                    fontSize: 12,
                    color: theme.fgMuted,
                    paddingTop: sp * 2,
                    borderTopWidth: 1,
                    borderStyle: 'solid',
                    borderColor: theme.line,
                  })
                  .children(lane.title),
                renderBoard(lane.id, lane.id === 'urgent'),
              ])),
          addBar,
        ),
        NativeDialog.dialog(h, {
          key: 'kanban-card-dialog',
          open: opened !== undefined,
          onClose: BlockKanbanBoardState.BlockKanbanBoardMessage.Closed(),
          title: opened?.title ?? '',
          description: opened?.about ?? '',
          content:
            opened === undefined
              ? undefined
              : BlockKanbanBoardViews.nativeKanbanDialogContent(h, theme, opened),
        }),
      );
  },
});

export function blockKanbanBoard<M>(h: ThemedH<M>, options: BlockKanbanBoardOptions = {}) {
  return Control(h, {
    key: options.key,
    props: options.className === undefined ? {} : { className: options.className },
  });
}
