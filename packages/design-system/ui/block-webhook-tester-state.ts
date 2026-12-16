import * as BlockWebhookTesterData from '@repo/design-system/ui/block-webhook-tester-data';
import * as BlockWebhooksData from '@repo/design-system/ui/block-webhooks-data';
import { Effect, Schema } from 'effect';
import { Command, Component, UiSchema } from 'effect/ui';

export const TesterPhase = Schema.Literals(['idle', 'signing', 'sending', 'done']);
export type TesterPhase = typeof TesterPhase.Type;

export const BlockWebhookTesterMessage = UiSchema.TaggedEnum({
  TypedEndpoint: { value: Schema.String },
  PickedEvent: { value: Schema.String },
  TypedPayload: { value: Schema.String },
  Formatted: {},
  ToggledSecret: {},
  SendPressed: {},
  Signed: { run: Schema.Number, signature: Schema.String },
  Answered: { run: Schema.Number, answer: BlockWebhookTesterData.TesterAnswer },
  PickedTab: { value: Schema.String },
  Retried: { id: Schema.String },
  RetryDone: { id: Schema.String },
});

const Message = BlockWebhookTesterMessage;

const Sign = Command.make(
  'WebhookTesterSign',
  { args: { run: Schema.Number, stamp: Schema.Number, body: Schema.String } },
  ({ run, stamp, body }) =>
    BlockWebhooksData.hmacSha256Hex(BlockWebhookTesterData.TESTER_SECRET, `${stamp}.${body}`).pipe(
      Effect.match({
        onSuccess: (hex) => Message.Signed({ run, signature: `t=${stamp},v1=${hex}` }),
        onFailure: () => Message.Signed({ run, signature: '' }),
      }),
    ),
);

const Transmit = Command.make(
  'WebhookTesterTransmit',
  {
    args: { run: Schema.Number, url: Schema.String, body: Schema.String, signature: Schema.String },
  },
  ({ run, url, body, signature }) =>
    Effect.gen(function* () {
      yield* Effect.sleep(`${BlockWebhookTesterData.TRANSMIT_MS} millis`);
      const stamp = /t=(\d+)/u.exec(signature)?.[1] ?? '';
      const expected = yield* BlockWebhooksData.hmacSha256Hex(
        BlockWebhookTesterData.TESTER_SECRET,
        `${stamp}.${body}`,
      );
      const verified = signature.endsWith(`v1=${expected}`);
      const parsed = BlockWebhookTesterData.checkJson(body);
      const decision = BlockWebhookTesterData.decide(
        url,
        parsed.ok ? parsed.value : undefined,
        verified,
      );
      const responseBody = JSON.stringify(decision.body, null, 2);
      const bytes = BlockWebhookTesterData.byteLength(body);
      const ms = 82 + (bytes % 137);
      const headerLines: ReadonlyArray<readonly [string, string]> = [
        ['Host', BlockWebhookTesterData.hostOf(url)],
        ['Content-Type', 'application/json'],
        ['User-Agent', 'Fernhill-Webhooks/1.0'],
        ['Fernhill-Signature', signature],
        ['Content-Length', String(bytes)],
      ];
      const answer: BlockWebhookTesterData.TesterAnswer = {
        status: decision.status,
        statusText: BlockWebhookTesterData.STATUS_TEXT[decision.status] ?? '',
        ms,
        verified,
        body: responseBody,
        headers: [
          { k: 'Content-Type', v: 'application/json' },
          { k: 'Content-Length', v: String(BlockWebhookTesterData.byteLength(responseBody)) },
          { k: 'X-Request-Id', v: `req_${expected.slice(0, 12)}` },
          { k: 'Cache-Control', v: 'no-store' },
        ],
        request: `POST ${BlockWebhookTesterData.pathOf(url)} HTTP/1.1\n${headerLines.map(([k, v]) => `${k}: ${v}`).join('\n')}\n\n${body}`,
        signature,
      };
      return Message.Answered({ run, answer });
    }).pipe(Effect.catchCause(() => Effect.succeed(Message.Signed({ run, signature: '' })))),
);

const Retry = Command.make('WebhookTesterRetry', { args: { id: Schema.String } }, ({ id }) =>
  Effect.sleep(`${BlockWebhookTesterData.RETRY_MS} millis`).pipe(
    Effect.as(Message.RetryDone({ id })),
  ),
);

export const blockWebhookTesterSpec = {
  name: 'DesignSystemBlockWebhookTester',
  props: Schema.Struct({ className: Schema.optional(Schema.String) }),
  model: Schema.Struct({
    endpoint: Schema.String,
    event: Schema.String,
    text: Schema.String,
    secretShown: Schema.Boolean,
    phase: TesterPhase,
    run: Schema.Number,
    sends: Schema.Number,
    signature: Schema.String,
    answer: Schema.NullOr(BlockWebhookTesterData.TesterAnswer),
    tab: Schema.String,
    deliveries: Schema.Array(BlockWebhookTesterData.TesterDelivery),
    notice: Schema.String,
  }),
  message: BlockWebhookTesterMessage,
} as const;

const definition = Component.define(blockWebhookTesterSpec);

const state = {
  init: definition.init(() => ({
    endpoint: BlockWebhookTesterData.DEFAULT_ENDPOINT,
    event: 'booking.created',
    text: BlockWebhookTesterData.TEMPLATES['booking.created'] ?? '',
    secretShown: false,
    phase: 'idle' as const,
    run: 0,
    sends: 0,
    signature: '',
    answer: null,
    tab: 'body',
    deliveries: [...BlockWebhookTesterData.INITIAL_DELIVERIES],
    notice: '',
  })),
  update: definition.update({
    TypedEndpoint: ($, { value }) => $.evolve({ endpoint: value }),
    PickedEvent: ($, { value }) =>
      $.evolve({ event: value, text: BlockWebhookTesterData.TEMPLATES[value] ?? $.model.text }),
    TypedPayload: ($, { value }) => $.evolve({ text: value }),
    Formatted: ($) => {
      const c = BlockWebhookTesterData.checkJson($.model.text);
      return c.ok ? $.evolve({ text: JSON.stringify(c.value, null, 2) }) : $.model;
    },
    ToggledSecret: ($) => $.evolve({ secretShown: !$.model.secretShown }),
    SendPressed: ($) => {
      const busy = $.model.phase === 'signing' || $.model.phase === 'sending';
      if (
        busy ||
        !BlockWebhookTesterData.checkJson($.model.text).ok ||
        !BlockWebhookTesterData.endpointOk($.model.endpoint)
      ) {
        return $.model;
      }
      const run = $.model.run + 1;
      return $.evolve({
        phase: 'signing' as const,
        run,
        signature: '',
        notice: 'Signing the payload.',
      }).run(
        Sign.make({
          run,
          stamp: BlockWebhookTesterData.stampOf($.model.sends),
          body: $.model.text,
        }),
      );
    },
    Signed: ($, { run, signature }) => {
      if (run !== $.model.run || $.model.phase !== 'signing') {
        return $.model;
      }
      if (signature === '') {
        return $.evolve({ phase: 'idle' as const, notice: 'Signing failed in this browser.' });
      }
      return $.evolve({
        phase: 'sending' as const,
        signature,
        notice: 'Signed. Sending to the endpoint.',
      }).run(Transmit.make({ run, url: $.model.endpoint, body: $.model.text, signature }));
    },
    Answered: ($, { run, answer }) => {
      if (run !== $.model.run || $.model.phase !== 'sending') {
        return $.model;
      }
      const sends = $.model.sends + 1;
      const checked = BlockWebhookTesterData.checkJson($.model.text);
      const parsedType = checked.ok
        ? BlockWebhookTesterData.readStringField(checked.value, 'type')
        : undefined;
      const delivery: BlockWebhookTesterData.TesterDelivery = {
        id: `d${run + 3}`,
        status: answer.status,
        event: parsedType ?? $.model.event,
        at: BlockWebhookTesterData.SAMPLE_NOW + 37_000 * sends,
        ms: answer.ms,
        retrying: false,
      };
      return $.evolve({
        phase: 'done' as const,
        sends,
        answer,
        tab: 'body',
        deliveries: [delivery, ...$.model.deliveries].slice(0, 5),
        notice: `The endpoint answered ${answer.status} ${answer.statusText} in ${answer.ms} ms. The signature ${answer.verified ? 'verified' : 'did not verify'}.`,
      });
    },
    PickedTab: ($, { value }) => $.evolve({ tab: value }),
    Retried: ($, { id }) => {
      const d = $.model.deliveries.find((x) => x.id === id);
      if (d === undefined || d.status < 300 || d.retrying) {
        return $.model;
      }
      return $.evolve({
        deliveries: $.model.deliveries.map((x) => (x.id === id ? { ...x, retrying: true } : x)),
        notice: `Retrying ${d.event}.`,
      }).run(Retry.make({ id }));
    },
    RetryDone: ($, { id }) => {
      const sends = $.model.sends + 1;
      const d = $.model.deliveries.find((x) => x.id === id);
      if (d === undefined) {
        return $.model;
      }
      return $.evolve({
        sends,
        deliveries: $.model.deliveries.map((x) =>
          x.id === id
            ? {
                ...x,
                status: 200,
                ms: 120,
                at: BlockWebhookTesterData.SAMPLE_NOW + 37_000 * sends,
                retrying: false,
              }
            : x,
        ),
        notice: `${d.event} was delivered on the retry.`,
      });
    },
  }),
};

export type BlockWebhookTesterModel = typeof blockWebhookTesterSpec.model.Type;
type Update = Component.Update<
  BlockWebhookTesterModel,
  typeof Message.Type,
  never,
  typeof blockWebhookTesterSpec.props.Type
>;

const blockWebhookTesterStateRaw = {
  init: state.init,
  update: ($: Update, message: typeof Message.Type) => state.update($, message),
};

const TAB_COPY_LABEL: Readonly<globalThis.Record<string, string>> = {
  body: 'Copy body',
  headers: 'Copy headers',
  request: 'Copy request',
};

const SEND_LABELS: Readonly<globalThis.Record<TesterPhase, string>> = {
  idle: 'Send test event',
  signing: 'Signing',
  sending: 'Sending',
  done: 'Send test event',
};

const ACTIVE_STEP: Readonly<globalThis.Record<TesterPhase, number>> = {
  idle: -1,
  signing: 0,
  sending: 1,
  done: -1,
};

function copyResultFor(answer: BlockWebhookTesterData.TesterAnswer | null, tab: string): string {
  if (answer === null) {
    return '';
  }
  if (tab === 'headers') {
    return answer.headers.map((x) => `${x.k}: ${x.v}`).join('\n');
  }
  return tab === 'request' ? answer.request : answer.body;
}

function responseSubFor(
  phase: TesterPhase,
  done2: boolean,
  answer: BlockWebhookTesterData.TesterAnswer | null,
): string {
  if (phase === 'sending') {
    return 'Waiting';
  }
  return done2 && answer !== null ? `${answer.status}, ${answer.ms} ms` : 'Not sent';
}

export function blockWebhookTesterView(model: BlockWebhookTesterModel) {
  const checked = BlockWebhookTesterData.checkJson(model.text);
  const endpointValid = BlockWebhookTesterData.endpointOk(model.endpoint);
  const busy = model.phase === 'signing' || model.phase === 'sending';
  const canSend = checked.ok && endpointValid && !busy;
  const failed = BlockWebhookTesterData.failedCount(model.deliveries);
  let statusMessage = `Valid JSON, ${BlockWebhookTesterData.byteLength(model.text)} bytes`;
  if (!checked.ok) {
    statusMessage = `Invalid JSON: ${checked.error}`;
  } else if (!endpointValid) {
    statusMessage = 'The endpoint must be a full URL, such as https://example.com/hooks.';
  }
  const { answer } = model;
  const done1 =
    (model.phase !== 'idle' && model.phase !== 'signing') ||
    (model.phase === 'idle' && answer !== null);
  const done2 = model.phase === 'done' || (model.phase === 'idle' && answer !== null);
  return {
    checked,
    endpointValid,
    busy,
    canSend,
    failed,
    statusMessage,
    copyResultText: copyResultFor(answer, model.tab),
    copyResultLabel: TAB_COPY_LABEL[model.tab] ?? 'Copy body',
    sendLabel: SEND_LABELS[model.phase],
    done1,
    done2,
    activeStep: ACTIVE_STEP[model.phase],
    responseSub: responseSubFor(model.phase, done2, answer),
  };
}

type BlockWebhookTesterStateUpdate = Component.Update<
  typeof blockWebhookTesterSpec.model.Type,
  typeof blockWebhookTesterSpec.message.Type,
  never,
  typeof blockWebhookTesterSpec.props.Type
>;

export const blockWebhookTesterState = {
  ...blockWebhookTesterStateRaw,
  update: ($: BlockWebhookTesterStateUpdate, message: typeof blockWebhookTesterSpec.message.Type) =>
    blockWebhookTesterStateRaw.update($, message),
};
