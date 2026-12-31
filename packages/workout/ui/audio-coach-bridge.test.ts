import { expect, test } from 'bun:test';

import * as AudioCoachBridge from '@repo/workout/ui/audio-coach-bridge';

test('AudioCoachBridge delegates speech, countdown/transition/complete beeps, and stop to FondNative', () => {
  const prevExpo: unknown = Reflect.get(globalThis, 'expo');
  const spoken: { text: string; interrupt: boolean }[] = [];
  const beeps: string[] = [];
  let stops = 0;

  try {
    Reflect.set(globalThis, 'expo', {
      modules: {
        FondNative: {
          speakCoachCue: (text: string, interrupt: boolean) => {
            spoken.push({ text, interrupt });
            return true;
          },
          playCoachBeep: (kind: string) => {
            beeps.push(kind);
            return true;
          },
          stopCoachAudio: () => {
            stops += 1;
            return true;
          },
        },
      },
    });

    AudioCoachBridge.dispatchCoachAudioCues([
      { kind: 'countdown', stepId: 's1', text: '3', atSecond: 27 },
    ]);
    expect(beeps).toEqual(['countdown']);
    expect(spoken).toHaveLength(0);

    AudioCoachBridge.dispatchCoachAudioCues(
      [{ kind: 'intro', stepId: 's2', text: 'Lizard Pose, 35 seconds.', atSecond: 0 }],
      { stepTransitioned: true },
    );
    expect(beeps).toEqual(['countdown', 'transition']);
    expect(spoken).toEqual([{ text: 'Lizard Pose, 35 seconds.', interrupt: true }]);

    AudioCoachBridge.dispatchCoachAudioCues(
      [{ kind: 'complete', stepId: 'session-complete', text: 'Workout complete.' }],
      { stepTransitioned: true, completed: true },
    );
    expect(beeps).toEqual(['countdown', 'transition', 'complete']);
    expect(spoken.at(-1)).toEqual({ text: 'Workout complete.', interrupt: true });

    expect(AudioCoachBridge.stopCoachAudio()).toBe(true);
    expect(stops).toBe(1);
  } finally {
    if (prevExpo === undefined) {
      Reflect.deleteProperty(globalThis, 'expo');
    } else {
      Reflect.set(globalThis, 'expo', prevExpo);
    }
  }
});

test('AudioCoachBridge persists voice coach preference via native storage', () => {
  const prevExpo: unknown = Reflect.get(globalThis, 'expo');
  const store = new Map<string, string>();
  try {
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
    expect(AudioCoachBridge.readVoiceCoachEnabled()).toBe(true);
    AudioCoachBridge.saveVoiceCoachEnabled(false);
    expect(AudioCoachBridge.readVoiceCoachEnabled()).toBe(false);
    AudioCoachBridge.saveVoiceCoachEnabled(true);
    expect(AudioCoachBridge.readVoiceCoachEnabled()).toBe(true);
  } finally {
    if (prevExpo === undefined) {
      Reflect.deleteProperty(globalThis, 'expo');
    } else {
      Reflect.set(globalThis, 'expo', prevExpo);
    }
  }
});
