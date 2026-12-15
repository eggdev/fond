import { expect, test } from 'bun:test';

import * as FakeRun from '@tools/github/fake-run';
import { sprigOf } from '@tools/sprig/config';
import * as Sprig from '@tools/sprig/sprig';

test('watch runs a tick at each interval and outlives a failed tick', async () => {
  const clock = FakeRun.fakeClock();
  const lines: string[] = [];
  let ticks = 0;
  const step = () => {
    ticks += 1;
    return ticks === 2 ? Promise.reject(new Error('GitHub is down')) : Promise.resolve();
  };
  await Sprig.watch(step, {
    interval: 30_000,
    clock,
    log: (line) => lines.push(line),
    span: 90_000,
  });
  expect(ticks).toBe(3);
  expect(clock.slept).toBe(90_000);
  expect(lines).toEqual(['The tick failed: GitHub is down']);
});

test('a stop signal ends watch after the running tick', async () => {
  const clock = FakeRun.fakeClock();
  const stop = new AbortController();
  let ticks = 0;
  const step = () => {
    ticks += 1;
    stop.abort();
    return Promise.resolve();
  };
  await Sprig.watch(step, { interval: 30_000, clock, log: () => {}, stop: stop.signal });
  expect(ticks).toBe(1);
  expect(clock.slept).toBe(0);
});

test('watch backs off when idle and resets to base interval on active tick', async () => {
  const clock = FakeRun.fakeClock();
  const stop = new AbortController();
  const sleeps: number[] = [];
  const wrappedClock = {
    now: () => clock.now(),
    sleep: (ms: number) => {
      sleeps.push(ms);
      return clock.sleep(ms);
    },
  };
  const results = [false, false, false, false, true, false];
  let index = 0;
  await Sprig.watch(
    () => {
      const next = results[index] ?? false;
      index += 1;
      if (index >= results.length) {
        stop.abort();
      }
      return Promise.resolve(next);
    },
    {
      interval: 30_000,
      maxInterval: 120_000,
      clock: wrappedClock,
      log: () => {},
      stop: stop.signal,
    },
  );
  expect(sleeps).toEqual([30_000, 60_000, 120_000, 120_000, 30_000]);
});

test('an unknown command prints the usage before it reads GitHub', async () => {
  await expect(Sprig.runSprig(['promote'])).rejects.toThrow(Sprig.usage);
  await expect(Sprig.runSprig(['tick', 'extra'])).rejects.toThrow(Sprig.usage);
});

test('Sprig is on only with land low or medium, and the verified branch defaults to verified', () => {
  expect(sprigOf(null)).toBeNull();
  expect(sprigOf('project: shop\n')).toBeNull();
  expect(sprigOf('sprig:\n  land: off\n')).toBeNull();
  // The parser of `pr land` reads the block too, so a bad value throws for both.
  expect(() => sprigOf('sprig:\n  land: high\n')).toThrow('sprig.land must be one of');
  expect(sprigOf('sprig:\n  land: low\n')).toEqual({
    land: 'low',
    verified: 'verified',
    mainChecks: [],
  });
  expect(sprigOf('sprig:\n  land: medium\n  verified: green\n  main_checks: [journeys]\n')).toEqual(
    {
      land: 'medium',
      verified: 'green',
      mainChecks: ['journeys'],
    },
  );
});
