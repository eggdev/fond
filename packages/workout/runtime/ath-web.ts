import * as AthIo from '@repo/workout/ui/ath-io';
import type { AthCoreValidation, PickedAthFile, WasmCoreRunner } from '@repo/workout/ui/ath-io';
import { Effect, Layer } from 'effect';

let cachedRunner: Promise<WasmCoreRunner | null> | null = null;

function isRecord(value: unknown): value is globalThis.Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function loadBrowserWasmRunner(): Promise<WasmCoreRunner | null> {
  if (cachedRunner !== null) {
    return cachedRunner;
  }
  cachedRunner = (async () => {
    try {
      const wasmUrl = new URL(
        '../../../node_modules/athleticstandard/core/athleticstandard_core.wasm',
        import.meta.url,
      ).href;
      const response = await fetch(wasmUrl);
      if (!response.ok) {
        return null;
      }
      const bytes = new Uint8Array(await response.arrayBuffer());
      return await AthIo.instantiateAthWasmRunner(bytes);
    } catch {
      return null;
    }
  })();
  return cachedRunner;
}

async function validateInBrowser(athleteJsonText: string): Promise<AthCoreValidation> {
  const runner = await loadBrowserWasmRunner();
  if (runner === null) {
    return { valid: true, checkedByWasm: false, issues: [] };
  }
  return runner(athleteJsonText);
}

async function downloadOrCopyWebPackage(input: {
  readonly zipFileName: string;
  readonly zipBytes: Uint8Array;
  readonly bundleJsonText: string;
}): Promise<'downloaded' | 'copied'> {
  if (typeof document !== 'undefined' && typeof URL !== 'undefined') {
    const copy = new Uint8Array(input.zipBytes.length);
    copy.set(input.zipBytes);
    const blob = new Blob([copy.buffer], { type: 'application/zip' });
    const objectUrl = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = objectUrl;
    anchor.download = input.zipFileName;
    anchor.style.display = 'none';
    document.body.append(anchor);
    anchor.click();
    anchor.remove();
    globalThis.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
    return 'downloaded';
  }
  if (typeof navigator !== 'undefined' && navigator.clipboard) {
    await navigator.clipboard.writeText(input.bundleJsonText);
  }
  return 'copied';
}

async function pickWebFile(): Promise<PickedAthFile | null> {
  const picker: unknown = Reflect.get(globalThis, 'showOpenFilePicker');
  if (typeof picker !== 'function') {
    return null;
  }
  try {
    const handles: unknown = await Promise.resolve(
      Reflect.apply(picker, globalThis, [
        {
          multiple: false,
          types: [
            {
              description: 'Athletic Standard package',
              accept: {
                'application/json': ['.json'],
                'application/zip': ['.zip'],
              },
            },
          ],
        },
      ]),
    );
    if (!globalThis.Array.isArray(handles) || !isRecord(handles[0])) {
      return null;
    }
    const [handle] = handles;
    if (!isRecord(handle) || typeof handle['getFile'] !== 'function') {
      return null;
    }
    const rawFile: unknown = await Promise.resolve(Reflect.apply(handle['getFile'], handle, []));
    if (!isRecord(rawFile) || typeof rawFile['arrayBuffer'] !== 'function') {
      return null;
    }
    const buf: unknown = await Promise.resolve(Reflect.apply(rawFile['arrayBuffer'], rawFile, []));
    if (!(buf instanceof ArrayBuffer)) {
      return null;
    }
    const name = typeof rawFile['name'] === 'string' ? rawFile['name'] : 'athlete.ath.json';
    return { name, bytes: new Uint8Array(buf) };
  } catch {
    return null;
  }
}

export const AthPackageIoWeb = Layer.succeed(AthIo.AthPackageIo)({
  canPickFile: typeof Reflect.get(globalThis, 'showOpenFilePicker') === 'function',
  validateWithWasm: (athleteJsonText) => Effect.promise(() => validateInBrowser(athleteJsonText)),
  saveExportPackage: (input) => Effect.promise(() => downloadOrCopyWebPackage(input)),
  pickImportFile: () => Effect.promise(() => pickWebFile()),
});
