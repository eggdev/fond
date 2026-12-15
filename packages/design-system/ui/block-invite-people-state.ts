import * as BlockInvitePeopleData from '@repo/design-system/ui/block-invite-people-data';
import { Effect, Schema } from 'effect';
import { Command, Component, UiSchema } from 'effect/ui';

export const ChipSchema = Schema.Struct({ text: Schema.String, cid: Schema.String });

export const InviteSchema = Schema.Struct({
  id: Schema.String,
  email: Schema.String,
  role: Schema.String,
  when: Schema.String,
  cid: Schema.String,
  fresh: Schema.Boolean,
});

export const BlockInvitePeopleMessage = UiSchema.TaggedEnum({
  Typed: { value: Schema.String },
  Key: { key: Schema.String },
  Opened: {},
  Closed: {},
  Hovered: { id: Schema.String },
  Picked: { id: Schema.String },
  RemovedChip: { index: Schema.Number },
  SetRole: { role: Schema.String },
  PastedSample: {},
  Reset: {},
  Sent: {},
  Resent: { id: Schema.String },
  Revoked: { id: Schema.String },
  Joined: { id: Schema.String },
});

export const blockInvitePeopleSpec = {
  name: 'DesignSystemBlockInvitePeople',
  props: Schema.Struct({ className: Schema.optional(Schema.String) }),
  model: Schema.Struct({
    members: Schema.Number,
    joined: Schema.Array(Schema.String),
    invites: Schema.Array(InviteSchema),
    chips: Schema.Array(ChipSchema),
    text: Schema.String,
    open: Schema.Boolean,
    active: Schema.String,
    role: Schema.String,
    notice: Schema.String,
    nextId: Schema.Number,
  }),
  message: BlockInvitePeopleMessage,
} as const;

const definition = Component.define(blockInvitePeopleSpec);
const Message = BlockInvitePeopleMessage;

export type BlockInvitePeopleModel = (typeof blockInvitePeopleSpec.model)['Type'];

const JoinTimer = Command.make('InvitePeopleJoin', { args: { id: Schema.String } }, ({ id }) =>
  Effect.sleep(BlockInvitePeopleData.JOIN_MS).pipe(Effect.as(Message.Joined({ id }))),
);

const state = {
  init: definition.init(() => ({
    members: BlockInvitePeopleData.BASE_MEMBERS,
    joined: [],
    invites: [
      {
        id: 'elif',
        email: 'elif.demir@harbourstreet.clinic',
        role: 'Admin',
        when: '3 days ago',
        cid: '',
        fresh: false,
      },
    ],
    chips: [],
    text: '',
    open: false,
    active: '',
    role: 'Practitioner',
    notice: '',
    nextId: 1,
  })),
  update: definition.update({
    Typed: ($, { value }) => {
      if (
        !/[,;\n]/u.test(value) &&
        !(/\s/u.test(value) && BlockInvitePeopleData.splitAddresses(value).length > 1)
      ) {
        return $.evolve({ text: value, open: true, active: '', notice: '' });
      }
      const endsOpen =
        !/[,;\n]\s*$/u.test(value) &&
        !(/\s$/u.test(value) && BlockInvitePeopleData.splitAddresses(value).length > 1);
      const parts = BlockInvitePeopleData.splitAddresses(value);
      const rest = endsOpen ? (parts.at(-1) ?? '') : '';
      const done = endsOpen ? parts.slice(0, -1) : parts;
      return $.evolve({
        chips: [...$.model.chips, ...done.map((text) => ({ text, cid: '' }))],
        text: rest,
        active: '',
        notice: '',
      });
    },
    Key: ($, { key }) => {
      const m = $.model;
      const rows = BlockInvitePeopleData.suggestionsFor(
        m.text,
        m.chips,
        m.invites,
        m.joined,
      ).filter((r) => r.reason === null);
      const at = rows.findIndex((r) => r.c.id === m.active);
      if (key === 'ArrowDown' || key === 'ArrowUp') {
        let nextIdx = rows.length - 1;
        if (key === 'ArrowDown') {
          nextIdx = (at + 1) % rows.length;
        } else if (at > 0) {
          nextIdx = at - 1;
        }
        const nextRow = rows[nextIdx];
        return nextRow === undefined
          ? $.evolve({ open: true })
          : $.evolve({ open: true, active: nextRow.c.id });
      }
      if (key === 'Escape') {
        return $.evolve({ open: false, active: '' });
      }
      if (key === 'Enter') {
        const row = rows.find((r) => r.c.id === m.active);
        if (m.open && row !== undefined) {
          return $.evolve({
            chips: [...m.chips, { text: row.c.email, cid: row.c.id }],
            text: '',
            active: '',
            notice: '',
          });
        }
        if (m.text.trim() !== '') {
          return $.evolve({
            chips: [...m.chips, { text: m.text.trim(), cid: '' }],
            text: '',
            active: '',
          });
        }
        return m;
      }
      if (key === 'Backspace' && m.text === '' && m.chips.length > 0) {
        return $.evolve({ chips: m.chips.slice(0, -1) });
      }
      return m;
    },
    Opened: ($) => $.evolve({ open: true }),
    Closed: ($) =>
      $.evolve({
        open: false,
        active: '',
        chips:
          $.model.text.trim() === ''
            ? $.model.chips
            : [...$.model.chips, { text: $.model.text.trim(), cid: '' }],
        text: '',
      }),
    Hovered: ($, { id }) => $.evolve({ active: id }),
    Picked: ($, { id }) => {
      const c = BlockInvitePeopleData.COLLEAGUES.find((x) => x.id === id);
      if (c === undefined) {
        return $.model;
      }
      return $.evolve({
        chips: [...$.model.chips, { text: c.email, cid: c.id }],
        text: '',
        active: '',
        notice: '',
      });
    },
    RemovedChip: ($, { index }) =>
      $.evolve({ chips: $.model.chips.filter((_, i) => i !== index), notice: '' }),
    SetRole: ($, { role }) => $.evolve({ role }),
    PastedSample: ($) =>
      $.evolve({
        chips: [
          ...$.model.chips,
          ...BlockInvitePeopleData.SAMPLE_EMAILS.map((text) => ({ text, cid: '' })),
        ],
        text: '',
        notice: '',
      }),
    Reset: ($) => $.evolve({ chips: [], text: '', active: '', notice: '' }),
    Sent: ($) => {
      const m = $.model;
      if (m.chips.length === 0) {
        return m;
      }
      const taken = new Set(m.invites.map((i) => i.email.toLowerCase()));
      const seen = new Set<string>();
      let bad = 0;
      for (const chip of m.chips) {
        const email = chip.text.toLowerCase();
        if (!BlockInvitePeopleData.emailOk(chip.text) || taken.has(email) || seen.has(email)) {
          bad += 1;
        }
        seen.add(email);
      }
      if (bad > 0) {
        return $.evolve({
          notice: `${bad} ${bad === 1 ? 'address is' : 'addresses are'} not valid.`,
        });
      }
      const over = m.members + m.invites.length + m.chips.length - BlockInvitePeopleData.SEATS;
      if (over > 0) {
        return $.evolve({
          notice: `${over} over the plan. Remove ${over === 1 ? 'one person' : `${over} people`} or add seats.`,
        });
      }
      const added = m.chips.map((chip, i) => ({
        id: `new-${m.nextId + i}`,
        email: chip.text,
        role: m.role,
        when: 'just now',
        cid: chip.cid,
        fresh: true,
      }));
      const base = $.evolve({
        invites: [...added, ...m.invites],
        chips: [],
        text: '',
        nextId: m.nextId + added.length,
        notice: `${added.length} ${added.length === 1 ? 'invite' : 'invites'} sent.`,
      });
      const firstAdded = added[0];
      return firstAdded === undefined ? base : base.run(JoinTimer.make({ id: firstAdded.id }));
    },
    Resent: ($, { id }) => {
      const inv = $.model.invites.find((i) => i.id === id);
      if (inv === undefined) {
        return $.model;
      }
      return $.evolve({
        invites: $.model.invites.map((i) => (i.id === id ? { ...i, when: 'just now' } : i)),
        notice: `Invite sent again to ${inv.email}.`,
      });
    },
    Revoked: ($, { id }) => {
      const inv = $.model.invites.find((i) => i.id === id);
      if (inv === undefined) {
        return $.model;
      }
      return $.evolve({
        invites: $.model.invites.filter((i) => i.id !== id),
        notice: `Invite to ${inv.email} removed.`,
      });
    },
    Joined: ($, { id }) => {
      const inv = $.model.invites.find((i) => i.id === id);
      if (inv === undefined) {
        return $.model;
      }
      const who =
        BlockInvitePeopleData.COLLEAGUES.find((c) => c.id === inv.cid)?.name ??
        BlockInvitePeopleData.firstName(inv.email);
      return $.evolve({
        invites: $.model.invites.filter((i) => i.id !== id),
        members: $.model.members + 1,
        joined: inv.cid === '' ? $.model.joined : [...$.model.joined, inv.cid],
        notice: `${who} joined Harbour Street.`,
      });
    },
  }),
};

type Update = Component.Update<
  BlockInvitePeopleModel,
  typeof Message.Type,
  never,
  typeof blockInvitePeopleSpec.props.Type
>;

const blockInvitePeopleStateRaw = {
  init: state.init,
  update: ($: Update, message: typeof Message.Type) => state.update($, message),
};

export function blockInvitePeopleView(model: BlockInvitePeopleModel) {
  const pendingCount = model.invites.length;
  const taken = new Set(model.invites.map((i) => i.email.toLowerCase()));
  const seen = new Set<string>();
  const chipInfo = model.chips.map((chip) => {
    const email = chip.text.toLowerCase();
    let reason: string | null = null;
    if (!BlockInvitePeopleData.emailOk(chip.text)) {
      reason = 'not a valid address';
    } else if (taken.has(email)) {
      reason = 'already invited';
    } else if (seen.has(email)) {
      reason = 'added twice';
    }
    seen.add(email);
    return { ...chip, reason };
  });
  const newCount = model.chips.length;
  const total = model.members + pendingCount + newCount;
  const over = Math.max(0, total - BlockInvitePeopleData.SEATS);
  const bad = chipInfo.filter((c) => c.reason !== null).length;
  const denominator = Math.max(total, BlockInvitePeopleData.SEATS);
  const rows = BlockInvitePeopleData.suggestionsFor(
    model.text,
    model.chips,
    model.invites,
    model.joined,
  );
  const listOpen = model.open && rows.length > 0;

  return {
    pendingCount,
    chipInfo,
    newCount,
    total,
    over,
    bad,
    denominator,
    rows,
    listOpen,
  };
}

type BlockInvitePeopleStateUpdate = Component.Update<
  typeof blockInvitePeopleSpec.model.Type,
  typeof blockInvitePeopleSpec.message.Type,
  never,
  typeof blockInvitePeopleSpec.props.Type
>;

export const blockInvitePeopleState = {
  ...blockInvitePeopleStateRaw,
  update: ($: BlockInvitePeopleStateUpdate, message: typeof blockInvitePeopleSpec.message.Type) =>
    blockInvitePeopleStateRaw.update($, message),
};
