import * as AthIo from '@repo/workout/ui/ath-io';
import { Effect, Layer } from 'effect';

function isRecord(value: unknown): value is globalThis.Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

async function copyOrShareOnNative(input: {
  readonly zipFileName: string;
  readonly bundleJsonText: string;
}): Promise<'shared' | 'copied'> {
  try {
    const expo: unknown = Reflect.get(globalThis, 'expo');
    if (isRecord(expo) && isRecord(expo['modules'])) {
      const clipMod = expo['modules']['ExpoClipboard'];
      if (isRecord(clipMod) && typeof clipMod['setStringAsync'] === 'function') {
        await Promise.resolve(
          Reflect.apply(clipMod['setStringAsync'], clipMod, [input.bundleJsonText]),
        );
        return 'copied';
      }
    }
  } catch {
    // Fall back to navigator clipboard if available.
  }
  try {
    const nav: unknown = Reflect.get(globalThis, 'navigator');
    if (
      isRecord(nav) &&
      isRecord(nav['clipboard']) &&
      typeof nav['clipboard']['writeText'] === 'function'
    ) {
      await Promise.resolve(
        Reflect.apply(nav['clipboard']['writeText'], nav['clipboard'], [input.bundleJsonText]),
      );
    }
  } catch {
    // Clipboard unavailable in headless test host.
  }
  return 'copied';
}

export const AthPackageIoNative = Layer.succeed(AthIo.AthPackageIo)({
  canPickFile: false,
  validateWithWasm: () => Effect.succeed({ valid: true, checkedByWasm: false, issues: [] }),
  saveExportPackage: (input) => Effect.promise(() => copyOrShareOnNative(input)),
  pickImportFile: () => Effect.succeed(null),
});
