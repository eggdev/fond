import { Effect } from 'effect';

/** Every ordinary command uses the same exit and error-channel contract. */
export function commandResult(run: () => Promise<number>, json: boolean): Promise<number> {
  return Effect.tryPromise({
    try: run,
    catch: (error) => (error instanceof Error ? error.message : String(error)),
  }).pipe(
    Effect.match({
      onSuccess: (code) => code,
      onFailure: (message) => {
        if (json) {
          console.log(JSON.stringify({ schemaVersion: 1, status: 'error', message }));
        } else {
          console.error(message);
        }
        return 1;
      },
    }),
    Effect.runPromise,
  );
}
