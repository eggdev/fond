/** The options of `BlockCycleProgress`. Web and native take the same shape. */
export type BlockCycleProgressOptions = {
  readonly key?: string | undefined;
  readonly name?: string | undefined;
  readonly daysLeft?: number | undefined;
  readonly done?: number | undefined;
  readonly total?: number | undefined;
  readonly className?: string | undefined;
};

export function cycleProgressView(options: BlockCycleProgressOptions = {}) {
  const name = options.name ?? 'Cycle 24';
  const daysLeft = options.daysLeft ?? 3;
  const done = options.done ?? 24;
  const total = options.total ?? 35;
  const percent = total === 0 ? 0 : Math.floor((done / total) * 100);
  const summary = `${daysLeft} ${daysLeft === 1 ? 'day' : 'days'} remaining · ${done}/${total} issues`;
  return { name, daysLeft, done, total, percent, summary };
}
