import * as BikeTelemetry from '@repo/workout/types/bike-telemetry';
import type { PelotonSensorReading, PelotonSensorStatus } from '@repo/workout/types/bike-telemetry';

function isRecord(value: unknown): value is globalThis.Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function getFondNativeModule(): globalThis.Record<string, unknown> | undefined {
  const expo: unknown = Reflect.get(globalThis, 'expo');
  if (!isRecord(expo)) {
    return undefined;
  }
  const { modules } = expo;
  if (!isRecord(modules)) {
    return undefined;
  }
  const { FondNative: fondNative } = modules;
  return isRecord(fondNative) ? fondNative : undefined;
}

function finiteNumber(value: unknown, fallback = 0): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

function normalizeSensorStatus(raw: unknown): PelotonSensorStatus {
  if (
    raw === 'connecting' ||
    raw === 'needs_permission' ||
    raw === 'connected' ||
    raw === 'disconnected'
  ) {
    return raw;
  }
  return 'unavailable';
}

export function normalizePelotonReading(raw: unknown): PelotonSensorReading {
  if (!isRecord(raw)) {
    return BikeTelemetry.UNAVAILABLE_PELOTON_READING;
  }
  const source =
    typeof raw['source'] === 'string' && raw['source'].length > 0 ? raw['source'] : null;
  const error = typeof raw['error'] === 'string' && raw['error'].length > 0 ? raw['error'] : null;
  return {
    available: raw['available'] === true,
    status: normalizeSensorStatus(raw['status']),
    source,
    cadenceRpm: Math.max(0, Math.min(250, Math.round(finiteNumber(raw['cadenceRpm'])))),
    resistance: Math.max(0, Math.min(100, Math.round(finiteNumber(raw['resistance'])))),
    outputWatts: Math.max(0, Math.min(2500, Math.round(finiteNumber(raw['outputWatts'])))),
    speedMph: Math.max(0, Math.round(finiteNumber(raw['speedMph']) * 10) / 10),
    updatedAtMs: Math.max(0, Math.round(finiteNumber(raw['updatedAtMs']))),
    framesReceived: Math.max(0, Math.round(finiteNumber(raw['framesReceived']))),
    permissionNeeded: raw['permissionNeeded'] === true,
    error,
  };
}

/** True when running inside Android/native with the FondNative Peloton sensor bridge loaded. */
export function hasPelotonSensorBridge(): boolean {
  const nativeMod = getFondNativeModule();
  return typeof nativeMod?.['readPelotonMetrics'] === 'function';
}

export function readPelotonSensorStatus(): PelotonSensorReading {
  try {
    const nativeMod = getFondNativeModule();
    const fn = nativeMod?.['pelotonSensorStatus'];
    if (typeof fn !== 'function') {
      return BikeTelemetry.UNAVAILABLE_PELOTON_READING;
    }
    return normalizePelotonReading(Reflect.apply(fn, nativeMod, []));
  } catch {
    return BikeTelemetry.UNAVAILABLE_PELOTON_READING;
  }
}

export function startPelotonSensors(): PelotonSensorReading {
  try {
    const nativeMod = getFondNativeModule();
    const fn = nativeMod?.['startPelotonSensors'];
    if (typeof fn !== 'function') {
      return BikeTelemetry.UNAVAILABLE_PELOTON_READING;
    }
    return normalizePelotonReading(Reflect.apply(fn, nativeMod, []));
  } catch {
    return BikeTelemetry.UNAVAILABLE_PELOTON_READING;
  }
}

export function stopPelotonSensors(): boolean {
  try {
    const nativeMod = getFondNativeModule();
    const fn = nativeMod?.['stopPelotonSensors'];
    if (typeof fn !== 'function') {
      return false;
    }
    return Reflect.apply(fn, nativeMod, []) === true;
  } catch {
    return false;
  }
}

export function requestPelotonUsbPermission(): PelotonSensorReading {
  try {
    const nativeMod = getFondNativeModule();
    const fn = nativeMod?.['requestPelotonUsbPermission'];
    if (typeof fn !== 'function') {
      return BikeTelemetry.UNAVAILABLE_PELOTON_READING;
    }
    return normalizePelotonReading(Reflect.apply(fn, nativeMod, []));
  } catch {
    return BikeTelemetry.UNAVAILABLE_PELOTON_READING;
  }
}

export function readPelotonMetrics(): PelotonSensorReading {
  try {
    const nativeMod = getFondNativeModule();
    const fn = nativeMod?.['readPelotonMetrics'];
    if (typeof fn !== 'function') {
      return BikeTelemetry.UNAVAILABLE_PELOTON_READING;
    }
    return normalizePelotonReading(Reflect.apply(fn, nativeMod, []));
  } catch {
    return BikeTelemetry.UNAVAILABLE_PELOTON_READING;
  }
}
