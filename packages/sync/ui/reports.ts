import * as Client from '@repo/sync/ui/client';
import * as UiReportLog from '@repo/sync/ui/report-log';
import { Effect, Schema } from 'effect';
import type { Layer } from 'effect';
import { Query } from 'effect/ui';

export class Reports extends Query.StreamService<Reports>()('sync/Reports', {
  success: Schema.Array(Schema.String),
  idleTimeToLive: '0 seconds',
}) {
  static readonly layer: Layer.Layer<Reports, never, UiReportLog.ReportLog> = this.toLayer(
    UiReportLog.ReportLog.pipe(
      Effect.map((log) => () => Client.watchSnapshot(log.read, log.subscribe)),
    ),
  );
}
