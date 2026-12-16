import { Schema } from 'effect';

/** Raw SQLite row shape for `spaces`. */
export const SpaceDbRow = Schema.Struct({
  id: Schema.String,
  organization_id: Schema.String,
  name: Schema.String,
  created_at: Schema.Number,
  updated_at: Schema.Number,
});

export type SpaceDbRow = typeof SpaceDbRow.Type;

/** The owner record of a space. Each space belongs to one organization. */
export type SpaceRow = {
  readonly id: string;
  readonly organizationId: string;
  readonly name: string;
  readonly createdAt: Date;
  readonly updatedAt: Date;
};

/** Raw SQLite row shape for `space_memberships`. */
export const MembershipDbRow = Schema.Struct({
  organization_id: Schema.String,
  space_id: Schema.String,
  user_id: Schema.String,
  joined_at: Schema.Number,
});

export type MembershipDbRow = typeof MembershipDbRow.Type;

/** Who is in which space. The general space has no rows: every actor is in it. */
export type MembershipRow = {
  readonly organizationId: string;
  readonly spaceId: string;
  readonly userId: string;
  readonly joinedAt: Date;
};
