import * as BlockDocumentExtractData from '@repo/design-system/ui/block-document-extract-data';
import type { ExtractJson } from '@repo/design-system/ui/block-document-extract-data';
import { Effect, Queue, Schema, Stream } from 'effect';
import { Component, Mount, UiSchema } from 'effect/ui';

export const BlockDocumentExtractMessage = UiSchema.TaggedEnum({
  Tab: { value: Schema.String },
  Zoomed: { delta: Schema.Number },
  Fitted: {},
  Chose: { name: Schema.String, size: Schema.Number },
  Extract: {},
  Stopped: {},
  Tick: {},
  Edited: { key: Schema.String, value: Schema.String },
  Confirmed: { key: Schema.String },
  AcceptAll: {},
  Review: {},
  Pointed: { key: Schema.String },
  Focused: { key: Schema.String },
});

const Message = BlockDocumentExtractMessage;

export const BlockDocumentExtractModel = Schema.Struct({
  file: Schema.Struct({ name: Schema.String, size: Schema.Number }),
  tab: Schema.String,
  zoom: Schema.Number,
  phase: Schema.Literals(['idle', 'live', 'done', 'stopped']),
  read: Schema.Number,
  run: Schema.Number,
  edits: Schema.Record(Schema.String, Schema.String),
  confirmed: Schema.Array(Schema.String),
  accepted: Schema.Boolean,
  active: Schema.String,
  scrollTo: Schema.String,
  scrollN: Schema.Number,
  focusKey: Schema.String,
  focusN: Schema.Number,
});

export type BlockDocumentExtractModel = typeof BlockDocumentExtractModel.Type;

export const blockDocumentExtractSpec = {
  name: 'DesignSystemBlockDocumentExtract',
  props: Schema.Struct({ className: Schema.optional(Schema.String) }),
  model: BlockDocumentExtractModel,
  message: Message,
} as const;

const definition = Component.define(blockDocumentExtractSpec);

const blockDocumentExtractStateRaw = {
  init: definition.init(() => ({
    file: BlockDocumentExtractData.EXTRACT_DEFAULT_FILE,
    tab: 'fields',
    zoom: BlockDocumentExtractData.EXTRACT_FIT,
    phase: 'idle' as const,
    read: 0,
    run: 0,
    edits: {},
    confirmed: [],
    accepted: false,
    active: '',
    scrollTo: '',
    scrollN: 0,
    focusKey: '',
    focusN: 0,
  })),
  update: definition.update({
    Tab: ($, { value }) => $.evolve({ tab: value }),
    Zoomed: ($, { delta }) =>
      $.evolve({
        zoom: Math.max(
          0,
          Math.min(BlockDocumentExtractData.EXTRACT_ZOOMS.length - 1, $.model.zoom + delta),
        ),
      }),
    Fitted: ($) => $.evolve({ zoom: BlockDocumentExtractData.EXTRACT_FIT }),
    Chose: ($, { name, size }) =>
      $.evolve({
        file: { name, size },
        phase: 'idle' as const,
        read: 0,
        edits: {},
        confirmed: [],
        accepted: false,
        active: '',
      }),
    Extract: ($) =>
      $.model.phase === 'live'
        ? $.model
        : $.evolve({
            phase: 'live' as const,
            read: 0,
            run: $.model.run + 1,
            edits: {},
            confirmed: [],
            accepted: false,
            active: '',
          }),
    Stopped: ($) => ($.model.phase === 'live' ? $.evolve({ phase: 'stopped' as const }) : $.model),
    Tick: ($) => {
      const m = $.model;
      if (m.phase !== 'live') {
        return m;
      }
      const n = m.read + 1;
      return n >= BlockDocumentExtractData.EXTRACT_FIELDS.length
        ? $.evolve({ phase: 'done' as const, read: BlockDocumentExtractData.EXTRACT_FIELDS.length })
        : $.evolve({ read: n });
    },
    Edited: ($, { key, value }) =>
      $.model.read > BlockDocumentExtractData.extractIndexOf(key)
        ? $.evolve({ edits: { ...$.model.edits, [key]: value }, accepted: false })
        : $.model,
    Confirmed: ($, { key }) => {
      const m = $.model;
      if (m.read <= BlockDocumentExtractData.extractIndexOf(key)) {
        return m;
      }
      return $.evolve({
        confirmed: m.confirmed.includes(key)
          ? m.confirmed.filter((k) => k !== key)
          : [...m.confirmed, key],
        accepted: false,
      });
    },
    AcceptAll: ($) => {
      const m = $.model;
      return m.phase === 'done'
        ? $.evolve({
            confirmed: BlockDocumentExtractData.EXTRACT_FIELDS.map((f) => f.key),
            accepted: true,
          })
        : m;
    },
    Review: ($) => {
      const m = $.model;
      const next = BlockDocumentExtractData.EXTRACT_FIELDS.find(
        (f, i) =>
          i < m.read &&
          f.confidence < BlockDocumentExtractData.EXTRACT_LOW &&
          !m.confirmed.includes(f.key),
      );
      return next === undefined
        ? m
        : $.evolve({
            active: next.key,
            scrollTo: next.key,
            scrollN: m.scrollN + 1,
            focusKey: next.key,
            focusN: m.focusN + 1,
          });
    },
    Pointed: ($, { key }) => $.evolve({ active: key }),
    Focused: ($, { key }) => $.evolve({ active: key, scrollTo: key, scrollN: $.model.scrollN + 1 }),
  }),
};

/** Ticks `Tick` while `running` is true; stops when false. */
export const documentExtractClock = Mount.makeStream(
  'DocumentExtractClock',
  { args: { running: Schema.Boolean } },
  (_node: unknown, first, changes) =>
    Stream.callback<typeof Message.Type>((queue) =>
      Effect.gen(function* () {
        let timer: ReturnType<typeof setInterval> | undefined;
        const apply = (args: { readonly running: boolean }) => {
          if (args.running && timer === undefined) {
            timer = setInterval(
              () => Queue.offerUnsafe(queue, Message.Tick()),
              BlockDocumentExtractData.EXTRACT_TICK_MS,
            );
          } else if (!args.running && timer !== undefined) {
            clearInterval(timer);
            timer = undefined;
          }
        };
        apply(first);
        yield* Effect.addFinalizer(() =>
          Effect.sync(() => {
            if (timer !== undefined) {
              clearInterval(timer);
            }
          }),
        );
        yield* Stream.runForEach(changes, (next) => Effect.sync(() => apply(next)));
      }),
    ),
);

function buildExtractJson(
  has: (key: string) => boolean,
  valueOf: (key: string) => string,
): ExtractJson {
  const str = (k: string) => (has(k) ? valueOf(k) : null);
  const num = (k: string) => (has(k) ? Number(valueOf(k)) || valueOf(k) : null);
  return {
    supplier: str('supplier'),
    invoice_number: str('invoice_number'),
    issue_date: str('issue_date'),
    due_date: str('due_date'),
    bill_to: str('bill_to'),
    po_number: str('po_number'),
    subtotal: num('subtotal'),
    tax: num('tax'),
    total: num('total'),
    line_items: ['l1', 'l2', 'l3'].map((id) => ({
      description: str(`${id}_description`),
      quantity: num(`${id}_quantity`),
      amount: num(`${id}_amount`),
    })),
  };
}

export const blockDocumentExtractView = (model: BlockDocumentExtractModel) => {
  const live = model.phase === 'live';
  const zoom =
    BlockDocumentExtractData.EXTRACT_ZOOMS[model.zoom] ??
    BlockDocumentExtractData.EXTRACT_ZOOMS[BlockDocumentExtractData.EXTRACT_FIT];
  const has = (key: string) => model.read > BlockDocumentExtractData.extractIndexOf(key);
  const valueOf = (key: string) =>
    has(key)
      ? (model.edits[key] ??
        BlockDocumentExtractData.EXTRACT_FIELDS[BlockDocumentExtractData.extractIndexOf(key)]
          ?.value ??
        '')
      : '';
  const isConfirmed = (key: string) => model.confirmed.includes(key);
  const needReview = BlockDocumentExtractData.EXTRACT_FIELDS.filter(
    (f, i) =>
      i < model.read &&
      f.confidence < BlockDocumentExtractData.EXTRACT_LOW &&
      !model.confirmed.includes(f.key) &&
      model.edits[f.key] === undefined,
  ).length;
  const custom = model.file.name !== BlockDocumentExtractData.EXTRACT_DEFAULT_FILE.name;
  let statusText = `${BlockDocumentExtractData.EXTRACT_FIELDS.length} fields read, ${model.confirmed.length} confirmed.${needReview > 0 ? ` ${needReview} need a look.` : ''}${custom ? ' Sample values: no file is read here.' : ''}`;
  if (model.phase === 'idle') {
    statusText = `${BlockDocumentExtractData.EXTRACT_FIELDS.length} fields to fill from this document.`;
  } else if (live) {
    statusText = `Reading the page: ${model.read} of ${BlockDocumentExtractData.EXTRACT_FIELDS.length} fields.`;
  } else if (model.phase === 'stopped') {
    statusText = `Stopped after ${model.read} of ${BlockDocumentExtractData.EXTRACT_FIELDS.length} fields.`;
  }

  const jsonValue = buildExtractJson(has, valueOf);

  const tab = model.tab === 'json' || model.tab === 'schema' ? model.tab : 'fields';
  const allRead = model.phase === 'done';
  const allConfirmed = model.confirmed.length === BlockDocumentExtractData.EXTRACT_FIELDS.length;

  return {
    live,
    zoom,
    has,
    valueOf,
    isConfirmed,
    needReview,
    statusText,
    jsonValue,
    tab,
    allRead,
    allConfirmed,
  };
};

type BlockDocumentExtractStateUpdate = Component.Update<
  typeof blockDocumentExtractSpec.model.Type,
  typeof blockDocumentExtractSpec.message.Type,
  never,
  typeof blockDocumentExtractSpec.props.Type
>;

export const blockDocumentExtractState = {
  ...blockDocumentExtractStateRaw,
  update: (
    $: BlockDocumentExtractStateUpdate,
    message: typeof blockDocumentExtractSpec.message.Type,
  ) => blockDocumentExtractStateRaw.update($, message),
};
