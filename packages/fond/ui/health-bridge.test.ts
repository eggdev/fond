import { afterEach, expect, test } from 'bun:test';

import * as Bridge from '@repo/fond/ui/health-bridge';

const originalExpo: unknown = Reflect.get(globalThis, 'expo');

afterEach(() => {
  Reflect.set(globalThis, 'expo', originalExpo);
});

test('health bridge returns clean fallback values when FondNative is absent', async () => {
  Reflect.set(globalThis, 'expo', undefined);
  expect(Bridge.hasHealthKitBridge()).toBe(false);
  expect(Bridge.readHealthStatus()).toEqual({
    available: false,
    authorized: false,
    status: 'unavailable',
  });
  expect(await Bridge.requestHealthAuthorization()).toEqual({
    available: false,
    authorized: false,
    status: 'unavailable',
  });
  expect(await Bridge.readHealthDailyWindow(7)).toEqual([]);
  expect(await Bridge.writeHealthWaterOz(8)).toBe(false);
});

test('health bridge forwards read/write calls, appearance, and weight conversions cleanly', async () => {
  const calls: { readonly fn: string; readonly args: ReadonlyArray<unknown> }[] = [];
  Reflect.set(globalThis, 'expo', {
    modules: {
      FondNative: {
        healthStatus: () => ({ available: true, authorized: true, status: 'sharingAuthorized' }),
        requestHealthAccess: () =>
          Promise.resolve({
            available: true,
            authorized: true,
            status: 'sharingAuthorized',
          }),
        readHealthWindow: (days: number) => {
          calls.push({ fn: 'readHealthWindow', args: [days] });
          return Promise.resolve([
            { date: '2026-12-15', weightLb: 178.4, steps: 8420, sleepHours: 7.4, waterOz: 48 },
            { bad: true },
          ]);
        },
        writeHealthWater: (oz: number, iso: string | null) => {
          calls.push({ fn: 'writeHealthWater', args: [oz, iso] });
          return Promise.resolve(true);
        },
        writeHealthWorkout: (payload: unknown) => {
          calls.push({ fn: 'writeHealthWorkout', args: [payload] });
          return Promise.resolve(true);
        },
        setAppearance: (mode: string) => {
          calls.push({ fn: 'setAppearance', args: [mode] });
        },
        shareText: (text: string) => {
          calls.push({ fn: 'shareText', args: [text] });
          return Promise.resolve(true);
        },
      },
    },
  });

  expect(Bridge.hasHealthKitBridge()).toBe(true);
  expect(Bridge.readHealthStatus().status).toBe('sharingAuthorized');
  const days = await Bridge.readHealthDailyWindow(7);
  expect(days.length).toBe(1);
  expect(await Bridge.writeHealthWaterOz(8, '2026-12-15T12:00:00Z')).toBe(true);
  expect(await Bridge.writeHealthWorkoutSession({ title: 'Upper A', durationMinutes: 45 })).toBe(
    true,
  );
  Bridge.applyAppearance('dark');
  expect(await Bridge.shareOrCopyText('JOIN-123')).toBe('shared');
  expect(Bridge.formatWeight(180, 'lb')).toBe('180.0 lb');
  expect(Bridge.convertWeightFromLb(220.462, 'kg')).toBe(100);
  expect(Bridge.parseWeightInputToLb('80', 'kg')).toBeCloseTo(176.4, 1);
  expect(calls.map((entry) => entry.fn)).toEqual([
    'readHealthWindow',
    'writeHealthWater',
    'writeHealthWorkout',
    'setAppearance',
    'shareText',
  ]);
});
