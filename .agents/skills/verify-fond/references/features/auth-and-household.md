# Auth and household

## Sub-features

Registration, password refusal, session persistence, sign-out and household isolation.

## How to get to it (user POV)

Choose Sign up, create an account and sign out. Choose Sign in, try a wrong password, retry correctly and reload the account page.

## Driving it with verify-fond

Run `sign-up` and `sign-in`. Then run `mise exec -- bun test ./infra/cloudflare-do-sync/tests/production-auth.test.ts`. Require 200 for the member, 401 for missing or spoofed identity, and 403 for another household.

## Gotchas

An isolated browser organization exercises local BetterAuth. Only the Worker tests verify the deployed handler. Never capture cookies. HealthKit and BLE Peloton require physical dev-hub tests, never web labels.
