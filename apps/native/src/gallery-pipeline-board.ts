import * as Native from '@effect/ui-native/Native';
import * as PipelineBoard from '@repo/design-system/fixtures/pipeline-board';
import { pipelineBoard } from '@repo/design-system/ui/native/pipeline-board';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import * as UiPipelineBoardOptions from '@repo/design-system/ui/pipeline-board-options';
import type {
  PipelineBoardOptions,
  PipelineMove,
} from '@repo/design-system/ui/pipeline-board-options';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';

import { galleryStates } from '@/src/gallery-states';

const CardSchema = Schema.Struct({
  id: Schema.String,
  stage: Schema.String,
  name: Schema.String,
  detail: Schema.optional(Schema.String),
  age: Schema.optional(Schema.String),
  note: Schema.optional(Schema.String),
});
const MoveSchema = Schema.Struct({
  id: Schema.String,
  from: Schema.String,
  to: Schema.String,
  index: Schema.Number,
});

const PipelineDemoMessage = UiSchema.TaggedEnum({
  Moved: { move: MoveSchema },
  Retried: {},
});
type Msg = typeof PipelineDemoMessage.Type;

/** The caller side of the board: it applies each move, and Retry clears the error. */
const NativePipelineDemo = Native.component({
  name: 'NativeGalleryPipelineBoardDemo',
  reads: Theme.nativeThemeReads,
  model: Schema.Struct({ cards: Schema.Array(CardSchema), failed: Schema.Boolean }),
  message: PipelineDemoMessage,
}).make({
  init: () => ({ cards: PipelineBoard.samplePipelineCards, failed: true }),
  update: {
    Moved: ($, { move }) =>
      $.evolve({ cards: UiPipelineBoardOptions.applyPipelineMove($.model.cards, move) }),
    Retried: ($) => $.evolve({ failed: false }),
  },
  view: (h, model) => {
    const board = (
      key: string,
      extra: Pick<
        PipelineBoardOptions<Msg>,
        'status' | 'errorMessage' | 'onRetry' | 'pending' | 'defaultView'
      > = {},
      cards: ReadonlyArray<(typeof model.cards)[number]> = model.cards,
    ) =>
      pipelineBoard(h, {
        key,
        title: 'Sales pipeline',
        stages: PipelineBoard.samplePipelineStages,
        cards,
        // Only the stored leads take moves, so only they say how; the sample boards are read-only.
        ...(cards === model.cards && extra.status === undefined
          ? {
              description: 'Move cards between stages with the arrows on each card.',
              onMove: (move: PipelineMove) => PipelineDemoMessage.Moved({ move }),
            }
          : {}),
        ...extra,
      });
    return galleryStates(h, board('workspace-pipeline-board'), [
      { label: 'Loading', view: board('pipeline-loading', { status: 'loading' }) },
      {
        label: 'Error',
        view: model.failed
          ? board('pipeline-error', {
              status: 'error',
              errorMessage: 'The pipeline could not load. Check your connection.',
              onRetry: () => PipelineDemoMessage.Retried(),
            })
          : board('pipeline-retried'),
      },
      {
        label: 'A move in flight',
        view: board('pipeline-pending', { pending: ['c4'], defaultView: 'list' }),
      },
      { label: 'Empty', view: board('pipeline-empty', {}, []) },
      {
        label: 'Long text',
        view: board(
          'pipeline-long',
          { defaultView: 'list' },
          PipelineBoard.samplePipelineLongCards,
        ),
      },
    ]);
  },
});

export function galleryPipelineBoard<M>(h: ThemedH<M>) {
  return { 'pipeline-board': () => NativePipelineDemo(h, { key: 'gallery-pipeline-board' }) };
}
