import { Schema } from 'effect';

/** The signed-in user returned by the authentication endpoints. */
export const AuthUser = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  email: Schema.String,
  organizationId: Schema.String,
});
export type AuthUser = typeof AuthUser.Type;

/** A profile saved on this device for fast multi-profile switching (e.g. shared Peloton). */
export const SavedProfile = Schema.Struct({
  user: AuthUser,
  hasToken: Schema.Boolean,
  addedAtMs: Schema.Number,
});
export type SavedProfile = typeof SavedProfile.Type;

export type SignUpInput = {
  readonly name: string;
  readonly email: string;
  readonly password: string;
};

export type SignInInput = {
  readonly email: string;
  readonly password: string;
};

export type AuthResult =
  | { readonly ok: true; readonly user: AuthUser }
  | { readonly ok: false; readonly message: string };
