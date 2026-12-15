import * as UiFileDiffOptions from '@repo/design-system/ui/file-diff-options';
import type { FileDiffOptions, FileDiffRow } from '@repo/design-system/ui/file-diff-options';
import { Schema } from 'effect';
import { Component, UiSchema } from 'effect/ui';

export const modes = ['unified', 'split'] as const;
const mode = Schema.Literals(modes);

export const FileMessage = UiSchema.TaggedEnum({
  Select: { mode },
  SelectRow: { index: Schema.Number },
});

const fileEvents = UiSchema.TaggedEnum({
  LineSelected: { index: Schema.UndefinedOr(Schema.Number) },
});

export const fileSpec = {
  name: 'FileDiffView',
  message: FileMessage,
  events: fileEvents,
  model: Schema.Struct({ mode, selectedIndex: Schema.NullOr(Schema.Number) }),
  props: Schema.Struct({
    file: Schema.String,
    defaultMode: mode,
    labels: Schema.Struct({
      unified: Schema.String,
      split: Schema.String,
      before: Schema.String,
      after: Schema.String,
      lines: Schema.String,
      linesSplit: Schema.String,
      line: Schema.String,
    }),
    className: Schema.optional(Schema.String),
    rows: Schema.Array(
      Schema.Struct({
        old: Schema.NullOr(Schema.Number),
        cur: Schema.NullOr(Schema.Number),
        type: Schema.Literals(['ctx', 'del', 'add']),
        text: Schema.String,
      }),
    ),
  }),
};

type Update = Component.Update<
  typeof fileSpec.model.Type,
  typeof FileMessage.Type,
  typeof fileEvents.Type,
  typeof fileSpec.props.Type
>;

export const fileState = {
  init: Component.define(fileSpec).init(($): typeof fileSpec.model.Type => ({
    mode: $.props.defaultMode,
    selectedIndex: null,
  })),
  update: {
    Select: ($: Update, msg: { readonly mode: (typeof modes)[number] }) =>
      $.evolve({ mode: msg.mode, selectedIndex: null }),
    SelectRow: ($: Update, { index }: { readonly index: number }) => {
      const selectedIndex = $.model.selectedIndex === index ? null : index;
      return $.evolve({ selectedIndex }).emit(
        fileEvents.LineSelected({ index: selectedIndex ?? undefined }),
      );
    },
  },
};

export const fileProps = <M>(options: FileDiffOptions<M>) => ({
  file: options.file,
  rows: options.rows,
  defaultMode: options.defaultMode ?? 'unified',
  labels: { ...UiFileDiffOptions.fileDiffLabels, ...options.labels },
  ...(options.className === undefined ? {} : { className: options.className }),
});

/** Align replacements within each change block, keeping context lines on both sides. */
export function splitRows(rows: ReadonlyArray<FileDiffRow>) {
  const pairs: { before?: FileDiffRow | undefined; after?: FileDiffRow | undefined }[] = [];
  let before: FileDiffRow[] = [];
  let after: FileDiffRow[] = [];
  const flush = () => {
    for (let i = 0; i < Math.max(before.length, after.length); i++) {
      pairs.push({ before: before[i], after: after[i] });
    }
    before = [];
    after = [];
  };
  for (const row of rows) {
    if (row.type === 'ctx') {
      flush();
      pairs.push({ before: row, after: row });
    } else if (row.type === 'del') {
      before.push(row);
    } else {
      after.push(row);
    }
  }
  flush();
  return pairs;
}
