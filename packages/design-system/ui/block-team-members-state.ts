import * as BlockTeamMembersData from '@repo/design-system/ui/block-team-members-data';
import { Effect, Schema, Stream } from 'effect';
import { Component, Subscription, UiSchema } from 'effect/ui';

const PersonSchema = Schema.Struct({ id: Schema.String, role: Schema.String });
const InviteSchema = Schema.Struct({
  id: Schema.String,
  email: Schema.String,
  role: Schema.String,
  when: Schema.String,
});

export const BlockTeamMembersMessage = UiSchema.TaggedEnum({
  TypedInvite: { value: Schema.String },
  InviteKey: { key: Schema.String },
  BlurredInvite: {},
  RemovedChip: { index: Schema.Number },
  SetInviteRole: { role: Schema.String },
  SentInvites: {},
  SetRole: { id: Schema.String, role: Schema.String },
  Searched: { value: Schema.String },
  Removed: { id: Schema.String },
  UndoRemove: {},
  Committed: { id: Schema.String },
  Resent: { id: Schema.String },
  Revoked: { id: Schema.String },
});

export const blockTeamMembersSpec = {
  name: 'DesignSystemBlockTeamMembers',
  props: Schema.Struct({ className: Schema.optional(Schema.String) }),
  model: Schema.Struct({
    members: Schema.Array(PersonSchema),
    invites: Schema.Array(InviteSchema),
    chips: Schema.Array(Schema.String),
    text: Schema.String,
    inviteRole: Schema.String,
    search: Schema.String,
    removing: Schema.String,
    notice: Schema.NullOr(Schema.String),
    nextId: Schema.Number,
  }),
  message: BlockTeamMembersMessage,
} as const;

const definition = Component.define(blockTeamMembersSpec);
const Message = BlockTeamMembersMessage;

const state = {
  init: definition.init(() => ({
    members: BlockTeamMembersData.TEAM.map((m) => ({ id: m.id, role: m.role })),
    invites: [
      {
        id: 'kwame',
        email: 'kwame.asante@harbourstreet.clinic',
        role: 'Practitioner',
        when: '2 days ago',
      },
    ],
    chips: [],
    text: '',
    inviteRole: 'Practitioner',
    search: '',
    removing: '',
    notice: null,
    nextId: 1,
  })),
  update: definition.update({
    TypedInvite: ($, { value }) => {
      if (!/[,;\s]/u.test(value)) {
        return $.evolve({ text: value, notice: null });
      }
      const parts = BlockTeamMembersData.splitEmails(value);
      const endsOpen = !/[,;\s]$/u.test(value);
      const rest = endsOpen ? (parts.at(-1) ?? '') : '';
      const done = endsOpen ? parts.slice(0, -1) : parts;
      return $.evolve({ chips: [...$.model.chips, ...done], text: rest, notice: null });
    },
    InviteKey: ($, { key }) => {
      if (key === 'Enter' && $.model.text.trim() !== '') {
        return $.evolve({ chips: [...$.model.chips, $.model.text.trim()], text: '' });
      }
      if (key === 'Backspace' && $.model.text === '' && $.model.chips.length > 0) {
        return $.evolve({ chips: $.model.chips.slice(0, -1) });
      }
      return $.model;
    },
    BlurredInvite: ($) =>
      $.model.text.trim() === ''
        ? $.model
        : $.evolve({ chips: [...$.model.chips, $.model.text.trim()], text: '' }),
    RemovedChip: ($, { index }) => $.evolve({ chips: $.model.chips.filter((_, i) => i !== index) }),
    SetInviteRole: ($, { role }) => $.evolve({ inviteRole: role }),
    SentInvites: ($) => {
      const taken = new Set([
        ...$.model.members.map((m) =>
          BlockTeamMembersData.emailFor(
            BlockTeamMembersData.TEAM.find((t) => t.id === m.id)?.name ?? '',
          ),
        ),
        ...$.model.invites.map((i) => i.email.toLowerCase()),
      ]);
      const seen = new Set<string>();
      const good: string[] = [];
      for (const chip of $.model.chips) {
        const email = chip.toLowerCase();
        if (!BlockTeamMembersData.emailOk(chip) || taken.has(email) || seen.has(email)) {
          return $.model;
        }
        seen.add(email);
        good.push(chip);
      }
      const free = BlockTeamMembersData.SEATS - $.model.members.length - $.model.invites.length;
      if (good.length === 0 || good.length > free) {
        return $.model;
      }
      const added = good.map((email, i) => ({
        id: `new-${$.model.nextId + i}`,
        email,
        role: $.model.inviteRole,
        when: 'just now',
      }));
      return $.evolve({
        invites: [...added, ...$.model.invites],
        chips: [],
        text: '',
        nextId: $.model.nextId + good.length,
        notice: `${good.length} ${good.length === 1 ? 'invite' : 'invites'} sent as ${$.model.inviteRole}.`,
      });
    },
    SetRole: ($, { id, role }) => {
      const who = BlockTeamMembersData.TEAM.find((t) => t.id === id)?.name ?? 'Member';
      return $.evolve({
        members: $.model.members.map((m) => (m.id === id ? { ...m, role } : m)),
        notice: `${who} is now ${role}.`,
      });
    },
    Searched: ($, { value }) => $.evolve({ search: value }),
    Removed: ($, { id }) => {
      const prior = $.model.removing;
      const members =
        prior === '' ? $.model.members : $.model.members.filter((m) => m.id !== prior);
      return $.evolve({ members, removing: id, notice: null });
    },
    UndoRemove: ($) => $.evolve({ removing: '' }),
    Committed: ($, { id }) =>
      $.model.removing === id
        ? $.evolve({ members: $.model.members.filter((m) => m.id !== id), removing: '' })
        : $.model,
    Resent: ($, { id }) =>
      $.evolve({
        invites: $.model.invites.map((i) => (i.id === id ? { ...i, when: 'just now' } : i)),
        notice: 'Invite sent again.',
      }),
    Revoked: ($, { id }) =>
      $.evolve({
        invites: $.model.invites.filter((i) => i.id !== id),
        notice: 'Invite revoked.',
      }),
  }),
  subscriptions: definition.subscriptions(({ model }) => [
    model.removing !== '' &&
      Subscription.make('block-team-members-remove', model.removing, (id) =>
        Stream.fromEffect(Effect.sleep(`${BlockTeamMembersData.REMOVE_DELAY_MS} millis`)).pipe(
          Stream.as(Message.Committed({ id })),
        ),
      ),
  ]),
};

type Model = typeof blockTeamMembersSpec.model.Type;
type Update = Component.Update<
  Model,
  typeof Message.Type,
  never,
  typeof blockTeamMembersSpec.props.Type
>;

const blockTeamMembersStateRaw = {
  init: state.init,
  subscriptions: state.subscriptions,
  update: ($: Update, message: typeof Message.Type) => state.update($, message),
};

export type ChipValidation = {
  readonly text: string;
  readonly reason: string | null;
};

/** Computes seat counts, chip validation, and send readiness for the view. */
export function blockTeamMembersView(model: Model) {
  const memberCount = model.members.length;
  const used = memberCount + model.invites.length;
  const free = BlockTeamMembersData.SEATS - used;

  const taken = new Set([
    ...model.members.map((m) =>
      BlockTeamMembersData.emailFor(
        BlockTeamMembersData.TEAM.find((t) => t.id === m.id)?.name ?? '',
      ),
    ),
    ...model.invites.map((i) => i.email.toLowerCase()),
  ]);
  const seen = new Set<string>();
  const chipInfo: ReadonlyArray<ChipValidation> = model.chips.map((text) => {
    const email = text.toLowerCase();
    let reason: string | null = null;
    if (!BlockTeamMembersData.emailOk(text)) {
      reason = 'not a valid address';
    } else if (taken.has(email)) {
      reason = 'already on the team';
    } else if (seen.has(email)) {
      reason = 'added twice';
    }
    if (reason === null) {
      seen.add(email);
    }
    return { text, reason };
  });
  const validCount = chipInfo.filter((c) => c.reason === null).length;
  const hasBad = chipInfo.some((c) => c.reason !== null);
  const over = validCount > free;
  const canSend = chipInfo.length > 0 && !hasBad && !over;
  const query = model.search.trim().toLowerCase();
  const shown = model.members.filter((m) => {
    const t = BlockTeamMembersData.TEAM.find((x) => x.id === m.id);
    if (!t) {
      return false;
    }
    return (
      query === '' ||
      t.name.toLowerCase().includes(query) ||
      BlockTeamMembersData.emailFor(t.name).includes(query)
    );
  });

  return { memberCount, used, free, chipInfo, validCount, hasBad, over, canSend, shown };
}

type BlockTeamMembersStateUpdate = Component.Update<
  typeof blockTeamMembersSpec.model.Type,
  typeof blockTeamMembersSpec.message.Type,
  never,
  typeof blockTeamMembersSpec.props.Type
>;

export const blockTeamMembersState = {
  ...blockTeamMembersStateRaw,
  update: ($: BlockTeamMembersStateUpdate, message: typeof blockTeamMembersSpec.message.Type) =>
    blockTeamMembersStateRaw.update($, message),
};
