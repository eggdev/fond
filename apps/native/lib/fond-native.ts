export type WindowInsets = {
  readonly top: number;
  readonly bottom: number;
  readonly left: number;
  readonly right: number;
};

export type WindowSize = {
  readonly width: number;
  readonly height: number;
};

export type HapticKind =
  | 'light'
  | 'medium'
  | 'heavy'
  | 'selection'
  | 'success'
  | 'warning'
  | 'error';

const zeroInsets: WindowInsets = { top: 0, bottom: 0, left: 0, right: 0 };
const zeroSize: WindowSize = { width: 0, height: 0 };

function isRecord(value: unknown): value is globalThis.Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function getExpoObject(): globalThis.Record<string, unknown> | undefined {
  const raw: unknown = Reflect.get(globalThis, 'expo');
  return isRecord(raw) ? raw : undefined;
}

function getFondNativeModule(): globalThis.Record<string, unknown> | undefined {
  const modules = getExpoObject()?.['modules'];
  if (!isRecord(modules)) {
    return undefined;
  }
  const fondNative = modules['FondNative'];
  return isRecord(fondNative) ? fondNative : undefined;
}

function finiteNonNegative(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : 0;
}

/** Reports whether the native iOS Liquid Glass `TabBarView` is linked in the running binary. */
export function hasFondNativeTabBar(): boolean {
  try {
    const expo = getExpoObject();
    const getViewConfig = expo?.['getViewConfig'];
    if (typeof getViewConfig !== 'function') {
      return false;
    }
    const config: unknown =
      Reflect.apply(getViewConfig, expo, ['FondNative', 'TabBarView']) ??
      Reflect.apply(getViewConfig, expo, ['FondNative']);
    return config !== null && config !== undefined;
  } catch {
    return false;
  }
}

/** Reads key-window safe-area insets from `FondNative`, falling back to zeros outside native iOS. */
export function readWindowInsets(): WindowInsets {
  try {
    const fondNative = getFondNativeModule();
    const insetsFn = fondNative?.['insets'];
    if (typeof insetsFn !== 'function') {
      return zeroInsets;
    }
    const raw: unknown = Reflect.apply(insetsFn, fondNative, []);
    if (!isRecord(raw)) {
      return zeroInsets;
    }
    return {
      top: finiteNonNegative(raw['top']),
      bottom: finiteNonNegative(raw['bottom']),
      left: finiteNonNegative(raw['left']),
      right: finiteNonNegative(raw['right']),
    };
  } catch {
    return zeroInsets;
  }
}

/** Reads key-window dimensions from `FondNative`, falling back to zeros outside native iOS. */
export function readWindowSize(): WindowSize {
  try {
    const fondNative = getFondNativeModule();
    const windowSizeFn = fondNative?.['windowSize'];
    if (typeof windowSizeFn !== 'function') {
      return zeroSize;
    }
    const raw: unknown = Reflect.apply(windowSizeFn, fondNative, []);
    if (!isRecord(raw)) {
      return zeroSize;
    }
    return {
      width: finiteNonNegative(raw['width']),
      height: finiteNonNegative(raw['height']),
    };
  } catch {
    return zeroSize;
  }
}

/** Triggers a native iOS haptic feedback pulse when `FondNative` is available. */
export function playHaptic(kind: HapticKind): void {
  try {
    const fondNative = getFondNativeModule();
    const hapticFn = fondNative?.['haptic'];
    if (typeof hapticFn === 'function') {
      Reflect.apply(hapticFn, fondNative, [kind]);
    }
  } catch {
    // Ignore haptic failures outside native iOS runtimes.
  }
}
