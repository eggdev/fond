import * as BlockIntegrationsData from '@repo/design-system/ui/block-integrations-data';
import type { IntegrationTool } from '@repo/design-system/ui/block-integrations-data';
import { Effect, Schema } from 'effect';
import { Command, Component, UiSchema } from 'effect/ui';

export const IntegrationToolState = Schema.Struct({
  connected: Schema.Boolean,
  pending: Schema.Boolean,
  open: Schema.Boolean,
  setting: Schema.Boolean,
});

export const BlockIntegrationsMessage = UiSchema.TaggedEnum({
  Searched: { value: Schema.String },
  Cleared: {},
  Filtered: { value: Schema.String },
  Connect: { id: Schema.String },
  Connected: { id: Schema.String },
  Configure: { id: Schema.String },
  Switched: { id: Schema.String, on: Schema.Boolean },
  Disconnect: { id: Schema.String },
});

export const blockIntegrationsSpec = {
  name: 'DesignSystemBlockIntegrations',
  props: Schema.Struct({ className: Schema.optional(Schema.String) }),
  model: Schema.Struct({
    query: Schema.String,
    filter: Schema.String,
    state: Schema.Record(Schema.String, IntegrationToolState),
    notice: Schema.String,
  }),
  message: BlockIntegrationsMessage,
} as const;

const definition = Component.define(blockIntegrationsSpec);
const Message = BlockIntegrationsMessage;

export type BlockIntegrationsModel = (typeof blockIntegrationsSpec.model)['Type'];

const ConnectTool = Command.make('IntegrationsConnect', { args: { id: Schema.String } }, ({ id }) =>
  Effect.sleep(900).pipe(Effect.as(Message.Connected({ id }))),
);

const initialState: globalThis.Record<string, typeof IntegrationToolState.Type> =
  Object.fromEntries(
    BlockIntegrationsData.INTEGRATION_TOOLS.map((t) => [
      t.id,
      {
        connected: t.id === 'tidewell' || t.id === 'chirrup',
        pending: false,
        open: false,
        setting: true,
      },
    ]),
  );

const state = {
  init: definition.init(() => ({
    query: '',
    filter: 'all',
    state: initialState,
    notice: '',
  })),
  update: definition.update({
    Searched: ($, { value }) => $.evolve({ query: value }),
    Cleared: ($) => $.evolve({ query: '' }),
    Filtered: ($, { value }) => $.evolve({ filter: value }),
    Connect: ($, { id }) => {
      const s = $.model.state[id];
      if (s === undefined || s.connected || s.pending) {
        return $.model;
      }
      return $.evolve({
        state: { ...$.model.state, [id]: { ...s, pending: true } },
      }).run(ConnectTool.make({ id }));
    },
    Connected: ($, { id }) => {
      const s = $.model.state[id];
      const tool = BlockIntegrationsData.INTEGRATION_TOOLS.find((t) => t.id === id);
      if (s === undefined || tool === undefined || !s.pending) {
        return $.model;
      }
      return $.evolve({
        state: { ...$.model.state, [id]: { ...s, pending: false, connected: true } },
        notice: `${tool.name} connected.`,
      });
    },
    Configure: ($, { id }) => {
      const s = $.model.state[id];
      return s === undefined
        ? $.model
        : $.evolve({ state: { ...$.model.state, [id]: { ...s, open: !s.open } } });
    },
    Switched: ($, { id, on }) => {
      const s = $.model.state[id];
      return s === undefined
        ? $.model
        : $.evolve({ state: { ...$.model.state, [id]: { ...s, setting: on } } });
    },
    Disconnect: ($, { id }) => {
      const s = $.model.state[id];
      const tool = BlockIntegrationsData.INTEGRATION_TOOLS.find((t) => t.id === id);
      if (s === undefined || tool === undefined) {
        return $.model;
      }
      return $.evolve({
        state: { ...$.model.state, [id]: { ...s, connected: false, open: false } },
        notice: `${tool.name} disconnected.`,
      });
    },
  }),
};

type Update = Component.Update<
  BlockIntegrationsModel,
  typeof Message.Type,
  never,
  typeof blockIntegrationsSpec.props.Type
>;

const blockIntegrationsStateRaw = {
  init: state.init,
  update: ($: Update, message: typeof Message.Type) => state.update($, message),
};

export function blockIntegrationsView(model: BlockIntegrationsModel) {
  const q = model.query.trim().toLowerCase();
  const isConnected = (t: IntegrationTool) => model.state[t.id]?.connected === true;
  const searched = BlockIntegrationsData.INTEGRATION_TOOLS.filter(
    (t) => q === '' || `${t.name} ${t.category} ${t.note}`.toLowerCase().includes(q),
  );
  const counts: ReadonlyArray<readonly [string, string, number]> = [
    ['all', 'All', searched.length],
    ['connected', 'Connected', searched.filter(isConnected).length],
    ...BlockIntegrationsData.INTEGRATION_CATEGORIES.map(
      (c) => [c, c, searched.filter((t) => t.category === c).length] as const,
    ),
  ];
  const shown = searched.filter((t) => {
    if (model.filter === 'all') {
      return true;
    }
    if (model.filter === 'connected') {
      return isConnected(t);
    }
    return t.category === model.filter;
  });

  return { q, searched, counts, shown };
}

type BlockIntegrationsStateUpdate = Component.Update<
  typeof blockIntegrationsSpec.model.Type,
  typeof blockIntegrationsSpec.message.Type,
  never,
  typeof blockIntegrationsSpec.props.Type
>;

export const blockIntegrationsState = {
  ...blockIntegrationsStateRaw,
  update: ($: BlockIntegrationsStateUpdate, message: typeof blockIntegrationsSpec.message.Type) =>
    blockIntegrationsStateRaw.update($, message),
};
