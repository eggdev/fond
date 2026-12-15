import { Schema } from 'effect';

/** The signed-in user returned by the authentication endpoints. */
export const AuthUser = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  email: Schema.String,
  organizationId: Schema.String,
});
export type AuthUser = typeof AuthUser.Type;

export type SignUpInput = {
  readonly name: string;
  readonly email: string;
  readonly password: string;
};

export type SignInInput = {
  readonly email: string;
  readonly password: string;
};

export type AppleSignInCredential = {
  readonly idToken: string;
  readonly nonce?: string | undefined;
  readonly firstName?: string | undefined;
  readonly lastName?: string | undefined;
  readonly email?: string | undefined;
};

export type AuthResult =
  | { readonly ok: true; readonly user: AuthUser }
  | { readonly ok: false; readonly message: string; readonly cancelled?: boolean | undefined };

/** One member belonging to the same household organization. */
export const HouseholdMember = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  email: Schema.String,
});
export type HouseholdMember = typeof HouseholdMember.Type;

/** Shared household details: organization id, invite code, and current members. */
export const HouseholdInfo = Schema.Struct({
  organizationId: Schema.String,
  inviteCode: Schema.String,
  members: Schema.Array(HouseholdMember),
});
export type HouseholdInfo = typeof HouseholdInfo.Type;

export type JoinHouseholdResult =
  | { readonly ok: true; readonly organizationId: string }
  | { readonly ok: false; readonly message: string };
