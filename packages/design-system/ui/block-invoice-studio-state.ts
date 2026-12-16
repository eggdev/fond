import * as BlockInvoiceStudioData from '@repo/design-system/ui/block-invoice-studio-data';
import { Schema } from 'effect';
import { Component, UiSchema } from 'effect/ui';

export const BlockInvoiceStudioMessage = UiSchema.TaggedEnum({
  EditedLine: {
    id: Schema.Number,
    field: Schema.Literals(['desc', 'qty', 'rate']),
    value: Schema.String,
  },
  RemovedLine: { id: Schema.Number },
  AddedLine: {},
  PickedTax: { rate: Schema.Number },
  EditedNote: { value: Schema.String },
  Saved: {},
  Discarded: {},
});

const SavedSnapshotSchema = Schema.Struct({
  lines: Schema.Array(BlockInvoiceStudioData.InvoiceLineSchema),
  taxRate: Schema.Number,
  note: Schema.String,
});

export const blockInvoiceStudioSpec = {
  name: 'DesignSystemBlockInvoiceStudio',
  props: Schema.Struct({ className: Schema.optional(Schema.String) }),
  model: Schema.Struct({
    lines: Schema.Array(BlockInvoiceStudioData.InvoiceLineSchema),
    nextId: Schema.Number,
    taxRate: Schema.Number,
    note: Schema.String,
    saved: SavedSnapshotSchema,
  }),
  message: BlockInvoiceStudioMessage,
} as const;

const definition = Component.define(blockInvoiceStudioSpec);

export type BlockInvoiceStudioModel = (typeof blockInvoiceStudioSpec)['model']['Type'];

const blockInvoiceStudioStateRaw = {
  init: definition.init(() => ({
    lines: BlockInvoiceStudioData.INITIAL_LINES,
    nextId: 4,
    taxRate: 0.085,
    note: BlockInvoiceStudioData.INITIAL_NOTE,
    saved: {
      lines: BlockInvoiceStudioData.INITIAL_LINES,
      taxRate: 0.085,
      note: BlockInvoiceStudioData.INITIAL_NOTE,
    },
  })),
  update: definition.update({
    EditedLine: ($, { id, field, value }) =>
      $.evolve({
        lines: $.model.lines.map((l) => (l.id === id ? { ...l, [field]: value } : l)),
      }),
    RemovedLine: ($, { id }) => $.evolve({ lines: $.model.lines.filter((l) => l.id !== id) }),
    AddedLine: ($) =>
      $.evolve({
        lines: [...$.model.lines, { id: $.model.nextId, desc: '', qty: '1', rate: '0' }],
        nextId: $.model.nextId + 1,
      }),
    PickedTax: ($, { rate }) => $.evolve({ taxRate: rate }),
    EditedNote: ($, { value }) => $.evolve({ note: value }),
    Saved: ($) =>
      $.evolve({
        saved: {
          lines: $.model.lines,
          taxRate: $.model.taxRate,
          note: $.model.note,
        },
      }),
    Discarded: ($) =>
      $.evolve({
        lines: $.model.saved.lines,
        taxRate: $.model.saved.taxRate,
        note: $.model.saved.note,
      }),
  }),
};

export function blockInvoiceStudioView(model: BlockInvoiceStudioModel) {
  const dirty =
    model.taxRate !== model.saved.taxRate ||
    model.note !== model.saved.note ||
    model.lines.length !== model.saved.lines.length ||
    model.lines.some((line, index) => {
      const saved = model.saved.lines[index];
      return (
        saved === undefined ||
        line.id !== saved.id ||
        line.desc !== saved.desc ||
        line.qty !== saved.qty ||
        line.rate !== saved.rate
      );
    });
  const subtotal = model.lines.reduce((sum, l) => sum + BlockInvoiceStudioData.lineCents(l), 0);
  const tax = Math.round(subtotal * model.taxRate);
  const total = subtotal + tax;
  return { dirty, subtotal, tax, total };
}

type BlockInvoiceStudioStateUpdate = Component.Update<
  typeof blockInvoiceStudioSpec.model.Type,
  typeof blockInvoiceStudioSpec.message.Type,
  never,
  typeof blockInvoiceStudioSpec.props.Type
>;

export const blockInvoiceStudioState = {
  ...blockInvoiceStudioStateRaw,
  update: ($: BlockInvoiceStudioStateUpdate, message: typeof blockInvoiceStudioSpec.message.Type) =>
    blockInvoiceStudioStateRaw.update($, message),
};
