import { createHash } from 'node:crypto';

export type BuildConfiguration = 'Debug' | 'Release';

/** A release embeds JavaScript and configuration; a native fingerprint alone cannot identify it. */
export function artifactKey(input: {
  fingerprint: string;
  configuration?: BuildConfiguration;
  revision?: string;
  apiOrigin?: string;
}) {
  if (input.configuration !== 'Release') {
    return input.fingerprint;
  }
  if (!/^[0-9a-f]{40}$/u.test(input.revision ?? '')) {
    throw new Error('A Release build requires its committed source revision.');
  }
  const origin = new URL(input.apiOrigin ?? '');
  if (
    !/^https?:\/\/(?:[a-z0-9.-]+|\[[a-f0-9:]+\])(?::[0-9]+)?$/iu.test(input.apiOrigin ?? '') ||
    !['http:', 'https:'].includes(origin.protocol) ||
    origin.origin !== input.apiOrigin ||
    origin.username ||
    origin.password
  ) {
    throw new Error(
      'A Release build requires an explicit HTTP(S) API origin without credentials or a path.',
    );
  }
  return `release-${createHash('sha1')
    .update(JSON.stringify([input.fingerprint, input.revision, input.apiOrigin]))
    .digest('hex')}`;
}
