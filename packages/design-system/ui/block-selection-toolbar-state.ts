import * as BlockSelectionToolbarData from '@repo/design-system/ui/block-selection-toolbar-data';
import { Schema } from 'effect';
import { Component, UiSchema } from 'effect/ui';

export const SelectionNotice = Schema.Struct({
  kind: Schema.Literals(['archived', 'deleted', 'offered']),
  ids: Schema.Array(Schema.String),
});

export const BlockSelectionToolbarMessage = UiSchema.TaggedEnum({
  Toggled: { id: Schema.String, on: Schema.Boolean },
  ToggledAll: { on: Schema.Boolean },
  Cleared: {},
  Offered: {},
  Archived: {},
  Deleted: {},
  Undone: {},
});

export const blockSelectionToolbarSpec = {
  name: 'DesignSystemBlockSelectionToolbar',
  props: Schema.Struct({ className: Schema.optional(Schema.String) }),
  model: Schema.Struct({
    present: Schema.Array(Schema.String),
    selected: Schema.Array(Schema.String),
    notice: Schema.NullOr(SelectionNotice),
  }),
  message: BlockSelectionToolbarMessage,
} as const;

const definition = Component.define(blockSelectionToolbarSpec);
const Message = BlockSelectionToolbarMessage;

const state = {
  init: definition.init(() => ({
    present: BlockSelectionToolbarData.REQUESTS.map((r) => r.id),
    selected: ['r1', 'r3'],
    notice: null,
  })),
  update: definition.update({
    Toggled: ($, { id, on }) =>
      $.evolve({
        selected: on
          ? [...$.model.selected.filter((s) => s !== id), id]
          : $.model.selected.filter((s) => s !== id),
      }),
    ToggledAll: ($, { on }) => $.evolve({ selected: on ? [...$.model.present] : [] }),
    Cleared: ($) => $.evolve({ selected: [] }),
    Offered: ($) =>
      $.model.selected.length === 0
        ? $.model
        : $.evolve({ selected: [], notice: { kind: 'offered' as const, ids: $.model.selected } }),
    Archived: ($) =>
      $.model.selected.length === 0
        ? $.model
        : $.evolve({
            present: $.model.present.filter((p) => !$.model.selected.includes(p)),
            selected: [],
            notice: { kind: 'archived' as const, ids: $.model.selected },
          }),
    Deleted: ($) =>
      $.model.selected.length === 0
        ? $.model
        : $.evolve({
            present: $.model.present.filter((p) => !$.model.selected.includes(p)),
            selected: [],
            notice: { kind: 'deleted' as const, ids: $.model.selected },
          }),
    Undone: ($) =>
      $.model.notice === null || $.model.notice.kind === 'offered'
        ? $.model
        : $.evolve({
            present: [...$.model.present, ...$.model.notice.ids].toSorted(
              (a, b) =>
                BlockSelectionToolbarData.requestOrder(a) -
                BlockSelectionToolbarData.requestOrder(b),
            ),
            notice: null,
          }),
  }),
};

type Model = typeof blockSelectionToolbarSpec.model.Type;
type Update = Component.Update<
  Model,
  typeof Message.Type,
  never,
  typeof blockSelectionToolbarSpec.props.Type
>;

const blockSelectionToolbarStateRaw = {
  init: state.init,
  update: ($: Update, message: typeof Message.Type) => state.update($, message),
};

export function blockSelectionToolbarView(model: Model) {
  const rows = BlockSelectionToolbarData.REQUESTS.filter((r) => model.present.includes(r.id));
  const count = model.selected.length;
  const all = rows.length > 0 && count === rows.length;
  const { notice } = model;
  let noticeText = '';
  if (notice !== null) {
    if (notice.kind === 'offered') {
      noticeText = `Slot offers sent to ${BlockSelectionToolbarData.requestCountText(notice.ids.length)}.`;
    } else if (notice.kind === 'archived') {
      noticeText = `${BlockSelectionToolbarData.requestCountText(notice.ids.length)} archived`;
    } else {
      noticeText = `${BlockSelectionToolbarData.requestCountText(notice.ids.length)} deleted`;
    }
  }
  return { rows, count, all, notice, noticeText };
}

type BlockSelectionToolbarStateUpdate = Component.Update<
  typeof blockSelectionToolbarSpec.model.Type,
  typeof blockSelectionToolbarSpec.message.Type,
  never,
  typeof blockSelectionToolbarSpec.props.Type
>;

export const blockSelectionToolbarState = {
  ...blockSelectionToolbarStateRaw,
  update: (
    $: BlockSelectionToolbarStateUpdate,
    message: typeof blockSelectionToolbarSpec.message.Type,
  ) => blockSelectionToolbarStateRaw.update($, message),
};
