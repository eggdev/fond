import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

import { parse } from 'yaml';

/**
 * The appearance modes that `snap` captures: the color schemes a user of the
 * product can see. `screens.modes` in `clutch.yaml` names them. Without the
 * key, the design system's theme decides: a theme with a dark palette of its
 * own, in a `.dark` block or a `prefers-color-scheme: dark` query, has both
 * modes. A theme with one palette looks the same in both, so it has one mode,
 * the one its `--bg` reads as. Its other shots would only copy these. See
 * docs/contributing/setup/verification.md#screenshots.
 */

const schemes = ['light', 'dark'] as const;
export type Scheme = (typeof schemes)[number];

/** The theme whose palettes decide the modes when `clutch.yaml` names none. */
export const themeFile = 'packages/design-system/ui/theme.css';

/** `screens.modes` in the text of a clutch.yaml, or undefined when it is not set. A bad value throws. */
export function configuredModes(yaml: string): Scheme[] | undefined {
  const parsed = (yaml.trim() ? parse(yaml) : null) as { screens?: { modes?: unknown } } | null;
  const modes = parsed?.screens?.modes;
  if (modes === undefined) {
    return undefined;
  }
  const valid =
    Array.isArray(modes) &&
    modes.length > 0 &&
    new Set(modes).size === modes.length &&
    modes.every((mode) => schemes.includes(mode));
  if (!valid) {
    throw new Error(
      `screens.modes in clutch.yaml is ${JSON.stringify(modes)}. List light, dark or both, once each.`,
    );
  }
  return schemes.filter((scheme) => modes.includes(scheme));
}

/** The relative luminance of a hex color, from 0 (black) to 1 (white), or undefined for another notation. */
function hexLuminance(color: string) {
  const hex = /^#([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/iu.exec(color)?.[1] ?? '';
  const digits = hex.length <= 4 ? [...hex].map((digit) => digit + digit) : hex.match(/../gu);
  // sRGB to linear light. A byte of 10 or less is the linear segment of the curve.
  const [red = 0, green = 0, blue = 0] = (digits ?? []).map((pair) => {
    const byte = Number.parseInt(pair, 16);
    return byte <= 10 ? byte / 255 / 12.92 : ((byte / 255 + 0.055) / 1.055) ** 2.4;
  });
  return hex ? 0.2126 * red + 0.7152 * green + 0.0722 * blue : undefined;
}

/** Whether a background color reads as dark: a hex color under mid-gray, or an `oklch()` lightness under half. */
function readsDark(color: string) {
  const luminance = hexLuminance(color);
  if (luminance !== undefined) {
    return luminance < 0.18;
  }
  const lightness = /^oklch\(\s*([\d.]+)(%?)/iu.exec(color);
  if (lightness?.[1]) {
    return Number(lightness[1]) / (lightness[2] ? 100 : 1) < 0.5;
  }
  return false;
}

/** The modes of a theme stylesheet: both with a dark palette, else the one its `--bg` reads as. */
export function themeModes(css: string): Scheme[] {
  const rules = css.replaceAll(/\/\*[\s\S]*?\*\//gu, '');
  const darkPalette =
    /(?:^|[\s,}>])(?::root)?\.dark\s*[,{]/u.test(rules) ||
    /@media[^{]*prefers-color-scheme\s*:\s*dark/u.test(rules);
  if (darkPalette) {
    return [...schemes];
  }
  const background = /--bg\s*:\s*([^;]+);/u.exec(rules)?.[1]?.trim() ?? '';
  return [readsDark(background) ? 'dark' : 'light'];
}

/** The modes of the project at `root`: `screens.modes`, else the theme's, else both when there is no theme. */
export function appearanceModes(root: string): Scheme[] {
  const yaml = path.join(root, 'clutch.yaml');
  const configured = existsSync(yaml) ? configuredModes(readFileSync(yaml, 'utf-8')) : undefined;
  if (configured) {
    return configured;
  }
  const theme = path.join(root, themeFile);
  return existsSync(theme) ? themeModes(readFileSync(theme, 'utf-8')) : [...schemes];
}
