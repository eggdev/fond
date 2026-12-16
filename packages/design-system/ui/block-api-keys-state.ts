import * as BlockApiKeysData from '@repo/design-system/ui/block-api-keys-data';
import { Schema } from 'effect';
import { Component, UiSchema } from 'effect/ui';

export const BlockApiKeysMessage = UiSchema.TaggedEnum({
  OpenedForm: {},
  ClosedForm: {},
  TypedName: { value: Schema.String },
  PickedEnv: { value: Schema.String },
  ToggledScope: { id: Schema.String, on: Schema.Boolean },
  Submitted: {},
  SavedSecret: {},
  ToggledRow: { id: Schema.String },
  AskedRevoke: { id: Schema.String },
  KeptKey: {},
  Revoked: { id: Schema.String },
});

export const blockApiKeysSpec = {
  name: 'DesignSystemBlockApiKeys',
  props: Schema.Struct({ className: Schema.optional(Schema.String) }),
  model: Schema.Struct({
    keys: Schema.Array(BlockApiKeysData.ApiKey),
    creating: Schema.Boolean,
    name: Schema.String,
    env: BlockApiKeysData.KeyEnv,
    scopes: Schema.Array(Schema.String),
    nameError: Schema.Boolean,
    scopeError: Schema.Boolean,
    expanded: Schema.String,
    revoking: Schema.String,
    /** The new key's whole secret, shown once. `null` once saved or before any key is made. */
    secret: Schema.NullOr(Schema.Struct({ name: Schema.String, value: Schema.String })),
    notice: Schema.String,
    nextId: Schema.Number,
  }),
  message: BlockApiKeysMessage,
} as const;

const definition = Component.define(blockApiKeysSpec);
const Message = BlockApiKeysMessage;

const DEFAULT_SCOPES = ['bookings:read'];
const DEFAULT_FORM = {
  creating: false,
  name: '',
  env: 'test' as const,
  scopes: DEFAULT_SCOPES,
  nameError: false,
  scopeError: false,
};

const state = {
  init: definition.init(() => ({
    keys: BlockApiKeysData.INITIAL_KEYS,
    ...DEFAULT_FORM,
    expanded: '',
    revoking: '',
    secret: null,
    notice: '',
    nextId: 5,
  })),
  update: definition.update({
    OpenedForm: ($) =>
      $.model.secret === null ? $.evolve({ creating: true, notice: '' }) : $.model,
    ClosedForm: ($) => $.evolve(DEFAULT_FORM),
    TypedName: ($, { value }) => $.evolve({ name: value, nameError: false }),
    PickedEnv: ($, { value }) =>
      $.evolve({ env: value === 'live' ? ('live' as const) : ('test' as const) }),
    ToggledScope: ($, { id, on }) =>
      $.evolve({
        scopes: on
          ? [...$.model.scopes.filter((s) => s !== id), id]
          : $.model.scopes.filter((s) => s !== id),
        scopeError: false,
      }),
    Submitted: ($) => {
      const m = $.model;
      const nameError = m.name.trim() === '';
      const scopeError = m.scopes.length === 0;
      if (nameError || scopeError) {
        return $.evolve({ nameError, scopeError });
      }
      const token = BlockApiKeysData.sampleToken(m.nextId, 32);
      const key = {
        id: `k${m.nextId}`,
        name: m.name.trim(),
        env: m.env,
        suffix: token.slice(-4),
        scopes: BlockApiKeysData.SCOPES.map((s) => s.id).filter((id) => m.scopes.includes(id)),
        used: null,
        created: BlockApiKeysData.NOW,
        creator: 'Priya Natarajan',
        calls: 0,
      };
      return $.evolve({
        ...DEFAULT_FORM,
        keys: [key, ...m.keys],
        nextId: m.nextId + 1,
        secret: { name: key.name, value: `fh_${m.env}_${token}` },
        notice: `${key.name} created. Copy the secret now.`,
      });
    },
    SavedSecret: ($) =>
      $.evolve({
        secret: null,
        notice: 'Secret hidden. Only the last four characters are kept.',
      }),
    ToggledRow: ($, { id }) =>
      $.evolve({ expanded: $.model.expanded === id ? '' : id, revoking: '' }),
    AskedRevoke: ($, { id }) => $.evolve({ revoking: id }),
    KeptKey: ($) => $.evolve({ revoking: '' }),
    Revoked: ($, { id }) => {
      const key = $.model.keys.find((k) => k.id === id);
      return $.evolve({
        keys: $.model.keys.filter((k) => k.id !== id),
        expanded: '',
        revoking: '',
        notice:
          key === undefined ? '' : `${key.name} revoked. Anything still using it stops working.`,
      });
    },
  }),
};

type Model = typeof blockApiKeysSpec.model.Type;
type Update = Component.Update<
  Model,
  typeof Message.Type,
  never,
  typeof blockApiKeysSpec.props.Type
>;

const blockApiKeysStateRaw = {
  init: state.init,
  update: ($: Update, message: typeof Message.Type) => state.update($, message),
};

/** How a key stands: days since it was used and whether it is a candidate to revoke. */
export function keyView(key: BlockApiKeysData.ApiKey) {
  const idle = key.used === null ? null : BlockApiKeysData.daysSince(key.used);
  return { idle, stale: idle !== null && idle >= BlockApiKeysData.UNUSED_DAYS };
}

type BlockApiKeysStateUpdate = Component.Update<
  typeof blockApiKeysSpec.model.Type,
  typeof blockApiKeysSpec.message.Type,
  never,
  typeof blockApiKeysSpec.props.Type
>;

export const blockApiKeysState = {
  ...blockApiKeysStateRaw,
  update: ($: BlockApiKeysStateUpdate, message: typeof blockApiKeysSpec.message.Type) =>
    blockApiKeysStateRaw.update($, message),
};
