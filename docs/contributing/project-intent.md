# Project intent

Fond helps people who train at home choose a session, follow it on the screen
they can see. Their history should survive a network outage. Someone midway
through a set should always know what to do next and how to stop.

## Owner

Brendan Eggers maintains [Fond](https://github.com/eggdev/fond).
Track work in [repository issues](https://github.com/eggdev/fond/issues).

## Who this is for

| User              | Goal                                                                     |
| ----------------- | ------------------------------------------------------------------------ |
| Athlete           | Start a useful workout with the time, energy and equipment available.    |
| Household member  | Share gear and follow live playback from another device.                 |
| Returning athlete | Resume after an interruption and take a copy of completed sessions away. |

## Setup choices

Web and Expo for iOS and Android share workout decisions. Device adapters own
permissions and sensor readings. The local Bun API uses BetterAuth. Production
uses email and password sessions in the Cloudflare Worker. A new account starts
in its own household. Signing into the same account on two devices gives them
the same household. A local development actor grants no production access.

## Hard invariants

1. **Only a verified member can use household data.** Verify the session and
   membership before choosing a sync object. A client cannot grant itself a role
   or change household through a header or a sync message.
2. **The athlete controls the session.** Show the proposed adjustment, the
   current movement and the way back to Today. Respect reduced motion.
3. **A lost connection must preserve progress.** Keep pending writes local
   through reconnect. Mark them synced only after the server accepts them.
4. **History is portable.** A completed workout must survive an Athletic
   Standard export and import. Keep raw source files private.
5. **A sensor reading needs evidence.** Ask for device permission. Distinguish
   manual logs, unavailable data and actual measurements.

## End-to-end journeys

The [registry](./architecture/primitives.yaml) connects sign-up, sign-in,
guided playback and offline export to browser journeys. The production Worker
suite checks rejection of unauthenticated and cross-household requests.
Use the [feature map](../../.agents/skills/verify-fond/references/features/README.md)
to select physical device checks for HealthKit and Peloton.
