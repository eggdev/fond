/**
 * sign-up: A visitor creates an account, sees validation on a weak password, signs out, and sees duplicate-email refusal.
 * State: retained
 * Contract: none (UI only)
 * Actor and platform: a visitor, web.
 * Entry: the home route /, then Sign up.
 * Isolation and cleanup: each run generates a unique email address via email().
 * Budget: 45 s
 * Proof: visible validation alert, signed-in state after real BetterAuth registration, duplicate-email refusal after sign-out, and a screenshot of each screen.
 * Limits: web browser only; email verification is not enabled in the default starter.
 */
import * as Journey from '@repo/journeys/testing/journey';
import * as Steps from '@repo/journeys/testing/steps';

const axe = 'axe reads a web page';

/** Hides the email that each run makes, so a shot shows the same field on every run. */
const runEmail = 'input[type="email"] { color: transparent !important; }';
/** Hides the signed-in account's email, which each run makes, and keeps its space. */
const runAccount = 'main .break-all { visibility: hidden !important; }';

export const signUp = Journey.journey(
  'a visitor creates an account and sees weak-password and duplicate-email refusals',
  [
    Steps.open('/'),
    Steps.see(Steps.link('Sign up')),
    Steps.tap(Steps.link('Sign up')),
    Steps.see(Steps.heading('Create account', 1)),
    Steps.webOnly(Steps.accessible('sign-up form'), axe),
    Steps.shot('sign-up'),
    Steps.fill(Steps.field('Name'), 'Ada Lovelace'),
    Steps.email(Steps.field('Email')),
    Steps.fill(Steps.field('Password'), 'short'),
    Steps.tap(Steps.button('Create account')),
    Steps.see(Steps.text('Use at least 8 characters for your password.')),
    Steps.shot('sign-up-weak-password', { style: runEmail }),
    Steps.fill(Steps.field('Password'), 'correct-horse-battery-staple'),
    Steps.tap(Steps.button('Create account')),
    Steps.see(Steps.heading('Signed in', 1)),
    Steps.see(Steps.button('Sign out')),
    Steps.shot('signed-in', { style: runAccount }),
    Steps.tap(Steps.button('Sign out')),
    Steps.see(Steps.heading('Create account', 1)),
    Steps.fill(Steps.field('Name'), 'Ada Duplicate'),
    Steps.email(Steps.field('Email')),
    Steps.fill(Steps.field('Password'), 'correct-horse-battery-staple'),
    Steps.tap(Steps.button('Create account')),
    Steps.see(Steps.text('User already exists. Use another email.')),
    Steps.shot('sign-up-duplicate-email', { style: runEmail }),
  ],
);
