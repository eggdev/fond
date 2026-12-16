import { Context, Layer } from 'effect';

export function createReportLog() {
  let lines: ReadonlyArray<string> = [];
  const listeners = new Set<() => void>();
  return {
    read: () => lines,
    append: (line: string) => {
      lines = [...lines, line];
      for (const listener of listeners) {
        listener();
      }
    },
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}
export class ReportLog extends Context.Service<ReportLog, ReturnType<typeof createReportLog>>()(
  'sync/ReportLog',
) {
  static layer(log: ReturnType<typeof createReportLog>) {
    return Layer.succeed(ReportLog, log);
  }
}
