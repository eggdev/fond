import * as Native from '@effect/ui-native/Native';
import * as Kanban from '@repo/design-system/fixtures/kanban';
import type { SampleTask } from '@repo/design-system/fixtures/kanban';
import type { KanbanOptions } from '@repo/design-system/ui/kanban-options';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import { kanban } from '@repo/design-system/ui/native/kanban';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import * as Typography from '@repo/design-system/ui/native/typography';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';

import { galleryStates } from '@/src/gallery-states';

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

const taskRow = <M>(h: ThemedH<M>, task: SampleTask) =>
  h.view
    .style({
      flexDirection: 'row',
      justifyContent: 'space-between',
      gap: NativeTokens.nativeMetrics.spacing * 2,
    })
    .children(
      h.view
        .style({ flexShrink: 1, flexGrow: 1 })
        .children(Typography.small(h).children(task.title)),
      Typography.muted(h).children(task.tag),
    );

/** The caller side of the board: it stores each move, and Retry clears the error. */
const NativeKanbanDemo = Native.component({
  name: 'NativeGalleryKanbanDemo',
  reads: Theme.nativeThemeReads,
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
    return galleryStates(h, board('gallery-kanban'), [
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
      { label: 'Empty', view: board('gallery-kanban-empty', {}, Kanban.sampleKanbanEmptyColumns) },
      {
        label: 'Long text',
        view: board('gallery-kanban-long', {}, Kanban.sampleKanbanLongColumns),
      },
    ]);
  },
});

export function galleryKanban<M>(h: ThemedH<M>) {
  return { kanban: () => NativeKanbanDemo(h, { key: 'gallery-kanban' }) };
}
