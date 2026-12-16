import * as BlockColors from '@repo/design-system/ui/block-colors';
import * as BlockKanbanBoardData from '@repo/design-system/ui/block-kanban-board-data';
import type { KanbanCard, KanbanPerson } from '@repo/design-system/ui/block-kanban-board-data';
import { blockChrome } from '@repo/design-system/ui/styles/block-chrome';
import { icon } from '@repo/design-system/ui/web/icon';
import { blockKanbanBoardWeb as web } from '@repo/design-system/ui/web/internal/block-kanban-board.stylex';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';
import { Calendar, ListTree } from 'lucide';

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className;

function kanbanInitials<M>(h: Html.H<M>, person: KanbanPerson) {
  const toneColor = BlockKanbanBoardData.KANBAN_TONE_COLORS[person.tone];
  return h.span
    .attr('title', person.name)
    .class(css(web.initialsBadge))
    .style({
      borderColor: toneColor,
      backgroundColor: BlockColors.withAlpha(toneColor, 0.18),
    })
    .children(person.initials);
}

export function kanbanModeSwitch<M>(
  h: Html.H<M>,
  mode: 'status' | 'lanes',
  onChange: (next: 'status' | 'lanes') => M,
) {
  const options = [
    { value: 'status' as const, label: 'Status' },
    { value: 'lanes' as const, label: 'Swimlanes' },
  ];
  return h.div
    .attr('role', 'radiogroup')
    .attr('aria-label', 'Group cards by')
    .class(css(blockChrome.picker))
    .children(
      options.map((opt) => {
        const active = opt.value === mode;
        return h.button
          .key(opt.value)
          .attr('type', 'button')
          .attr('role', 'radio')
          .attr('aria-checked', active ? 'true' : 'false')
          .class(
            css(
              blockChrome.pickerItem,
              blockChrome.pickerLabel,
              active && blockChrome.pickerItemOn,
              active && blockChrome.pickerLabelOn,
            ),
          )
          .on('click', onChange(opt.value))
          .children(opt.label);
      }),
    );
}

export function kanbanCardView<M>(h: Html.H<M>, card: KanbanCard, onOpen: (id: string) => M) {
  const tone = BlockKanbanBoardData.KANBAN_LABEL_TONES[card.label] ?? 'blue';
  const dotColor = BlockKanbanBoardData.KANBAN_TONE_COLORS[tone];
  const owner =
    BlockKanbanBoardData.KANBAN_PEOPLE[card.owner] ?? BlockKanbanBoardData.KANBAN_PEOPLE['iv'];
  const colTitle =
    BlockKanbanBoardData.KANBAN_COLUMNS.find((c) => c.id === card.status)?.title ?? card.status;
  return h.button
    .attr('type', 'button')
    .class(css(web.cardButton))
    .attr('aria-label', `${card.id}, ${card.title}, in ${colTitle}, due ${card.due}`)
    .attr('aria-haspopup', 'dialog')
    .on('click', onOpen(card.id))
    .children(
      h.div
        .class(css(web.cardTop))
        .children(
          h.span.class(css(web.cardId)).children(card.id),
          h.span
            .class(css(web.cardLabel))
            .children(
              h.span
                .attr('aria-hidden', 'true')
                .class(css(web.dot))
                .style({ backgroundColor: dotColor }),
              card.label,
            ),
        ),
      h.span.class(css(web.cardTitle)).children(card.title),
      h.div
        .class(css(web.cardMeta))
        .children(
          h.span.class(css(web.metaItem)).children(icon(h, { icon: Calendar, size: 14 }), card.due),
          h.span
            .class(css(web.metaItem))
            .children(icon(h, { icon: ListTree, size: 14 }), `${card.done}/${card.subtasks}`),
          h.span.class(css(web.pointsChip)).children(`${card.points} pt`),
          owner === undefined ? '' : kanbanInitials(h, owner),
        ),
    );
}

export function kanbanDialogContent<M>(h: Html.H<M>, card: KanbanCard) {
  const colTitle =
    BlockKanbanBoardData.KANBAN_COLUMNS.find((c) => c.id === card.status)?.title ?? card.status;
  const owner = BlockKanbanBoardData.KANBAN_PEOPLE[card.owner];
  const fields: ReadonlyArray<readonly [string, string]> = [
    ['Reference', card.id],
    ['Column', colTitle],
    ['Label', card.label],
    ['Due', card.due],
    ['Subtasks', `${card.done} of ${card.subtasks} done`],
    ['Owner', owner === undefined ? card.owner : owner.name],
  ];
  return h.dl
    .class(css(web.dialogGrid))
    .children(
      fields.map(([term, value]) =>
        h.div
          .key(`d-${term}`)
          .children(
            h.dt.class(css(web.dialogTerm)).children(term),
            h.dd.class(css(web.dialogDesc)).children(value),
          ),
      ),
    );
}
