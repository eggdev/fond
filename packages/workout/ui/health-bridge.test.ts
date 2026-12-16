import { afterEach, describe, expect, test } from 'bun:test';

import * as HealthBridge from '@repo/workout/ui/health-bridge';

const originalExpo: unknown = Reflect.get(globalThis, 'expo');

afterEach(() => {
  if (originalExpo === undefined) {
    Reflect.deleteProperty(globalThis, 'expo');
  } else {
    Reflect.set(globalThis, 'expo', originalExpo);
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
    expect(await HealthBridge.readHealthDailyWindow(7)).toEqual([]);
    expect(await HealthBridge.writeHealthWeightLb(180)).toBe(false);
  });

  test('bridges status, authorization, window read, and writes when FondNative is loaded', async () => {
    const calls: string[] = [];
    Reflect.set(globalThis, 'expo', {
      modules: {
        FondNative: {
          healthStatus: () => ({ available: true, authorized: true, status: 'sharingAuthorized' }),
          requestHealthAccess: () => {
            calls.push('requestHealthAccess');
            return Promise.resolve({
              available: true,
              authorized: true,
              status: 'sharingAuthorized',
            });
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
              },
            ]);
          },
          writeHealthWeight: (weightLb: number) => {
            calls.push(`writeHealthWeight:${weightLb}`);
            return Promise.resolve(true);
          },
          writeHealthWorkout: () => {
            calls.push('writeHealthWorkout');
            return Promise.resolve(true);
          },
        },
      },
    });

    expect(HealthBridge.hasHealthKitBridge()).toBe(true);
    expect(HealthBridge.readHealthStatus().authorized).toBe(true);
    const auth = await HealthBridge.requestHealthAuthorization();
    expect(auth.status).toBe('sharingAuthorized');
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
    });
    expect(await HealthBridge.writeHealthWeightLb(177.5)).toBe(true);
    expect(
      await HealthBridge.writeHealthWorkoutSession({
        title: 'Lower Body Strength',
        durationMinutes: 30,
      }),
    ).toBe(true);
    expect(calls).toEqual([
      'requestHealthAccess',
      'readHealthWindow:7',
      'writeHealthWeight:177.5',
      'writeHealthWorkout',
    ]);
  });

  test('normalizes and converts personal goals and weight inputs', () => {
    const saved = HealthBridge.savePersonalGoals({
      ...HealthBridge.DEFAULT_PERSONAL_GOALS,
      targetSessionMinutes: 40,
      dailyStepsGoal: 10_000,
      targetWeightLb: 175,
      weightUnit: 'kg',
    });
    expect(saved.targetSessionMinutes).toBe(40);
    expect(saved.dailyStepsGoal).toBe(10_000);
    expect(HealthBridge.readSavedPersonalGoals().weightUnit).toBe('kg');
    expect(HealthBridge.formatWeight(220.462, 'kg')).toBe('100.0 kg');
    expect(HealthBridge.parseWeightInputToLb('80', 'kg')).toBe(176.4);
  });
});
