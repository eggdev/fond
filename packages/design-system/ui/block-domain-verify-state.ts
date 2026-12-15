import * as BlockDomainVerifyData from '@repo/design-system/ui/block-domain-verify-data';
import { Effect, Queue, Schema, Stream } from 'effect';
import { Component, Mount, UiSchema } from 'effect/ui';

export const BlockDomainVerifyMessage = UiSchema.TaggedEnum({
  CheckStarted: {},
  Probed: {},
  Removed: {},
  TypedDraft: { value: Schema.String },
  SubmittedDraft: {},
});

const Message = BlockDomainVerifyMessage;

export const BlockDomainVerifyModel = Schema.Struct({
  domain: Schema.String,
  token: Schema.String,
  pass: Schema.Number,
  phase: Schema.Literals(['idle', 'checking']),
  tick: Schema.Number,
  from: Schema.Number,
  draft: Schema.String,
  error: Schema.String,
  notice: Schema.String,
});

export type BlockDomainVerifyModel = typeof BlockDomainVerifyModel.Type;

export const blockDomainVerifySpec = {
  name: 'DesignSystemBlockDomainVerify',
  props: Schema.Struct({ className: Schema.optional(Schema.String) }),
  model: BlockDomainVerifyModel,
  message: Message,
} as const;

const definition = Component.define(blockDomainVerifySpec);

export const resolversNow = (model: {
  readonly pass: number;
  readonly phase: string;
  readonly tick: number;
  readonly from: number;
}): number => {
  if (model.phase !== 'checking') {
    return BlockDomainVerifyData.domainPassAt(model.pass).resolvers;
  }
  const to = BlockDomainVerifyData.domainPassAt(model.pass + 1).resolvers;
  return (
    model.from + Math.round(((to - model.from) * model.tick) / BlockDomainVerifyData.DOMAIN_PROBES)
  );
};

const INITIAL_RESOLVERS = BlockDomainVerifyData.domainPassAt(0).resolvers;

const blockDomainVerifyStateRaw = {
  init: definition.init(() => ({
    domain: BlockDomainVerifyData.DEMO_DOMAIN,
    token: BlockDomainVerifyData.DEMO_DOMAIN_TOKEN,
    pass: 0,
    phase: 'idle' as const,
    tick: 0,
    from: INITIAL_RESOLVERS,
    draft: '',
    error: '',
    notice: '',
  })),
  update: definition.update({
    CheckStarted: ($) =>
      $.model.phase === 'checking' || $.model.domain === ''
        ? $.model
        : $.evolve({
            phase: 'checking' as const,
            tick: 0,
            from: resolversNow($.model),
            notice: 'Checking your DNS records.',
          }),
    Probed: ($) => {
      if ($.model.phase !== 'checking') {
        return $.model;
      }
      const tick = $.model.tick + 1;
      if (tick < BlockDomainVerifyData.DOMAIN_PROBES) {
        return $.evolve({ tick });
      }
      const pass = $.model.pass + 1;
      const found = BlockDomainVerifyData.domainPassAt(pass);
      const left = BlockDomainVerifyData.domainNeedFix(found);
      return $.evolve({
        pass,
        phase: 'idle' as const,
        tick: 0,
        notice:
          left === 0
            ? `${$.model.domain} is live. All ${BlockDomainVerifyData.DOMAIN_RESOLVERS} resolvers see the change.`
            : `${left} ${left === 1 ? 'record needs' : 'records need'} a fix. ${found.resolvers} of ${BlockDomainVerifyData.DOMAIN_RESOLVERS} resolvers see the change.`,
      });
    },
    Removed: ($) =>
      $.evolve({
        domain: '',
        token: '',
        pass: 0,
        phase: 'idle' as const,
        tick: 0,
        from: INITIAL_RESOLVERS,
        notice: 'Domain removed.',
      }),
    TypedDraft: ($, { value }) => $.evolve({ draft: value, error: '' }),
    SubmittedDraft: ($) => {
      const domain = BlockDomainVerifyData.normaliseDomain($.model.draft);
      if (!BlockDomainVerifyData.DOMAIN_HOST_RE.test(domain)) {
        return $.evolve({ error: 'Enter a domain such as book.harbourclinic.example.' });
      }
      const token = BlockDomainVerifyData.sha256HexSync(domain).slice(0, 14);
      return $.evolve({
        domain,
        token,
        pass: 0,
        phase: 'idle' as const,
        tick: 0,
        from: INITIAL_RESOLVERS,
        draft: '',
        error: '',
        notice: `${domain} added. Copy its records to your DNS host, then check.`,
      });
    },
  }),
};

/** Ticks `Probed` while a check is running; stops when it is not. */
export const domainVerifyProbeClock = Mount.makeStream(
  'DomainVerifyProbeClock',
  { args: { running: Schema.Boolean } },
  (_node: unknown, first, changes) =>
    Stream.callback<typeof Message.Type>((queue) =>
      Effect.gen(function* () {
        let timer: ReturnType<typeof setInterval> | undefined;
        const apply = (args: { readonly running: boolean }) => {
          if (args.running && timer === undefined) {
            timer = setInterval(
              () => Queue.offerUnsafe(queue, Message.Probed()),
              BlockDomainVerifyData.DOMAIN_PROBE_MS,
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

export const blockDomainVerifyView = (model: BlockDomainVerifyModel) => {
  const checking = model.phase === 'checking';
  const pass = BlockDomainVerifyData.domainPassAt(model.pass);
  const left = BlockDomainVerifyData.domainNeedFix(pass);
  const live = left === 0;
  const resolvers = resolversNow(model);
  const records = BlockDomainVerifyData.domainRecordsFor(
    model.token === '' ? 'generating' : model.token,
  );
  return { checking, pass, left, live, resolvers, records };
};

type BlockDomainVerifyStateUpdate = Component.Update<
  typeof blockDomainVerifySpec.model.Type,
  typeof blockDomainVerifySpec.message.Type,
  never,
  typeof blockDomainVerifySpec.props.Type
>;

export const blockDomainVerifyState = {
  ...blockDomainVerifyStateRaw,
  update: ($: BlockDomainVerifyStateUpdate, message: typeof blockDomainVerifySpec.message.Type) =>
    blockDomainVerifyStateRaw.update($, message),
};
