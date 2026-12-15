import * as Kanban from '@repo/design-system/fixtures/kanban';
import type { SampleTask } from '@repo/design-system/fixtures/kanban';
import type { KanbanOptions } from '@repo/design-system/ui/kanban-options';
import { color, font, space, text, weight } from '@repo/design-system/ui/tokens.stylex';
import { kanban } from '@repo/design-system/ui/web/kanban';
import * as stylex from '@stylexjs/stylex';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';

import { galleryStates } from '@/src/gallery-states';

const layout = stylex.create({
  frame: { width: '100%', maxWidth: 'calc(var(--spacing) * 190)' },
  taskRow: {
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: space[2],
    width: '100%',
  },
  taskTitle: {
    minWidth: 0,
    color: color.fg,
    fontFamily: font.sans,
    fontSize: text.label,
    fontWeight: weight.medium,
    lineHeight: space[5],
  },
  taskTag: {
    flexShrink: 0,
    color: color.fgMuted,
    fontFamily: font.sans,
    fontSize: text.caption,
    lineHeight: space[4],
  },
});

const TaskSchema = Schema.Struct({ id: Schema.String, title: Schema.String, tag: Schema.String });
const ColumnSchema = Schema.Struct({
  id: Schema.String,
  title: Schema.String,
  items: Schema.Array(TaskSchema),
});

const KanbanDemoMessage = UiSchema.TaggedEnum({
  Moved: { columns: Schema.Array(ColumnSchema) },
  Retried: {},
});

const taskRow = <M>(h: Html.H<M>, task: SampleTask) =>
  h.div
    .class(stylex.props(layout.taskRow).className)
    .children(
      h.span.class(stylex.props(layout.taskTitle).className).children(task.title),
      h.span.class(stylex.props(layout.taskTag).className).children(task.tag),
    );

/** The caller side of the board: it stores each move, and Retry clears the error. */
const KanbanDemo = Html.component({
  name: 'GalleryKanbanDemo',
  model: Schema.Struct({ columns: Schema.Array(ColumnSchema), failed: Schema.Boolean }),
  message: KanbanDemoMessage,
}).make({
  init: () => ({ columns: Kanban.sampleKanbanColumns, failed: true }),
  update: {
    Moved: ($, { columns }) => $.evolve({ columns }),
    Retried: ($) => $.evolve({ failed: false }),
  },
  view: (h, model) => {
    const board = (
      key: string,
      extra: Pick<
        KanbanOptions<typeof KanbanDemoMessage.Type, SampleTask>,
        'status' | 'errorMessage' | 'onRetry' | 'pending'
      > = {},
      columns: ReadonlyArray<(typeof model.columns)[number]> = model.columns,
    ) =>
      kanban<typeof KanbanDemoMessage.Type, SampleTask>(h, {
        key,
        label: 'Sprint tasks',
        columns,
        getItemId: (task) => task.id,
        getItemLabel: (task) => task.title,
        renderItem: (task) => taskRow(h, task),
        // Only the boards of the stored sprint take moves; the sample boards are read-only.
        ...(columns === model.columns
          ? {
              onMove: (_move: unknown, next: typeof columns) =>
                KanbanDemoMessage.Moved({
                  columns: next.map((c) => ({ id: c.id, title: c.title, items: [...c.items] })),
                }),
            }
          : {}),
        ...extra,
      });
    return h.div.class(stylex.props(layout.frame).className).children(
      galleryStates(h, board('gallery-kanban'), [
        { label: 'Loading', view: board('gallery-kanban-loading', { status: 'loading' }) },
        {
          label: 'Error',
          view: model.failed
            ? board('gallery-kanban-error', {
                status: 'error',
                errorMessage: 'The sprint could not load. Check your connection.',
                onRetry: () => KanbanDemoMessage.Retried(),
              })
            : board('gallery-kanban-retried'),
        },
        { label: 'A move in flight', view: board('gallery-kanban-pending', { pending: ['t4'] }) },
        {
          label: 'Empty',
          view: board('gallery-kanban-empty', {}, Kanban.sampleKanbanEmptyColumns),
        },
        {
          label: 'Long text',
          view: board('gallery-kanban-long', {}, Kanban.sampleKanbanLongColumns),
        },
      ]),
    );
  },
});

export function galleryKanban<M>(h: Html.H<M>) {
  return { kanban: () => KanbanDemo(h, { key: 'gallery-kanban' }) };
}
