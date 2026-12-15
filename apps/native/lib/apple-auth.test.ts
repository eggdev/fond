import { expect, test } from 'bun:test';

import type {
  AppleAuthenticationScope,
  AppleAuthenticationSignInOptions,
} from 'expo-apple-authentication';
import type { CryptoDigestAlgorithm } from 'expo-crypto';

import * as AppleAuth from '@/lib/apple-auth';

const FULL_NAME_SCOPE = 0 as AppleAuthenticationScope;
const EMAIL_SCOPE = 1 as AppleAuthenticationScope;
const SHA256_ALGORITHM = 'SHA-256' as CryptoDigestAlgorithm;

function makeCryptoLoader(rawNonce: string, hashedNonce: string) {
  const digestCalls: { readonly algorithm: CryptoDigestAlgorithm; readonly data: string }[] = [];
  return {
    digestCalls,
    loadCrypto: (): Promise<AppleAuth.CryptoModule> =>
      Promise.resolve({
        CryptoDigestAlgorithm: { SHA256: SHA256_ALGORITHM },
        randomUUID: () => rawNonce,
        digestStringAsync: (algorithm, data) => {
          digestCalls.push({ algorithm, data });
          return Promise.resolve(hashedNonce);
        },
      }),
  };
}

test('isAppleSignInAvailable returns false cleanly when native Apple auth module is unavailable', async () => {
  expect(await AppleAuth.isAppleSignInAvailable()).toBe(false);

  const unavailable = AppleAuth.createAppleAuth({
    loadAppleAuth: () => Promise.reject(new Error('native module missing')),
    loadCrypto: makeCryptoLoader('raw', 'hashed').loadCrypto,
  });
  expect(await unavailable.isAppleSignInAvailable()).toBe(false);
});

test('isAppleSignInAvailable forwards availability from the native Apple auth module', async () => {
  const { loadCrypto } = makeCryptoLoader('raw', 'hashed');
  const available = AppleAuth.createAppleAuth({
    loadAppleAuth: () =>
      Promise.resolve({
        AppleAuthenticationScope: { FULL_NAME: FULL_NAME_SCOPE, EMAIL: EMAIL_SCOPE },
        isAvailableAsync: () => Promise.resolve(true),
        signInAsync: () => Promise.resolve({ identityToken: null, fullName: null, email: null }),
      }),
    loadCrypto,
  });
  expect(await available.isAppleSignInAvailable()).toBe(true);
});

test('requestAppleCredential hashes a UUID nonce with SHA-256 and returns the normalized credential', async () => {
  const { digestCalls, loadCrypto } = makeCryptoLoader('nonce-uuid-123', 'sha256-digest-xyz');
  const signInCalls: (AppleAuthenticationSignInOptions | undefined)[] = [];

  const appleAuth = AppleAuth.createAppleAuth({
    loadAppleAuth: () =>
      Promise.resolve({
        AppleAuthenticationScope: { FULL_NAME: FULL_NAME_SCOPE, EMAIL: EMAIL_SCOPE },
        isAvailableAsync: () => Promise.resolve(true),
        signInAsync: (options) => {
          signInCalls.push(options);
          return Promise.resolve({
            identityToken: 'apple.jwt.token',
            fullName: {
              namePrefix: null,
              givenName: '  Ada ',
              middleName: null,
              familyName: ' Lovelace  ',
              nameSuffix: null,
              nickname: null,
            },
            email: ' ada@example.com ',
          });
        },
      }),
    loadCrypto,
  });

  const credential = await appleAuth.requestAppleCredential();

  expect(digestCalls).toEqual([{ algorithm: SHA256_ALGORITHM, data: 'nonce-uuid-123' }]);
  expect(signInCalls).toEqual([
    {
      requestedScopes: [FULL_NAME_SCOPE, EMAIL_SCOPE],
      nonce: 'sha256-digest-xyz',
    },
  ]);
  expect(credential).toEqual({
    idToken: 'apple.jwt.token',
    nonce: 'nonce-uuid-123',
    firstName: 'Ada',
    lastName: 'Lovelace',
    email: 'ada@example.com',
  });
});

test('requestAppleCredential omits empty optional profile fields on repeat sign-ins', async () => {
  const { loadCrypto } = makeCryptoLoader('nonce-repeat', 'sha256-repeat');
  const appleAuth = AppleAuth.createAppleAuth({
    loadAppleAuth: () =>
      Promise.resolve({
        AppleAuthenticationScope: { FULL_NAME: FULL_NAME_SCOPE, EMAIL: EMAIL_SCOPE },
        isAvailableAsync: () => Promise.resolve(true),
        signInAsync: () =>
          Promise.resolve({
            identityToken: 'apple.repeat.token',
            fullName: {
              namePrefix: null,
              givenName: '   ',
              middleName: null,
              familyName: null,
              nameSuffix: null,
              nickname: null,
            },
            email: null,
          }),
      }),
    loadCrypto,
  });

  const credential = await appleAuth.requestAppleCredential();

  expect(credential).toEqual({
    idToken: 'apple.repeat.token',
    nonce: 'nonce-repeat',
  });
});

test('requestAppleCredential returns null when the user cancels Apple Sign In', async () => {
  const { loadCrypto } = makeCryptoLoader('nonce-cancel', 'sha256-cancel');
  const appleAuth = AppleAuth.createAppleAuth({
    loadAppleAuth: () =>
      Promise.resolve({
        AppleAuthenticationScope: { FULL_NAME: FULL_NAME_SCOPE, EMAIL: EMAIL_SCOPE },
        isAvailableAsync: () => Promise.resolve(true),
        signInAsync: () =>
          Promise.reject(
            Object.assign(new Error('User canceled authorization'), {
              code: 'ERR_REQUEST_CANCELED',
            }),
          ),
      }),
    loadCrypto,
  });

  expect(await appleAuth.requestAppleCredential()).toBeNull();
});

test('requestAppleCredential throws a clear error when identityToken is missing and rethrows unexpected errors', async () => {
  const { loadCrypto } = makeCryptoLoader('nonce-missing', 'sha256-missing');

  const missingToken = AppleAuth.createAppleAuth({
    loadAppleAuth: () =>
      Promise.resolve({
        AppleAuthenticationScope: { FULL_NAME: FULL_NAME_SCOPE, EMAIL: EMAIL_SCOPE },
        isAvailableAsync: () => Promise.resolve(true),
        signInAsync: () =>
          Promise.resolve({
            identityToken: null,
            fullName: null,
            email: null,
          }),
      }),
    loadCrypto,
  });

  await expect(missingToken.requestAppleCredential()).rejects.toThrow(
    'Apple did not return an identity token. Try again.',
  );

  const unexpectedFailure = AppleAuth.createAppleAuth({
    loadAppleAuth: () =>
      Promise.resolve({
        AppleAuthenticationScope: { FULL_NAME: FULL_NAME_SCOPE, EMAIL: EMAIL_SCOPE },
        isAvailableAsync: () => Promise.resolve(true),
        signInAsync: () =>
          Promise.reject(
            Object.assign(new Error('Authorization failed'), { code: 'ERR_REQUEST_FAILED' }),
          ),
      }),
    loadCrypto,
  });

  await expect(unexpectedFailure.requestAppleCredential()).rejects.toThrow('Authorization failed');
});
