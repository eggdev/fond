import type { Access } from '@repo/identity/service/actors';

/**
 * The response selected by GET /health: 200, the access mode of the
 * `Actors` Layer that runs, and the deployed commit SHA when `APP_REVISION`
 * is set. The production proof reads both from the deployment. HTTP serving
 * is checked separately.
 */
export function healthResponse(
  access: Access,
  revision?: string,
): {
  status: number;
  body: { status: 'ok'; access: Access; revision?: string };
} {
  const trimmed = revision?.trim();
  return {
    status: 200,
    body: { status: 'ok', access, ...(trimmed ? { revision: trimmed } : {}) },
  };
}
