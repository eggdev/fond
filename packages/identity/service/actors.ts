import type { Actor } from '@repo/identity/types/actor';
import { Context } from 'effect';
import type { Effect } from 'effect';

/** The request headers of a connection, keyed by lowercase name. */
export type RequestHeaders = Readonly<globalThis.Record<string, string | undefined>>;

/**
 * How people reach the product: `sign-in` gives each connection an actor,
 * and `public` gives none, because every request is an anonymous visitor.
 */
export type Access = 'sign-in' | 'public';

/**
 * Finds the actor of a connection from its request headers. The sync server
 * asks it once for each socket and each call, so two clients of one server
 * can be two actors. A project's sign-in vendor provides the Live Layer in
 * `runtime/`; the development Layer reads the actor from headers or config.
 * `access` names the mode of the Layer, so the API can report the mode that
 * actually runs.
 */
export class Actors extends Context.Service<
  Actors,
  {
    readonly access: Access;
    /** True when the server rejects unauthenticated connections (production sign-in mode). */
    readonly requiresAuth?: boolean;
    readonly fromHeaders: (headers: RequestHeaders) => Effect.Effect<Actor>;
  }
>()('identity/Actors') {}
