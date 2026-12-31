import { afterEach, describe, expect, test } from 'bun:test';

import * as ProfileStore from '@repo/identity/runtime/profile-store';
import type { AuthUser } from '@repo/identity/types/auth';

const alice: AuthUser = {
  id: 'u-alice',
  name: 'Alice',
  email: 'alice@example.test',
  organizationId: 'org-alice',
};

const bob: AuthUser = {
  id: 'u-bob',
  name: 'Bob',
  email: 'bob@example.test',
  organizationId: 'org-bob',
};

afterEach(() => {
  ProfileStore.resetProfileStoreForTests();
});

describe('ProfileStore', () => {
  test('stores multiple profiles, switches active bearer headers, and removes profiles independently', () => {
    ProfileStore.resetProfileStoreForTests();
    let resets = 0;
    const stop = ProfileStore.subscribeSessionReset(() => {
      resets += 1;
    });

    try {
      ProfileStore.saveAuthenticatedProfile(alice, 'tok-alice', 1000);
      expect(ProfileStore.getActiveProfileUserId()).toBe('u-alice');
      expect(ProfileStore.getActiveAuthHeaders()).toEqual({ authorization: 'Bearer tok-alice' });

      ProfileStore.saveAuthenticatedProfile(bob, 'tok-bob', 2000);
      expect(ProfileStore.getActiveProfileUserId()).toBe('u-bob');
      expect(ProfileStore.getActiveAuthHeaders()).toEqual({ authorization: 'Bearer tok-bob' });
      expect(ProfileStore.listSavedProfiles().map((p) => p.user.id)).toEqual(['u-alice', 'u-bob']);

      expect(ProfileStore.activateStoredProfile('u-alice')).toBe(true);
      expect(ProfileStore.getActiveProfileUserId()).toBe('u-alice');
      expect(ProfileStore.getActiveAuthHeaders()).toEqual({ authorization: 'Bearer tok-alice' });

      ProfileStore.removeStoredProfile('u-bob');
      expect(ProfileStore.listSavedProfiles().map((p) => p.user.id)).toEqual(['u-alice']);
      expect(ProfileStore.getActiveProfileUserId()).toBe('u-alice');

      ProfileStore.notifySessionReset();
      expect(resets).toBe(1);
    } finally {
      stop();
    }
  });
});
