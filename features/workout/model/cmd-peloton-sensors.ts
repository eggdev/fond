import * as BikeTelemetry from '@repo/workout/types/bike-telemetry';
import * as PelotonBridge from '@repo/workout/ui/peloton-bridge';
import { Effect, Schema } from 'effect';
import { Command } from 'effect/ui';

export class PelotonSensorCommand extends Command.Service<PelotonSensorCommand>()(
  'workout/PelotonSensorCommand',
  {
    args: {
      action: Schema.Literals(['start', 'stop', 'poll', 'request-permission']),
    },
    success: BikeTelemetry.PelotonSensorReadingSchema,
    mode: 'queue',
  },
) {
  static readonly layer = this.toLayer(
    Effect.succeed((args) =>
      Effect.sync(() => {
        if (args.action === 'start') {
          return PelotonBridge.startPelotonSensors();
        }
        if (args.action === 'stop') {
          PelotonBridge.stopPelotonSensors();
          return BikeTelemetry.UNAVAILABLE_PELOTON_READING;
        }
        if (args.action === 'request-permission') {
          return PelotonBridge.requestPelotonUsbPermission();
        }
        return PelotonBridge.readPelotonMetrics();
      }),
    ),
  );
}

export const stopPelotonCommand = PelotonSensorCommand.make({ action: 'stop' }).pipe(
  Command.asNoop,
);
