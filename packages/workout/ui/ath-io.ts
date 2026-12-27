import { Context } from 'effect';
import type { Effect } from 'effect';

export type AthCoreValidation = {
  readonly valid: boolean;
  readonly checkedByWasm: boolean;
  readonly issues: ReadonlyArray<string>;
};

export type PickedAthFile = {
  readonly name: string;
  readonly bytes: Uint8Array;
};

export class AthPackageIo extends Context.Service<
  AthPackageIo,
  {
    readonly canPickFile: boolean;
    readonly validateWithWasm: (athleteJsonText: string) => Effect.Effect<AthCoreValidation>;
    readonly saveExportPackage: (input: {
      readonly zipFileName: string;
      readonly zipBytes: Uint8Array;
      readonly bundleJsonText: string;
    }) => Effect.Effect<'downloaded' | 'shared' | 'copied'>;
    readonly pickImportFile: () => Effect.Effect<PickedAthFile | null>;
  }
>()('workout/AthPackageIo') {}

type WasmExports = {
  readonly memory: { readonly buffer: ArrayBuffer };
  readonly ath_alloc: (length: number) => number;
  readonly ath_call: (pointer: number, length: number) => bigint;
  readonly ath_free: (pointer: number, length: number) => void;
};

export type WasmCoreRunner = (athleteJsonText: string) => AthCoreValidation;

function isRecord(value: unknown): value is globalThis.Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isWasmExports(value: unknown): value is WasmExports {
  if (!isRecord(value)) {
    return false;
  }
  const mem = value['memory'];
  return (
    typeof value['ath_alloc'] === 'function' &&
    typeof value['ath_call'] === 'function' &&
    typeof value['ath_free'] === 'function' &&
    isRecord(mem) &&
    mem['buffer'] instanceof ArrayBuffer
  );
}

function formatWasmIssues(rawIssues: unknown): string[] {
  if (!globalThis.Array.isArray(rawIssues)) {
    return ['The Athletic Standard core rejected this package.'];
  }
  const out: string[] = [];
  for (const item of rawIssues) {
    if (!isRecord(item)) {
      continue;
    }
    const rawPath = item['path'];
    const pathLabel =
      globalThis.Array.isArray(rawPath) && rawPath.length > 0
        ? `${rawPath.map(String).join('.')}: `
        : '';
    const msg = typeof item['message'] === 'string' ? item['message'] : 'Invalid value';
    out.push(`${pathLabel}${msg}`);
  }
  return out.length > 0 ? out : ['The Athletic Standard core rejected this package.'];
}

/** Instantiates `athleticstandard_core.wasm` bytes using standard WebAssembly ABI (`ath_alloc`, `ath_call`, `ath_free`). */
export async function instantiateAthWasmRunner(
  wasmBytes: Uint8Array,
): Promise<WasmCoreRunner | null> {
  const wasmGlobal: unknown = Reflect.get(globalThis, 'WebAssembly');
  if (!isRecord(wasmGlobal) || typeof wasmGlobal['instantiate'] !== 'function') {
    return null;
  }
  try {
    const instantiated: unknown = await Promise.resolve(
      Reflect.apply(wasmGlobal['instantiate'], wasmGlobal, [wasmBytes, {}]),
    );
    if (!isRecord(instantiated) || !isRecord(instantiated['instance'])) {
      return null;
    }
    const rawExports = instantiated['instance']['exports'];
    if (!isWasmExports(rawExports)) {
      return null;
    }
    const encoder = new TextEncoder();
    const decoder = new TextDecoder();

    return (athleteJsonText: string): AthCoreValidation => {
      const requestBytes = encoder.encode(
        JSON.stringify({
          op: 'model.validate',
          schema: 'AthleticStandardPackage',
          json_text: athleteJsonText,
        }),
      );
      const pointer = rawExports.ath_alloc(requestBytes.length);
      new Uint8Array(rawExports.memory.buffer, pointer, requestBytes.length).set(requestBytes);
      const packed = rawExports.ath_call(pointer, requestBytes.length);
      const address = Number(packed >> 32n);
      const length = Number(packed & 4_294_967_295n);
      const answerText = decoder.decode(new Uint8Array(rawExports.memory.buffer, address, length));
      rawExports.ath_free(address, length);

      const parsed: unknown = JSON.parse(answerText);
      if (!isRecord(parsed) || parsed['ok'] !== true || !isRecord(parsed['result'])) {
        const errText =
          isRecord(parsed) && typeof parsed['error'] === 'string'
            ? parsed['error']
            : 'Athletic Standard core call failed.';
        return { valid: false, checkedByWasm: true, issues: [errText] };
      }
      const valid = parsed['result']['valid'] === true;
      return {
        valid,
        checkedByWasm: true,
        issues: valid ? [] : formatWasmIssues(parsed['result']['issues']),
      };
    };
  } catch {
    return null;
  }
}
