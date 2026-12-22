import { afterEach, describe, expect, test } from 'bun:test';

import * as HealthBridge from '@repo/workout/ui/health-bridge';

const originalExpo: unknown = Reflect.get(globalThis, 'expo');
const originalLocalStorage: unknown = Reflect.get(globalThis, 'localStorage');

afterEach(() => {
  if (originalExpo === undefined) {
    Reflect.deleteProperty(globalThis, 'expo');
  } else {
    Reflect.set(globalThis, 'expo', originalExpo);
  }
  if (originalLocalStorage === undefined) {
    Reflect.deleteProperty(globalThis, 'localStorage');
  } else {
    Reflect.set(globalThis, 'localStorage', originalLocalStorage);
  }
});

describe('HealthBridge', () => {
  test('falls back safely when FondNative module is absent', async () => {
    Reflect.deleteProperty(globalThis, 'expo');
    expect(HealthBridge.hasHealthKitBridge()).toBe(false);
    expect(HealthBridge.readHealthStatus()).toEqual({
      available: false,
      authorized: false,
      status: 'unavailable',
    });
    expect(await HealthBridge.readHealthStatusAsync()).toEqual({
      available: false,
      authorized: false,
      status: 'unavailable',
    });
    expect(await HealthBridge.openHealthSettings()).toBe(false);
    expect(await HealthBridge.readHealthDailyWindow(7)).toEqual([]);
    expect(await HealthBridge.writeHealthWeightLb(180)).toBe(false);
  });

  test('bridges status, async status, settings, window read, and writes when FondNative is loaded', async () => {
    const calls: string[] = [];
    let lastWorkoutPayload: unknown = null;
    Reflect.set(globalThis, 'expo', {
      modules: {
        FondNative: {
          healthStatus: () => ({
            available: true,
            authorized: true,
            status: 'sharingAuthorized',
            requested: true,
            canWriteWorkouts: true,
            canWriteWeight: true,
          }),
          healthStatusAsync: () => {
            calls.push('healthStatusAsync');
            return Promise.resolve({
              available: true,
              authorized: true,
              status: 'sharingAuthorized',
              requested: true,
              canWriteWorkouts: true,
              canWriteWeight: true,
            });
          },
          requestHealthAccess: () => {
            calls.push('requestHealthAccess');
            return Promise.resolve({
              available: true,
              authorized: true,
              status: 'sharingAuthorized',
              requested: true,
              canWriteWorkouts: true,
              canWriteWeight: true,
            });
          },
          openHealthSettings: () => {
            calls.push('openHealthSettings');
            return Promise.resolve(true);
          },
          readHealthWindow: (days: number) => {
            calls.push(`readHealthWindow:${days}`);
            return Promise.resolve([
              {
                date: '2026-04-15',
                steps: 9123.4,
                activeKcal: 512.8,
                weightLb: 178.4,
                sleepHours: 7.4,
                restingHrBpm: 56.2,
                hrvMs: 64.9,
                workoutMinutes: 42.3,
              },
            ]);
          },
          writeHealthWeight: (weightLb: number, dateIso: string | null) => {
            calls.push(`writeHealthWeight:${weightLb}:${dateIso ?? 'now'}`);
            return Promise.resolve(true);
          },
          writeHealthWorkout: (payload: unknown) => {
            calls.push('writeHealthWorkout');
            lastWorkoutPayload = payload;
            return Promise.resolve(true);
          },
        },
      },
    });

    expect(HealthBridge.hasHealthKitBridge()).toBe(true);
    expect(HealthBridge.readHealthStatus().authorized).toBe(true);
    const asyncStatus = await HealthBridge.readHealthStatusAsync();
    expect(asyncStatus.canWriteWorkouts).toBe(true);
    const auth = await HealthBridge.requestHealthAuthorization();
    expect(auth.status).toBe('sharingAuthorized');
    expect(await HealthBridge.openHealthSettings()).toBe(true);
    const window = await HealthBridge.readHealthDailyWindow(7);
    expect(window).toHaveLength(1);
    expect(window[0]).toEqual({
      date: '2026-04-15',
      steps: 9123,
      activeKcal: 513,
      weightLb: 178.4,
      sleepHours: 7.4,
      restingHrBpm: 56,
      hrvMs: 65,
      workoutMinutes: 42,
    });
    expect(HealthBridge.hasHealthMetrics(window)).toBe(true);
    expect(HealthBridge.hasHealthMetrics([{ date: '2026-04-15' }])).toBe(false);
    expect(await HealthBridge.writeHealthWeightLb(177.5, '2026-04-15')).toBe(true);
    expect(
      await HealthBridge.writeHealthWorkoutSession({
        title: 'Zone 2 Endurance Ride',
        archetype: 'peloton_ride',
        durationMinutes: 30,
        activeKcal: 270,
      }),
    ).toBe(true);
    expect(lastWorkoutPayload).toEqual({
      title: 'Zone 2 Endurance Ride',
      archetype: 'peloton_ride',
      durationMinutes: 30,
      activeKcal: 270,
    });
    expect(calls).toEqual([
      'healthStatusAsync',
      'requestHealthAccess',
      'openHealthSettings',
      'readHealthWindow:7',
      'writeHealthWeight:177.5:2026-04-15',
      'writeHealthWorkout',
    ]);
  });

  test('persists personal goals through FondNative storage when localStorage is absent', () => {
    const store = new Map<string, string>();
    Reflect.deleteProperty(globalThis, 'localStorage');
    Reflect.set(globalThis, 'expo', {
      modules: {
        FondNative: {
          getStorageItem: (key: string) => store.get(key) ?? null,
          setStorageItem: (key: string, value: string) => {
            store.set(key, value);
          },
        },
      },
    });

    const saved = HealthBridge.savePersonalGoals({
      ...HealthBridge.DEFAULT_PERSONAL_GOALS,
      targetSessionMinutes: 45,
      dailyStepsGoal: 11_000,
      autoExportWorkouts: false,
      weightUnit: 'kg',
    });
    expect(saved.targetSessionMinutes).toBe(45);
    expect(store.size).toBe(1);
    const persisted = HealthBridge.readSavedPersonalGoals();
    expect(persisted.dailyStepsGoal).toBe(11_000);
    expect(persisted.autoExportWorkouts).toBe(false);
    expect(persisted.weightUnit).toBe('kg');
    expect(HealthBridge.formatWeight(220.462, 'kg')).toBe('100.0 kg');
    expect(HealthBridge.parseWeightInputToLb('80', 'kg')).toBe(176.4);
  });
});
