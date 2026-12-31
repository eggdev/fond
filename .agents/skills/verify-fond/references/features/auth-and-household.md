# Auth and household

## Sub-features

Registration, password refusal, session persistence, sign-out and household isolation.

## How to get to it (user POV)

Choose Sign up, create an account and sign out. Choose Sign in, try a wrong password, retry correctly and reload the account page.

## Driving it with verify-fond

Run `sign-up` and `sign-in`. Then run `mise exec -- bun test ./infra/cloudflare-do-sync/tests/production-auth.test.ts`. Require 200 for the member, 401 for missing or spoofed identity, and 403 for another household.

### Route and control checks

- Start on `/`. Follow `getByRole('link', { name: 'Sign up' })` to `/sign-up`. Fill Name, Email and `getByLabel('Password')`. Check the short-password refusal before submitting a valid account to `/api/auth/sign-up/email`.
- Use `getByRole('button', { name: 'Sign out' })` and check `/api/auth/sign-out`. On `/sign-in`, retry `/api/auth/sign-in/email` after the invalid-password alert. Reload and verify the same account through `/api/auth/get-session` without logging the response.

## Gotchas

An isolated browser organization exercises local BetterAuth. Only the Worker tests verify the deployed handler. Never capture cookies. HealthKit and BLE Peloton require physical dev-hub tests, never web labels.
