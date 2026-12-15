import * as BlockWebhooksData from '@repo/design-system/ui/block-webhooks-data';
import { Effect, Schema } from 'effect';
import { Command, Component, UiSchema } from 'effect/ui';

export const BlockWebhooksMessage = UiSchema.TaggedEnum({
  SelectedEndpoint: { id: Schema.String },
  SelectedDelivery: { id: Schema.String },
  SelectedTab: { value: Schema.String },
  Retried: { id: Schema.String },
  RetryDone: { id: Schema.String, ms: Schema.Number },
  Signed: { id: Schema.String, v1: Schema.String },
  OpenedAdd: {},
  ClosedAdd: {},
  TypedName: { value: Schema.String },
  TypedUrl: { value: Schema.String },
  SubmittedAdd: {},
});

const Message = BlockWebhooksMessage;

/** The endpoint answers after a moment: a 200 in a time that depends on the delivery. */
const RetryDelivery = Command.make('WebhooksRetry', { args: { id: Schema.String } }, ({ id }) => {
  const ms = 110 + (([...id].reduce((a, c) => a + (c.codePointAt(0) ?? 0), 0) * 37) % 90);
  return Effect.sleep(`${BlockWebhooksData.RETRY_MS} millis`).pipe(
    Effect.as(Message.RetryDone({ id, ms })),
  );
});

/** Signs `timestamp.payload` with the endpoint's secret: the `v1` of the signature header. */
const SignDelivery = Command.make(
  'WebhooksSign',
  { args: { id: Schema.String, secret: Schema.String, message: Schema.String } },
  ({ id, secret, message }) =>
    BlockWebhooksData.hmacSha256Hex(secret, message).pipe(
      Effect.match({
        onSuccess: (v1) => Message.Signed({ id, v1 }),
        onFailure: () => Message.Signed({ id, v1: '' }),
      }),
    ),
);

const signing = (
  endpoints: ReadonlyArray<BlockWebhooksData.Endpoint>,
  sigs: Readonly<globalThis.Record<string, string>>,
  id: string,
) => {
  let cmd: ReturnType<typeof SignDelivery.make> | undefined;
  if (id !== '' && sigs[id] === undefined) {
    for (const e of endpoints) {
      const d = e.deliveries.find((x) => x.id === id);
      if (d !== undefined) {
        cmd = SignDelivery.make({
          id,
          secret: e.secret,
          message: `${BlockWebhooksData.stamp(d)}.${BlockWebhooksData.payloadText(e, d)}`,
        });
        break;
      }
    }
  }
  return cmd;
};

export const blockWebhooksSpec = {
  name: 'DesignSystemBlockWebhooks',
  props: Schema.Struct({ className: Schema.optional(Schema.String) }),
  model: Schema.Struct({
    endpoints: Schema.Array(BlockWebhooksData.Endpoint),
    selected: Schema.String,
    delivery: Schema.String,
    tab: Schema.String,
    sigs: Schema.Record(Schema.String, Schema.String),
    adding: Schema.Boolean,
    addName: Schema.String,
    addUrl: Schema.String,
    addError: Schema.String,
    notice: Schema.String,
    nextId: Schema.Number,
  }),
  message: BlockWebhooksMessage,
} as const;

const definition = Component.define(blockWebhooksSpec);

const state = {
  init: definition.init(($) => {
    const base = $.set({
      endpoints: [...BlockWebhooksData.INITIAL_ENDPOINTS],
      selected: 'desk',
      delivery: 'd2',
      tab: 'payload',
      sigs: {},
      adding: false,
      addName: '',
      addUrl: 'https://',
      addError: '',
      notice: '',
      nextId: 1,
    });
    const sign = signing(BlockWebhooksData.INITIAL_ENDPOINTS, {}, 'd2');
    return sign === undefined ? base : base.run(sign);
  }),
  update: definition.update({
    SelectedEndpoint: ($, { id }) => {
      const ep = $.model.endpoints.find((e) => e.id === id);
      if (ep === undefined) {
        return $.model;
      }
      const delivery =
        ep.deliveries.find((d) => d.state === 'failed')?.id ?? ep.deliveries[0]?.id ?? '';
      const next = $.evolve({ selected: id, delivery });
      const sign = signing($.model.endpoints, $.model.sigs, delivery);
      return sign === undefined ? next : next.run(sign);
    },
    SelectedDelivery: ($, { id }) => {
      const next = $.evolve({ delivery: id });
      const sign = signing($.model.endpoints, $.model.sigs, id);
      return sign === undefined ? next : next.run(sign);
    },
    SelectedTab: ($, { value }) => $.evolve({ tab: value }),
    Retried: ($, { id }) =>
      $.evolve({
        endpoints: $.model.endpoints.map((e) => ({
          ...e,
          deliveries: e.deliveries.map((d) =>
            d.id === id && d.state === 'failed' ? { ...d, state: 'retrying' as const } : d,
          ),
        })),
        delivery: id,
      }).run(RetryDelivery.make({ id })),
    RetryDone: ($, { id, ms }) => {
      let said = '';
      const endpoints = $.model.endpoints.map((e) => {
        const d = e.deliveries.find((x) => x.id === id);
        if (d === undefined || d.state !== 'retrying') {
          return e;
        }
        said = `${d.event} delivered after a retry.`;
        const hour = new Date(d.at).getUTCHours();
        const failed = e.failed.map((n, i) => (i === hour ? Math.max(0, n - 1) : n));
        const delivered = e.delivered.map((n, i) => (i === hour ? n + 1 : n));
        return {
          ...e,
          failed,
          delivered,
          deliveries: e.deliveries.map((x) =>
            x.id === id
              ? {
                  ...x,
                  status: 200,
                  ms,
                  attempt: x.attempt + 1,
                  state: 'ok' as const,
                  retriedAt: BlockWebhooksData.RETRY_AT,
                }
              : x,
          ),
        };
      });
      return $.evolve({ endpoints, notice: said });
    },
    Signed: ($, { id, v1 }) => $.evolve({ sigs: { ...$.model.sigs, [id]: v1 } }),
    OpenedAdd: ($) => $.evolve({ adding: true, addError: '' }),
    ClosedAdd: ($) => $.evolve({ adding: false, addName: '', addUrl: 'https://', addError: '' }),
    TypedName: ($, { value }) => $.evolve({ addName: value, addError: '' }),
    TypedUrl: ($, { value }) => $.evolve({ addUrl: value, addError: '' }),
    SubmittedAdd: ($) => {
      const name = $.model.addName.trim();
      const url = $.model.addUrl.trim();
      if (name === '') {
        return $.evolve({ addError: 'Enter a name so you can find the endpoint in the list.' });
      }
      if (!BlockWebhooksData.URL_OK.test(url)) {
        return $.evolve({
          addError: 'Use an https:// address, such as https://hooks.example.com/fernhill.',
        });
      }
      const id = `new-${$.model.nextId}`;
      const endpoint: BlockWebhooksData.Endpoint = {
        id,
        name,
        url: url.replace(/^https:\/\//u, ''),
        added: '11 November 2026',
        addedBy: 'Priya Nair',
        secret: BlockWebhooksData.newEndpointSecret(id),
        apiVersion: '2026-09-01',
        delivered: BlockWebhooksData.none(24),
        failed: BlockWebhooksData.none(24),
        deliveries: [],
      };
      return $.evolve({
        endpoints: [...$.model.endpoints, endpoint],
        selected: id,
        delivery: '',
        adding: false,
        addName: '',
        addUrl: 'https://',
        addError: '',
        nextId: $.model.nextId + 1,
        notice: `${name} added. Fernhill signs every post with its secret.`,
      });
    },
  }),
};

export type BlockWebhooksModel = typeof blockWebhooksSpec.model.Type;
type Update = Component.Update<
  BlockWebhooksModel,
  typeof Message.Type,
  never,
  typeof blockWebhooksSpec.props.Type
>;

const blockWebhooksStateRaw = {
  init: state.init,
  update: ($: Update, message: typeof Message.Type) => state.update($, message),
};

export function blockWebhooksView(model: BlockWebhooksModel) {
  const endpoint = model.endpoints.find((e) => e.id === model.selected) ?? model.endpoints[0];
  const failingCount = model.endpoints.filter((e) => BlockWebhooksData.failing(e) > 0).length;
  const countLabel = model.endpoints.length === 1 ? 'endpoint' : 'endpoints';
  const failLabel =
    failingCount === 0 ? 'none with failed deliveries' : `${failingCount} with failed deliveries`;
  const summary = `${model.endpoints.length} ${countLabel}, ${failLabel}`;
  const delivery = endpoint
    ? (endpoint.deliveries.find((x) => x.id === model.delivery) ?? endpoint.deliveries[0])
    : undefined;
  return { endpoint, summary, delivery };
}

type BlockWebhooksStateUpdate = Component.Update<
  typeof blockWebhooksSpec.model.Type,
  typeof blockWebhooksSpec.message.Type,
  never,
  typeof blockWebhooksSpec.props.Type
>;

export const blockWebhooksState = {
  ...blockWebhooksStateRaw,
  update: ($: BlockWebhooksStateUpdate, message: typeof blockWebhooksSpec.message.Type) =>
    blockWebhooksStateRaw.update($, message),
};
