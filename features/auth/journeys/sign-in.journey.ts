/**
 * sign-in: A user signs out, sees a wrong-password refusal, signs back in, and keeps their session across a reload.
 * State: retained
 * Contract: none (UI only)
 * Actor and platform: a registered user, web.
 * Entry: the home route /, creating a fresh user then signing in.
 * Isolation and cleanup: each run generates a unique email address via email().
 * Budget: 45 s
 * Proof: real BetterAuth sign-out, invalid-password alert, valid sign-in, session persistence across page reload, and a screenshot of each screen.
 * Limits: web browser only; relies on the starter's SQLite BetterAuth database.
 */
import * as Journey from '@repo/journeys/testing/journey';
import * as Steps from '@repo/journeys/testing/steps';

const axe = 'axe reads a web page';

/** Hides the email that each run makes, so a shot shows the same field on every run. */
const runEmail = 'input[type="email"] { color: transparent !important; }';

export const signIn = Journey.journey(
  'a user signs out, sees wrong-password refusal, signs in, and keeps the session on reload',
  [
    Steps.open('/'),
    Steps.see(Steps.link('Sign up')),
    Steps.see(Steps.heading('Train in sync with your body, not a random queue.', 1)),
    Steps.webOnly(Steps.accessible('marketing home'), axe),
    Steps.shot('landing'),
    Steps.tap(Steps.link('Sign up')),
    Steps.see(Steps.heading('Create account', 1)),
    Steps.fill(Steps.field('Name'), 'Grace Hopper'),
    Steps.email(Steps.field('Email')),
    Steps.fill(Steps.field('Password'), 'correct-horse-battery-staple'),
    Steps.submit(Steps.field('Password')),
    Steps.see(Steps.heading('Signed in', 1)),
    Steps.tap(Steps.button('Sign out')),
    Steps.see(Steps.link('Sign in')),
    Steps.tap(Steps.link('Sign in')),
    Steps.see(Steps.heading('Sign in', 1)),
    Steps.webOnly(Steps.accessible('sign-in form'), axe),
    Steps.shot('sign-in', { style: runEmail }),
    Steps.email(Steps.field('Email')),
    Steps.fill(Steps.field('Password'), 'wrong-password-123'),
    Steps.tap(Steps.button('Sign in')),
    Steps.see(Steps.text('Invalid email or password')),
    Steps.shot('sign-in-wrong-password', { style: runEmail }),
    Steps.fill(Steps.field('Password'), 'correct-horse-battery-staple'),
    Steps.submit(Steps.field('Password')),
    Steps.see(Steps.heading('Signed in', 1)),
    Steps.see(Steps.button('Sign out')),
    Steps.open('/sign-in'),
    Steps.see(Steps.heading('Signed in', 1)),
    Steps.see(Steps.button('Sign out')),
  ],
);
