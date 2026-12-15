import { Schema } from 'effect';
import { Component, UiSchema } from 'effect/ui';

export type PermissionGroup = {
  readonly id: string;
  readonly name: string;
  readonly perms: ReadonlyArray<{ readonly id: string; readonly label: string }>;
};

export const PERMISSION_GROUPS: ReadonlyArray<PermissionGroup> = [
  {
    id: 'bookings',
    name: 'Bookings',
    perms: [
      { id: 'view-schedule', label: 'View the schedule' },
      { id: 'create-bookings', label: 'Create bookings' },
      { id: 'move-bookings', label: 'Move or cancel bookings' },
      { id: 'edit-hours', label: 'Edit opening hours' },
    ],
  },
  {
    id: 'patients',
    name: 'Patients',
    perms: [
      { id: 'view-records', label: 'View patient records' },
      { id: 'write-notes', label: 'Write treatment notes' },
      { id: 'export-records', label: 'Export records' },
    ],
  },
  {
    id: 'team',
    name: 'Team',
    perms: [
      { id: 'invite', label: 'Invite people' },
      { id: 'change-roles', label: 'Change roles' },
      { id: 'remove', label: 'Remove people' },
    ],
  },
  {
    id: 'billing',
    name: 'Billing',
    perms: [
      { id: 'view-invoices', label: 'View invoices' },
      { id: 'refunds', label: 'Issue refunds' },
      { id: 'manage-plan', label: 'Manage the plan' },
    ],
  },
];

export const ALL_PERMISSIONS = PERMISSION_GROUPS.flatMap((g) => g.perms.map((p) => p.id));
export const OWNER_ROLE_ID = 'owner';

export type PermissionRole = {
  readonly id: string;
  readonly name: string;
  readonly people: number;
};

const RoleSchema = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  people: Schema.Number,
});

export const INITIAL_ROLES: ReadonlyArray<PermissionRole> = [
  { id: OWNER_ROLE_ID, name: 'Owner', people: 1 },
  { id: 'admin', name: 'Admin', people: 2 },
  { id: 'practitioner', name: 'Practitioner', people: 6 },
  { id: 'front-desk', name: 'Front desk', people: 3 },
  { id: 'billing', name: 'Billing', people: 1 },
];

export const INITIAL_GRANTS: globalThis.Record<string, ReadonlyArray<string>> = {
  [OWNER_ROLE_ID]: ALL_PERMISSIONS,
  admin: [
    'view-schedule',
    'create-bookings',
    'move-bookings',
    'edit-hours',
    'view-records',
    'write-notes',
    'export-records',
    'invite',
    'change-roles',
    'remove',
    'view-invoices',
  ],
  practitioner: [
    'view-schedule',
    'create-bookings',
    'move-bookings',
    'view-records',
    'write-notes',
  ],
  'front-desk': ['view-schedule', 'create-bookings', 'move-bookings', 'view-records', 'invite'],
  billing: ['view-schedule', 'view-invoices', 'refunds', 'manage-plan'],
};

export const ROLE_AVATARS = [
  { id: 'a1', initials: 'AO', color: '#38bdf8' },
  { id: 'a2', initials: 'TL', color: '#34d399' },
  { id: 'a3', initials: 'IM', color: '#fb923c' },
  { id: 'a4', initials: 'ON', color: '#a78bfa' },
  { id: 'a5', initials: 'MR', color: '#f472b6' },
] as const;

export const peopleLabel = (n: number) => {
  if (n === 0) {
    return 'Nobody yet';
  }
  if (n === 1) {
    return '1 person';
  }
  return `${n} people`;
};

export const BlockRolesPermissionsMessage = UiSchema.TaggedEnum({
  Toggled: { role: Schema.String, perm: Schema.String },
  ToggledGroup: { role: Schema.String, group: Schema.String },
  Folded: { group: Schema.String },
  Cleared: { role: Schema.String },
  Duplicated: { role: Schema.String },
  Discarded: {},
  Saved: {},
});

export const blockRolesPermissionsSpec = {
  name: 'DesignSystemBlockRolesPermissions',
  props: Schema.Struct({ className: Schema.optional(Schema.String) }),
  model: Schema.Struct({
    roles: Schema.Array(RoleSchema),
    grants: Schema.Record(Schema.String, Schema.Array(Schema.String)),
    saved: Schema.Record(Schema.String, Schema.Array(Schema.String)),
    folded: Schema.Array(Schema.String),
    notice: Schema.String,
    nextId: Schema.Number,
  }),
  message: BlockRolesPermissionsMessage,
} as const;

const definition = Component.define(blockRolesPermissionsSpec);
const Message = BlockRolesPermissionsMessage;

const state = {
  init: definition.init(() => ({
    roles: INITIAL_ROLES,
    grants: INITIAL_GRANTS,
    saved: INITIAL_GRANTS,
    folded: [],
    notice: '',
    nextId: 1,
  })),
  update: definition.update({
    Toggled: ($, { role, perm }) => {
      if (role === OWNER_ROLE_ID) {
        return $.model;
      }
      const has = ($.model.grants[role] ?? []).includes(perm);
      const next = has
        ? ($.model.grants[role] ?? []).filter((p) => p !== perm)
        : [...($.model.grants[role] ?? []), perm];
      return $.evolve({ grants: { ...$.model.grants, [role]: next }, notice: '' });
    },
    ToggledGroup: ($, { role, group }) => {
      if (role === OWNER_ROLE_ID) {
        return $.model;
      }
      const ids = PERMISSION_GROUPS.find((g) => g.id === group)?.perms.map((p) => p.id) ?? [];
      const current = $.model.grants[role] ?? [];
      const all = ids.every((id) => current.includes(id));
      const next = all
        ? current.filter((p) => !ids.includes(p))
        : [...current, ...ids.filter((id) => !current.includes(id))];
      return $.evolve({ grants: { ...$.model.grants, [role]: next }, notice: '' });
    },
    Folded: ($, { group }) =>
      $.evolve({
        folded: $.model.folded.includes(group)
          ? $.model.folded.filter((g) => g !== group)
          : [...$.model.folded, group],
      }),
    Cleared: ($, { role }) => {
      const name = $.model.roles.find((r) => r.id === role)?.name ?? 'role';
      return $.evolve({
        grants: { ...$.model.grants, [role]: [] },
        notice: `All permissions cleared for ${name}.`,
      });
    },
    Duplicated: ($, { role }) => {
      const index = $.model.roles.findIndex((r) => r.id === role);
      const source = $.model.roles[index];
      if (source === undefined) {
        return $.model;
      }
      const copy = { id: `copy-${$.model.nextId}`, name: `${source.name} copy`, people: 0 };
      const roles = [...$.model.roles.slice(0, index + 1), copy, ...$.model.roles.slice(index + 1)];
      return $.evolve({
        roles,
        grants: { ...$.model.grants, [copy.id]: [...($.model.grants[role] ?? [])] },
        nextId: $.model.nextId + 1,
        notice: `${copy.name} added. It is not saved yet.`,
      });
    },
    Discarded: ($) =>
      $.evolve({
        roles: $.model.roles.filter((r) => r.id in $.model.saved),
        grants: $.model.saved,
        notice: 'Changes discarded.',
      }),
    Saved: ($) => $.evolve({ saved: $.model.grants, notice: 'Permissions saved.' }),
  }),
};

type Model = typeof blockRolesPermissionsSpec.model.Type;
type Update = Component.Update<
  Model,
  typeof Message.Type,
  never,
  typeof blockRolesPermissionsSpec.props.Type
>;

const blockRolesPermissionsStateRaw = {
  init: state.init,
  update: ($: Update, message: typeof Message.Type) => state.update($, message),
};

type BlockRolesPermissionsStateUpdate = Component.Update<
  typeof blockRolesPermissionsSpec.model.Type,
  typeof blockRolesPermissionsSpec.message.Type,
  never,
  typeof blockRolesPermissionsSpec.props.Type
>;

export const blockRolesPermissionsState = {
  ...blockRolesPermissionsStateRaw,
  update: (
    $: BlockRolesPermissionsStateUpdate,
    message: typeof blockRolesPermissionsSpec.message.Type,
  ) => blockRolesPermissionsStateRaw.update($, message),
};
