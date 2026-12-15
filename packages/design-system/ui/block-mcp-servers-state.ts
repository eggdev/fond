import * as BlockMcpServersData from '@repo/design-system/ui/block-mcp-servers-data';
import type { McpServer } from '@repo/design-system/ui/block-mcp-servers-data';
import { Schema, Stream } from 'effect';
import { Component, Subscription, UiSchema } from 'effect/ui';

export const BlockMcpServersMessage = UiSchema.TaggedEnum({
  Beat: {},
  Act: { id: Schema.Number },
  Cancel: { id: Schema.Number },
  CancelAll: {},
  Disconnect: { id: Schema.Number },
  Toggle: { id: Schema.Number, index: Schema.Number, on: Schema.Boolean },
  Open: { id: Schema.Number },
  AddOpen: {},
  AddClose: {},
  Draft: { value: Schema.String },
  DraftHost: { value: Schema.String },
  AddSubmit: {},
});

const Message = BlockMcpServersMessage;

export const blockMcpServersSpec = {
  name: 'BlockMcpServers',
  props: Schema.Struct({ className: Schema.optional(Schema.String) }),
  model: Schema.Struct({
    servers: Schema.Array(BlockMcpServersData.McpServerSchema),
    open: Schema.Array(Schema.Number),
    run: Schema.Number,
    adding: Schema.Boolean,
    draft: Schema.String,
    draftHost: Schema.String,
    nextId: Schema.Number,
    note: Schema.String,
  }),
  message: Message,
} as const;

const definition = Component.define(blockMcpServersSpec);

const isConnecting = (servers: ReadonlyArray<McpServer>) =>
  servers.some((s) => s.status === 'connecting');

const blockMcpServersStateRaw = {
  init: () => ({
    servers: BlockMcpServersData.INITIAL_MCP_SERVERS,
    open: [1],
    run: 0,
    adding: false,
    draft: '',
    draftHost: 'Hosted',
    nextId: 6,
    note: '',
  }),
  update: definition.update({
    Beat: ($) => {
      const notes: string[] = [];
      let { servers } = $.model;
      servers = servers.map((s) => {
        if (s.status !== 'connecting') {
          return s;
        }
        const beats = s.beats + 1;
        if (beats < BlockMcpServersData.MCP_CONNECT_BEATS) {
          return { ...s, beats };
        }
        const done = BlockMcpServersData.mcpFitServer(
          { ...s, status: 'connected', prev: 'connected', beats: 0 },
          servers.filter((o) => o.id !== s.id),
        );
        notes.push(`${s.name} connected. Its tools now count toward the budget.`);
        return done;
      });
      return $.evolve({
        servers,
        ...(notes.length > 0 ? { note: notes.join(' ') } : {}),
      });
    },
    Act: ($, { id }) => {
      const target = $.model.servers.find((s) => s.id === id);
      if (target === undefined || target.status === 'connecting' || target.status === 'connected') {
        return $.model;
      }
      return $.evolve({
        servers: $.model.servers.map((s) =>
          s.id === id ? { ...s, prev: s.status, status: 'connecting', beats: 0 } : s,
        ),
        run: $.model.run + 1,
        note: `Connecting to ${target.name}.`,
      });
    },
    Cancel: ($, { id }) =>
      $.evolve({
        servers: $.model.servers.map((s) =>
          s.id === id && s.status === 'connecting' ? { ...s, status: s.prev, beats: 0 } : s,
        ),
        note: 'Connection cancelled.',
      }),
    CancelAll: ($) => {
      if (isConnecting($.model.servers)) {
        return $.evolve({
          servers: $.model.servers.map((s) =>
            s.status === 'connecting' ? { ...s, status: s.prev, beats: 0 } : s,
          ),
          adding: false,
          note: 'Connection cancelled.',
        });
      }
      if ($.model.adding) {
        return $.evolve({ adding: false });
      }
      return $.model;
    },
    Disconnect: ($, { id }) => {
      const found = $.model.servers.find((s) => s.id === id);
      return $.evolve({
        servers: $.model.servers.map((s) =>
          s.id === id && s.status === 'connected' ? { ...s, status: 'off', prev: 'off' } : s,
        ),
        note: `${found?.name ?? 'Server'} disconnected. Its tools are out of the budget.`,
      });
    },
    Toggle: ($, { id, index, on }) => {
      const server = $.model.servers.find((s) => s.id === id);
      const tool = server?.tools[index];
      if (server === undefined || tool === undefined) {
        return $.model;
      }
      if (
        on &&
        tool.tokens >
          BlockMcpServersData.MCP_BUDGET - BlockMcpServersData.mcpUsedTokens($.model.servers)
      ) {
        return $.evolve({
          note: `Not enough context left for ${tool.name}. Switch another tool off first.`,
        });
      }
      return $.evolve({
        servers: $.model.servers.map((s) =>
          s.id === id
            ? {
                ...s,
                tools: s.tools.map((t, i) => (i === index ? { ...t, on } : t)),
              }
            : s,
        ),
        note: `${tool.name} is ${on ? 'on' : 'off'}.`,
      });
    },
    Open: ($, { id }) =>
      $.evolve({
        open: $.model.open.includes(id)
          ? $.model.open.filter((i) => i !== id)
          : [...$.model.open, id],
      }),
    AddOpen: ($) => $.evolve({ adding: true, draft: '', draftHost: 'Hosted' }),
    AddClose: ($) => $.evolve({ adding: false }),
    Draft: ($, { value }) => $.evolve({ draft: value }),
    DraftHost: ($, { value }) => $.evolve({ draftHost: value }),
    AddSubmit: ($) => {
      const id = $.model.nextId;
      const name = $.model.draft.trim() === '' ? 'New server' : $.model.draft.trim();
      const tone =
        BlockMcpServersData.NEW_MCP_TONES[(id - 1) % BlockMcpServersData.NEW_MCP_TONES.length] ??
        'blue';
      const created: McpServer = {
        id,
        appId: `custom-${id}`,
        name,
        tone,
        host: $.model.draftHost,
        status: 'connecting',
        prev: 'off',
        beats: 0,
        tools: BlockMcpServersData.NEW_MCP_TOOLS,
      };
      return $.evolve({
        servers: [...$.model.servers, created],
        open: [...$.model.open, id],
        adding: false,
        nextId: id + 1,
        run: $.model.run + 1,
        note: `Connecting to ${name}.`,
      });
    },
  }),
  subscriptions: definition.subscriptions(({ model }) => [
    isConnecting(model.servers) &&
      Subscription.make('block-mcp-servers-clock', model.run, () =>
        Stream.tick(`${BlockMcpServersData.MCP_BEAT_MS} millis`).pipe(Stream.as(Message.Beat())),
      ),
  ]),
};

export type BlockMcpServersModel = typeof blockMcpServersSpec.model.Type;

type BlockMcpServersStateUpdate = Component.Update<
  typeof blockMcpServersSpec.model.Type,
  typeof blockMcpServersSpec.message.Type,
  never,
  typeof blockMcpServersSpec.props.Type
>;

export const blockMcpServersState = {
  ...blockMcpServersStateRaw,
  update: ($: BlockMcpServersStateUpdate, message: typeof blockMcpServersSpec.message.Type) =>
    blockMcpServersStateRaw.update($, message),
};
