import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import { formatHex8, parse } from 'culori';

const palette: Readonly<globalThis.Record<string, string>> = NativeTokens.nativeTokens.dark;
const camel = (name: string) =>
  name.replaceAll(/-([a-z\d])/gu, (_, letter: string) => letter.toUpperCase());

/**
 * A block's data color as the hex that Fabric reads. A role read such as
 * `var(--data-1-fill)` takes its palette value, and a CSS color that Fabric
 * does not parse, such as the `oklch()` that block data still writes, becomes
 * its hex. The block-colors map already holds palette hex values.
 */
export function nativeColor(css: string): string {
  const role = /^var\(--([\w-]+)\)$/u.exec(css.trim())?.[1];
  const value = role === undefined ? css : (palette[camel(role)] ?? css);
  const parsed = parse(value);
  return parsed === undefined ? value : formatHex8(parsed);
}
