/** The Clutch version written into a fresh installation. */
export const pinFile = 'mise.toml';

const pinLine = /^"github:eggdev\/clutch"\s*=\s*\{.*\}[ \t]*$/mu;
const versionValue = /version\s*=\s*"[^"]*"/u;

/** `text` with the clutch tool's version set to `version`, and every other byte unchanged. Null without a pin line. */
export function setPin(text: string, version: string): string | null {
  const line = pinLine.exec(text);
  if (!line || !versionValue.test(line[0])) {
    return null;
  }
  const next = line[0].replace(versionValue, `version = "${version}"`);
  return text.slice(0, line.index) + next + text.slice(line.index + line[0].length);
}
