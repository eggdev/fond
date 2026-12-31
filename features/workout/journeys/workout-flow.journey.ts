/**
 * workout-flow: Two devices in the same household sync a live workout session,
 * complete the workout to advance the streak, and persist an offline Apple
 * Health active-day log cleanly on reconnect.
 * State: retained
 * Contract: QueuedWorkout, HouseholdEquipment
 * Actor and platform: two devices in one household organization, web
 * Entry: the `/workout` route on both devices.
 * Prerequisites: the dev servers, from `mise exec -- bun run dev`
 * Isolation and cleanup: the journey harness assigns an isolated organization per run.
 * Budget: 45 s
 *
 * | User action | Expected observation | Proof |
 * | --- | --- | --- |
 * | Device 1 opens Today and starts the workout | Guided player opens and publishes live playback | visible Skip step button and settled sync |
 * | Device 2 opens Today | Join live session button appears from household sync | visible Join live session button |
 * | Device 2 taps Join live session | Device 2 enters the synced guided player | visible Skip step button |
 * | Device 1 finishes the workout | Returns to Today with updated streak progress | visible Workout logged notice and 1/3 toward next |
 * | Device 1 goes offline on Gear & streak and logs Apple Health active day | Write succeeds locally and settles on reconnect | visible notice, offline/online, settled |
 * | Export ATH package | Downloaded ZIP imports a completed session | manifest, schema and record count |
 *
 * Driver: `mise exec -- bun run journey workout-flow`
 * Limits: web multi-device sync; native device flow is covered separately.
 */
import * as Journey from '@repo/journeys/testing/journey';
import * as Steps from '@repo/journeys/testing/steps';
import * as AthCrypto from '@repo/workout/types/ath-crypto';
import * as AthImport from '@repo/workout/types/ath-import';

const webSync = 'web multi-device sync';

export const workoutFlow = Journey.journey(
  'live workout syncs across two household devices, logs streak completion, and recovers after offline edit',
  [
    Steps.open('/workout'),
    Steps.see(Steps.heading('Today', 1)),
    Steps.see(Steps.button('Start workout'), { within: 10_000 }),
    Steps.tap(Steps.button('Start workout')),
    Steps.see(Steps.button('Skip step')),
    Steps.webOnly(Steps.settled(), webSync),
    Steps.webOnly(Steps.onSecond(Steps.open('/workout')), webSync),
    Steps.webOnly(Steps.onSecond(Steps.see(Steps.heading('Today', 1))), webSync),
    Steps.webOnly(
      Steps.onSecond(Steps.see(Steps.button('Join live session'), { within: 10_000 })),
      webSync,
    ),
    Steps.webOnly(Steps.onSecond(Steps.tap(Steps.button('Join live session'))), webSync),
    Steps.webOnly(Steps.onSecond(Steps.see(Steps.button('Skip step'))), webSync),
    Steps.webOnly(Steps.tap(Steps.button('Pause')), webSync),
    Steps.webOnly(Steps.settled(), webSync),
    Steps.webOnly(Steps.onSecond(Steps.see(Steps.button('Resume'), { within: 10_000 })), webSync),
    Steps.webOnly(Steps.tap(Steps.button('Resume')), webSync),
    Steps.webOnly(Steps.settled(), webSync),
    Steps.webOnly(Steps.onSecond(Steps.see(Steps.button('Pause'), { within: 10_000 })), webSync),
    Steps.tap(Steps.button('Finish early')),
    Steps.see(Steps.text('Workout logged. Streak updated.'), { within: 10_000 }),
    Steps.see(Steps.text('1/3 toward next')),
    Steps.webOnly(Steps.settled(), webSync),
    Steps.webOnly(
      Steps.onSecond(
        Steps.see(Steps.text('Workout completed on another device.'), { within: 10_000 }),
      ),
      webSync,
    ),
    Steps.tap(Steps.button('Gear & streak')),
    Steps.see(Steps.heading('Gear & streak', 1)),
    Steps.offline(true),
    Steps.tap(Steps.button('Log Apple Health active day')),
    Steps.see(Steps.text('Apple Health active day logged to your streak.')),
    Steps.offline(false),
    Steps.webOnly(Steps.settled(), webSync),
    Steps.webOnly(Steps.tap(Steps.button('Export ATH package')), webSync),
    Steps.webOnly(
      Steps.see(
        Steps.text(
          'Downloaded Athletic Standard 3.2.0 package with 5 records (verified by ATH core).',
        ),
        { within: 10_000 },
      ),
      webSync,
    ),
  ],
  async (bytes) => {
    const files = await AthCrypto.extractFilesFromZip(bytes);
    if (!files?.has('export-manifest.json') || !files.has('athlete.ath.json')) {
      throw new Error('The downloaded ZIP needs both the ATH manifest and the athlete document.');
    }
    const result = await AthImport.parseAthPackageImport(bytes);
    if (!result.ok) {
      throw new Error(result.message);
    }
    const doc: unknown = JSON.parse(result.athleteJsonText);
    if (
      result.formatVersion !== '3.2.0' ||
      result.sessions.length !== 1 ||
      !doc ||
      typeof doc !== 'object' ||
      !('records' in doc) ||
      !globalThis.Array.isArray(doc.records) ||
      doc.records.length !== 5
    ) {
      throw new Error('The exported workout did not round-trip through the ATH importer.');
    }
  },
);
