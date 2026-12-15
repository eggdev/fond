import * as BlockLabels from '@repo/design-system/ui/block-labels';
import * as UiBlockTwoFactorSetupOptions from '@repo/design-system/ui/block-two-factor-setup-options';
import type { BlockTwoFactorSetupOptions } from '@repo/design-system/ui/block-two-factor-setup-options';
import * as CopyState from '@repo/design-system/ui/copy-state';
import { Effect, Schema, Stream } from 'effect';
import { Command, Component, Subscription, UiSchema } from 'effect/ui';

/** How long "Copied" stays on a copy button. */
const COPIED_MS = 1800;
/** A code has this many digits. */
export const TWO_FACTOR_CODE_LENGTH = 6;

export const BlockTwoFactorSetupMessage = UiSchema.TaggedEnum({
  Continued: {},
  CodeEdited: { value: Schema.String },
  /** Confirm pressed (`null`: the code typed so far) or the field filled. */
  Verified: { value: Schema.NullOr(Schema.String) },
  WentBack: {},
  CopyPressed: { what: Schema.Literals(['key', 'codes']) },
  Copied: { what: Schema.Literals(['key', 'codes']), ok: Schema.Boolean },
  CopyReset: { generation: Schema.Number },
  Downloaded: {},
  Saved: { on: Schema.Boolean },
  TurnedOn: {},
  Retried: {},
});

const blockTwoFactorSetupEvents = UiSchema.TaggedEnum({
  Verify: { code: Schema.String },
  Enable: {},
  Retry: {},
});

export const blockTwoFactorSetupSpec = {
  name: 'DesignSystemBlockTwoFactorSetup',
  props: Schema.Struct({
    className: Schema.optional(Schema.String),
    secret: Schema.String,
    qrPath: Schema.String,
    qrSize: Schema.Number,
    backupCodes: Schema.Array(Schema.String),
    codesText: Schema.String,
    codesFileName: Schema.String,
    status: BlockLabels.blockStatus,
    errorMessage: Schema.String,
    codeStatus: Schema.Literals(['idle', 'error', 'success']),
    codeError: Schema.String,
    verifyPending: Schema.Boolean,
    enabled: Schema.Boolean,
    enablePending: Schema.Boolean,
    enableError: Schema.String,
    locale: Schema.optional(Schema.String),
    labels: Schema.Record(Schema.String, Schema.String),
    writeText: Schema.optional(CopyState.ClipboardWriter),
  }),
  model: Schema.Struct({
    /** 0 scan, 1 confirm, 2 the code was sent (the codes once accepted). */
    step: Schema.Number,
    code: Schema.String,
    /** The code last sent to the server: its answer holds only while the field still shows it. */
    sentCode: Schema.String,
    /** A problem found before asking the server: too few digits. */
    incomplete: Schema.Boolean,
    copied: Schema.Literals(['none', 'key', 'codes']),
    copyFailed: Schema.Boolean,
    copyGeneration: Schema.Number,
    downloadSeq: Schema.Number,
    saved: Schema.Boolean,
    focusSeq: Schema.Number,
  }),
  message: BlockTwoFactorSetupMessage,
  events: blockTwoFactorSetupEvents,
} as const;

type Props = typeof blockTwoFactorSetupSpec.props.Type;
type Model = typeof blockTwoFactorSetupSpec.model.Type;
type Message = typeof BlockTwoFactorSetupMessage.Type;
type Update = Component.Update<Model, Message, typeof blockTwoFactorSetupEvents.Type, Props>;

const Events = blockTwoFactorSetupEvents;
const Message = BlockTwoFactorSetupMessage;

const copyText = Command.make(
  'BlockTwoFactorSetupCopy',
  {
    args: {
      value: Schema.String,
      what: Schema.Literals(['key', 'codes']),
      writeText: Schema.optional(CopyState.ClipboardWriter),
    },
  },
  ({ value, what, writeText }) =>
    CopyState.DeviceClipboard.pipe(
      Effect.flatMap((platform) => Effect.tryPromise(() => (writeText ?? platform)(value))),
      Effect.match({
        onFailure: () => Message.Copied({ what, ok: false }),
        onSuccess: () => Message.Copied({ what, ok: true }),
      }),
    ),
);
const definition = Component.define(blockTwoFactorSetupSpec);

/** The server's answer for the code on screen: `idle` once the user edits it. */
export const twoFactorAnswer = (props: Props, model: Model) =>
  model.code === model.sentCode && !props.verifyPending ? props.codeStatus : 'idle';

/** The step on screen: turned on shows the last one, and a sent code waits on step 1 until it is accepted. */
export function twoFactorStep(props: Props, model: Model): 0 | 1 | 2 | 3 {
  if (props.enabled) {
    return 3;
  }
  if (model.step >= 2) {
    return twoFactorAnswer(props, model) === 'success' ? 2 : 1;
  }
  return model.step === 1 ? 1 : 0;
}

const update = definition.update({
  Continued: ($) => $.evolve({ step: 1, incomplete: false }),
  CodeEdited: ($, { value }) => $.evolve({ code: value, step: 1, incomplete: false }),
  Verified: ($, { value }) => {
    const code = value ?? $.model.code;
    if ($.props.verifyPending) {
      return $.model;
    }
    if ($.props.codeStatus === 'success' && code === $.model.sentCode) {
      return $.evolve({ step: 2 });
    }
    if (code.length < TWO_FACTOR_CODE_LENGTH) {
      return $.evolve({ incomplete: true });
    }
    return $.evolve({ code, sentCode: code, step: 2, incomplete: false }).emit(
      Events.Verify({ code }),
    );
  },
  WentBack: ($) =>
    $.evolve({
      step: Math.max(0, twoFactorStep($.props, $.model) - 1),
      incomplete: false,
      focusSeq: $.model.focusSeq + 1,
    }),
  CopyPressed: ($, { what }) =>
    $.run(
      copyText.make({
        value: what === 'key' ? $.props.secret.replaceAll(' ', '') : $.props.codesText,
        what,
        writeText: $.props.writeText,
      }),
    ),
  Copied: ($, { what, ok }) =>
    $.evolve({ copied: what, copyFailed: !ok, copyGeneration: $.model.copyGeneration + 1 }),
  CopyReset: ($, { generation }) =>
    generation === $.model.copyGeneration
      ? $.evolve({ copied: 'none', copyFailed: false })
      : $.model,
  Downloaded: ($) => $.evolve({ downloadSeq: $.model.downloadSeq + 1 }),
  Saved: ($, { on }) => $.evolve({ saved: on }),
  TurnedOn: ($) => ($.model.saved && !$.props.enablePending ? $.emit(Events.Enable()) : $.model),
  Retried: ($) => $.emit(Events.Retry()),
});

export const blockTwoFactorSetupState = {
  init: definition.init((): Model => ({
    step: 0,
    code: '',
    sentCode: '',
    incomplete: false,
    copied: 'none',
    copyFailed: false,
    copyGeneration: 0,
    downloadSeq: 0,
    saved: false,
    focusSeq: 0,
  })),
  update: ($: Update, message: Message) => update($, message),
  /** "Copied" goes back to "Copy" a moment later; a newer copy restarts the wait. */
  subscriptions: definition.subscriptions(({ model }) => [
    model.copied !== 'none' &&
      Subscription.make('block-two-factor-copy-reset', model.copyGeneration, (generation) =>
        Stream.fromEffect(Effect.sleep(COPIED_MS)).pipe(
          Stream.as(Message.CopyReset({ generation })),
        ),
      ),
  ]),
};

/** What `BlockTwoFactorSetup(h, options)` hands the component as props. */
export const blockTwoFactorSetupProps = <M>(
  options: BlockTwoFactorSetupOptions<M>,
  writeText = options.writeText,
): Props => ({
  ...(options.className === undefined ? {} : { className: options.className }),
  secret: options.secret,
  qrPath: options.qr.path,
  qrSize: options.qr.size,
  backupCodes: options.backupCodes,
  codesText: UiBlockTwoFactorSetupOptions.twoFactorCodesText(
    options.codesHeading,
    options.backupCodes,
  ),
  codesFileName: options.codesFileName,
  status: options.status ?? 'ready',
  errorMessage: options.errorMessage ?? '',
  codeStatus: options.codeStatus ?? 'idle',
  codeError: options.codeError ?? '',
  verifyPending: options.verifyPending === true,
  enabled: options.enabled === true,
  enablePending: options.enablePending === true,
  enableError: options.enableError ?? '',
  ...(options.locale === undefined ? {} : { locale: options.locale }),
  labels: BlockLabels.withLabels(
    UiBlockTwoFactorSetupOptions.blockTwoFactorSetupLabels,
    options.labels,
  ),
  ...(writeText === undefined ? {} : { writeText }),
});

/** The options' callbacks, bound to the component's events. */
export const blockTwoFactorSetupEmit = <M>(options: BlockTwoFactorSetupOptions<M>) => ({
  Verify: ({ code }: { readonly code: string }) => options.onVerify?.(code),
  Enable: () => options.onEnable?.(),
  Retry: () => options.onRetry?.(),
});

/** What both views read: the words, the step on screen, the code field's status and the copy buttons' words. */
export function twoFactorView(props: Props, model: Model) {
  const l = BlockLabels.withLabels(
    UiBlockTwoFactorSetupOptions.blockTwoFactorSetupLabels,
    props.labels,
  );
  const answer = twoFactorAnswer(props, model);
  const check = model.incomplete
    ? { status: 'error' as const, message: l.codeIncomplete }
    : { status: answer, message: answer === 'error' ? props.codeError : '' };
  const copyWord = (what: 'key' | 'codes', label: string) => {
    if (model.copied !== what) {
      return label;
    }
    return model.copyFailed ? l.copyFailed : l.copied;
  };
  return { l, step: twoFactorStep(props, model), check, copyWord };
}
