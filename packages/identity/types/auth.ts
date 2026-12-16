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

export type AuthResult =
  | { readonly ok: true; readonly user: AuthUser }
  | { readonly ok: false; readonly message: string };
