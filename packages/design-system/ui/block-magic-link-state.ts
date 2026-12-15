import * as BlockLabels from '@repo/design-system/ui/block-labels';
import { blockMagicLinkLabels } from '@repo/design-system/ui/block-magic-link-options';
import type {
  BlockMagicLinkLabels,
  BlockMagicLinkOptions,
} from '@repo/design-system/ui/block-magic-link-options';
import * as CopyState from '@repo/design-system/ui/copy-state';
import { Effect, Schema, Stream } from 'effect';
import { Command, Component, Subscription, UiSchema } from 'effect/ui';

/** How long "Copied" stays on the copy button. */
const COPIED_MS = 1800;

const KNOWN_DOMAINS = [
  'gmail.com',
  'outlook.com',
  'hotmail.com',
  'yahoo.com',
  'icloud.com',
  'proton.me',
  'live.com',
] as const;

const EMAIL_RE = /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)+$/u;

function editDistance(a: string, b: string): number {
  const d: number[][] = globalThis.Array.from({ length: a.length + 1 }, (_, i) =>
    globalThis.Array.from({ length: b.length + 1 }, (_v, j) => {
      if (i === 0) {
        return j;
      }
      if (j === 0) {
        return i;
      }
      return 0;
    }),
  );
  for (let i = 1; i <= a.length; i++) {
    const row = d[i];
    const prev = d[i - 1];
    if (row === undefined || prev === undefined) {
      continue;
    }
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let best = Math.min((prev[j] ?? 0) + 1, (row[j - 1] ?? 0) + 1, (prev[j - 1] ?? 0) + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        const twoBack = d[i - 2];
        if (twoBack !== undefined) {
          best = Math.min(best, (twoBack[j - 2] ?? 0) + 1);
        }
      }
      row[j] = best;
    }
  }
  return d[a.length]?.[b.length] ?? 0;
}

/** What is wrong with an address, or `null` when it can be used. */
export function emailProblem(
  value: string,
  labels: Pick<BlockMagicLinkLabels, 'emailRequired' | 'emailInvalid'> = blockMagicLinkLabels,
): string | null {
  const text = value.trim();
  if (text === '') {
    return labels.emailRequired;
  }
  return EMAIL_RE.test(text) ? null : labels.emailInvalid;
}

/** A corrected address when the domain is a near miss of a common one, else `null`. */
export function suggestEmail(value: string): string | null {
  const text = value.trim();
  if (emailProblem(text) !== null) {
    return null;
  }
  const at = text.lastIndexOf('@');
  const domain = text.slice(at + 1).toLowerCase();
  if (KNOWN_DOMAINS.some((known) => known === domain)) {
    return null;
  }
  let best: string | null = null;
  let bestDistance = 3;
  for (const known of KNOWN_DOMAINS) {
    const away = editDistance(domain, known);
    if (away < bestDistance) {
      best = known;
      bestDistance = away;
    }
  }
  return best !== null && bestDistance <= 2 ? `${text.slice(0, at)}@${best}` : null;
}

export const BlockMagicLinkMessage = UiSchema.TaggedEnum({
  Edited: { value: Schema.String },
  Submitted: {},
  AcceptedSuggestion: {},
  ResentLink: {},
  ChangedEmail: {},
  CopyPressed: {},
  OpenedMail: {},
  Copied: { ok: Schema.Boolean },
  CopyReset: { generation: Schema.Number },
  UsedWorkAccount: {},
  UsedSso: {},
});

const Message = BlockMagicLinkMessage;

const blockMagicLinkEvents = UiSchema.TaggedEnum({
  Submit: { email: Schema.String },
  Resend: { email: Schema.String },
  ChangeEmail: {},
  WorkAccount: {},
  Sso: {},
  CopySubject: {},
  OpenMail: {},
});
const Events = blockMagicLinkEvents;

export const blockMagicLinkSpec = {
  name: 'BlockMagicLink',
  props: Schema.Struct({
    className: Schema.optional(Schema.String),
    sentTo: Schema.optional(Schema.String),
    subject: Schema.String,
    termsHref: Schema.String,
    privacyHref: Schema.String,
    resendInSeconds: Schema.Number,
    error: Schema.String,
    notice: Schema.String,
    pending: Schema.String,
    done: Schema.Boolean,
    hasOpenMail: Schema.Boolean,
    labels: Schema.Record(Schema.String, Schema.String),
    writeText: Schema.optional(CopyState.ClipboardWriter),
  }),
  model: Schema.Struct({
    email: Schema.String,
    /** A problem found on the device, before asking the server. */
    error: Schema.NullOr(Schema.String),
    suggestion: Schema.NullOr(Schema.String),
    suggestionFor: Schema.NullOr(Schema.String),
    copied: Schema.Literals(['idle', 'copied', 'failed']),
    copyGeneration: Schema.Number,
    /** The address whose server refusal is current; null hides a refusal from an earlier step. */
    lastSubmitted: Schema.NullOr(Schema.String),
  }),
  message: Message,
  events: blockMagicLinkEvents,
} as const;

type Props = typeof blockMagicLinkSpec.props.Type;
export type BlockMagicLinkModel = typeof blockMagicLinkSpec.model.Type;
type Update = Component.Update<
  BlockMagicLinkModel,
  typeof Message.Type,
  typeof blockMagicLinkEvents.Type,
  Props
>;

const definition = Component.define(blockMagicLinkSpec);

/** The labels a view reads, typed again from the props' record. */
export const magicLinkLabels = (props: Props): BlockMagicLinkLabels =>
  BlockLabels.withLabels(blockMagicLinkLabels, props.labels);

const copySubject = Command.make(
  'BlockMagicLinkCopy',
  { args: { value: Schema.String, writeText: Schema.optional(CopyState.ClipboardWriter) } },
  ({ value, writeText }) =>
    CopyState.DeviceClipboard.pipe(
      Effect.flatMap((platform) => Effect.tryPromise(() => (writeText ?? platform)(value))),
      Effect.match({
        onFailure: () => Message.Copied({ ok: false }),
        onSuccess: () => Message.Copied({ ok: true }),
      }),
    ),
);

const busy = (props: Props) => props.pending !== '';

const update = definition.update({
  Edited: ($, { value }) =>
    $.evolve({ email: value, error: null, suggestion: null, suggestionFor: null }),
  Submitted: ($) => {
    const problem = emailProblem($.model.email, magicLinkLabels($.props));
    if (problem !== null) {
      return $.evolve({ error: problem, suggestion: null });
    }
    const email = $.model.email.trim();
    const fix = suggestEmail(email);
    if (fix !== null && $.model.suggestionFor !== email) {
      return $.evolve({ suggestion: fix, suggestionFor: email, error: null });
    }
    return busy($.props)
      ? $.model
      : $.evolve({ email, suggestion: null, error: null, lastSubmitted: email }).emit(
          Events.Submit({ email }),
        );
  },
  AcceptedSuggestion: ($) =>
    $.model.suggestion === null
      ? $.model
      : $.evolve({
          email: $.model.suggestion,
          suggestion: null,
          suggestionFor: null,
          error: null,
        }),
  ResentLink: ($) =>
    $.props.resendInSeconds > 0 || busy($.props)
      ? $.model
      : $.emit(Events.Resend({ email: $.props.sentTo ?? $.model.email })),
  ChangedEmail: ($) => $.evolve({ copied: 'idle', lastSubmitted: null }).emit(Events.ChangeEmail()),
  CopyPressed: ($) =>
    $.run(copySubject.make({ value: $.props.subject, writeText: $.props.writeText })),
  Copied: ($, { ok }) => {
    const next = $.evolve({
      copied: ok ? 'copied' : 'failed',
      copyGeneration: $.model.copyGeneration + 1,
    });
    return ok ? next.emit(Events.CopySubject()) : next;
  },
  CopyReset: ($, { generation }) =>
    generation === $.model.copyGeneration ? $.evolve({ copied: 'idle' }) : $.model,
  OpenedMail: ($) => $.emit(Events.OpenMail()),
  UsedWorkAccount: ($) =>
    busy($.props)
      ? $.model
      : $.evolve({ lastSubmitted: $.model.email.trim() }).emit(Events.WorkAccount()),
  UsedSso: ($) =>
    busy($.props) ? $.model : $.evolve({ lastSubmitted: $.model.email.trim() }).emit(Events.Sso()),
});

export const blockMagicLinkState = {
  init: definition.init((): BlockMagicLinkModel => ({
    email: '',
    error: null,
    suggestion: null,
    suggestionFor: null,
    copied: 'idle',
    copyGeneration: 0,
    lastSubmitted: '',
  })),
  update: ($: Update, message: typeof Message.Type) => update($, message),
  /** "Copied" goes back a moment later; a newer copy restarts the wait. */
  subscriptions: definition.subscriptions(({ model }) => [
    model.copied !== 'idle' &&
      Subscription.make('block-magic-link-copy-reset', model.copyGeneration, (generation) =>
        Stream.fromEffect(Effect.sleep(COPIED_MS)).pipe(
          Stream.as(Message.CopyReset({ generation })),
        ),
      ),
  ]),
};

/** What `BlockMagicLink(h, options)` hands the component as props. */
export const blockMagicLinkProps = <M>(
  options: BlockMagicLinkOptions<M>,
  defaults: {
    readonly writeText?: BlockMagicLinkOptions<M>['writeText'];
    readonly labels?: Partial<BlockMagicLinkLabels>;
    readonly hasOpenMail?: boolean;
  } = {},
): Props => {
  const writeText = options.writeText ?? defaults.writeText;
  return {
    ...(options.className === undefined ? {} : { className: options.className }),
    ...(options.sentTo === undefined ? {} : { sentTo: options.sentTo }),
    subject: options.subject ?? '',
    termsHref: options.legal?.termsHref ?? '',
    privacyHref: options.legal?.privacyHref ?? '',
    resendInSeconds: options.resendInSeconds ?? 0,
    error: options.error ?? '',
    notice: options.notice ?? '',
    pending: options.pending ?? '',
    done: options.done === true,
    hasOpenMail: defaults.hasOpenMail ?? options.onOpenMail !== undefined,
    labels: BlockLabels.withLabels(blockMagicLinkLabels, { ...defaults.labels, ...options.labels }),
    ...(writeText === undefined ? {} : { writeText }),
  };
};

/** The options' callbacks, bound to the component's events. */
export const blockMagicLinkEmit = <M>(options: BlockMagicLinkOptions<M>) => ({
  Submit: ({ email }: { readonly email: string }) => options.onSubmit?.(email),
  Resend: ({ email }: { readonly email: string }) => options.onResend?.(email),
  ChangeEmail: () => options.onChangeEmail?.(),
  WorkAccount: () => options.onWorkAccount?.(),
  Sso: () => options.onSso?.(),
  CopySubject: () => options.onCopySubject?.(),
  OpenMail: () => options.onOpenMail?.(),
});

/** The copy button's word, the device check, the active server refusal, and the active step. */
export function magicLinkView(model: BlockMagicLinkModel, props: Props, l: BlockMagicLinkLabels) {
  let copyWord = l.copySubject;
  if (model.copied !== 'idle') {
    copyWord = model.copied === 'copied' ? l.copied : l.copyFailed;
  }
  let serverError = '';
  if (
    props.error !== '' &&
    props.pending === '' &&
    (props.sentTo !== undefined || model.email.trim() === model.lastSubmitted)
  ) {
    serverError = props.error;
  }
  let step = 'ask';
  if (props.done) {
    step = 'done';
  } else if (props.sentTo !== undefined) {
    step = `sent:${props.sentTo}`;
  }
  return { copyWord, error: model.error, serverError, step };
}
