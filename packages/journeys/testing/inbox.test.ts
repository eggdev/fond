import { expect, test } from 'bun:test';

import * as Inbox from '@repo/journeys/testing/inbox';

const printing = (text: string) => ['sh', '-c', `printf '%s' '${text}'`, 'inbox'];

test('the inbox command gives the code and the link of the newest email', () => {
  expect(Inbox.readInbox(printing('{"code":"123456"}'), 'a@example.test')).toEqual({
    code: '123456',
  });
  expect(Inbox.readInbox(printing('{}'), 'a@example.test')).toEqual({});
});

test('the command gets the address as its last argument', () => {
  const echo = ['sh', '-c', 'printf \'{"link":"%s"}\' "$1"', 'inbox'];
  expect(Inbox.readInbox(echo, 'a@example.test')).toEqual({ link: 'a@example.test' });
});

test('a failed command and a missing command stop the journey with the reason', () => {
  expect(() => Inbox.readInbox(['sh', '-c', 'echo denied >&2; exit 3'], 'a@example.test')).toThrow(
    'The inbox command failed for a@example.test: denied',
  );
  expect(() => Inbox.readInbox([], 'a@example.test')).toThrow('Set journeys.inbox in clutch.yaml.');
});

test('inbox links stay on the app or deployment origin, including its port and scheme', async () => {
  const { appInboxLink } = await import('@repo/journeys/testing/inbox');
  expect(appInboxLink('https://app.example/verify?code=1', 'https://app.example/home')).toBe(
    'https://app.example/verify?code=1',
  );
  expect(appInboxLink('/verify', 'http://localhost:1355/home')).toBe(
    'http://localhost:1355/verify',
  );
  for (const link of [
    'https://foreign.example/verify',
    '//foreign.example/verify',
    'http://app.example/verify',
    'https://app.example:8443/verify',
    'data:text/html,hello',
  ]) {
    expect(() => appInboxLink(link, 'https://app.example')).toThrow(
      'does not match app origin https://app.example',
    );
  }
  expect(() => appInboxLink('data:text/html,hello', 'about:blank')).toThrow(
    'HTTP app or deployment origin',
  );
});
