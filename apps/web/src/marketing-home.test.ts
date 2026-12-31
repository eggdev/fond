import { describe, expect, test } from 'bun:test';

import { Effect } from 'effect';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { Locator, TestHost } from 'effect/ui/testing';

import { MarketingHome } from '@/src/marketing-home';

describe('MarketingHome', () => {
  test('renders logged-out CTAs and switches interactive readiness preview on click', async () => {
    await Effect.runPromise(
      Effect.gen(function* () {
        const play = yield* HtmlPlay.make(MarketingHome, {
          signedInUser: null,
          dark: false,
          devOpenAllowed: false,
        });
        expect(play.root.text()).toContain('Train in sync with your body, not a random queue.');
        expect(play.root.text()).toContain('4x4 VO2max Interval Ride & Off-Bike Stretch');
        expect(Locator.all(play.root.container, Locator.text('Sign up')).length).toBe(1);
        expect(Locator.all(play.root.container, Locator.text('Sign in')).length).toBe(1);

        yield* play.click(HtmlLocator.role('button', { name: 'Amber' }));
        expect(play.root.text()).toContain('Zone 2 Aerobic Base Ride & Mobility');

        yield* play.click(HtmlLocator.role('button', { name: 'Red' }));
        expect(play.root.text()).toContain('Cohesive Mat Flow & Mobility');
      }).pipe(Effect.scoped, Effect.provide(TestHost.layer())),
    );
  });

  test('adapts primary CTAs when a user is signed in', async () => {
    await Effect.runPromise(
      Effect.gen(function* () {
        const play = yield* HtmlPlay.make(MarketingHome, {
          signedInUser: {
            id: 'user-1',
            email: 'brendan@fond.sh',
            name: 'Brendan',
            organizationId: 'org-1',
          },
          dark: true,
          devOpenAllowed: false,
        });
        expect(play.root.text()).toContain('Open Today');
        expect(play.root.text()).toContain('Go to Today');
        expect(play.root.text()).toContain('Brendan');
        expect(play.root.text()).not.toContain('Create your account');
      }).pipe(Effect.scoped, Effect.provide(TestHost.layer())),
    );
  });
});
