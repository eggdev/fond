import type { Config } from 'stylelint';

/** A time literal such as `150ms` or `.2s`. A custom property name never matches. */
const time = /(?<![\w.-])\d*\.?\d+m?s\b/u;

/** Zero to 350 ms, in `s` or `ms`. */
const atMost350ms = /^(?:0?\.(?:[0-2]\d*|3[0-5]?0*)s|0m?s|(?:\d{1,2}|[12]\d{2}|3[0-4]\d|350)ms)$/u;

/**
 * The CSS lint. Each rule enforces one line of
 * docs/principles/compositor-only-motion.md. See
 * docs/contributing/setup/lint-rules.md#css.
 */
export default {
  ignoreFiles: [
    'blueprint/**',
    'fitness/**',
    'nutrition/**',
    'dollars/**',
    'operations/**',
    'app/**',
  ],
  plugins: ['stylelint-high-performance-animation'],
  rules: {
    // Animate the compositor properties. The paint properties in this list
    // are allowed for short hover and focus changes. Layout never animates,
    // and `all` counts as layout.
    'plugin/no-low-performance-animation-properties': [
      true,
      {
        ignoreProperties: ['color', 'background-color', 'border-color', 'fill'],
        message:
          'This animates a layout property, or `all`. Animate `transform`, `opacity` or a short color change, because an animated layout property drops frames. See docs/principles/compositor-only-motion.md.',
      },
    ],
    'declaration-property-value-disallowed-list': [
      {
        // Durations come from the `--speed-*` tokens.
        '/^(?:transition|animation)(?:-duration|-delay)?$/': [time],
      },
      {
        message: (property: string, value: string) =>
          `\`${property}: ${value}\` sets its own time. Use a \`--speed-*\` token, because reduced motion sets every speed token to zero. See docs/principles/compositor-only-motion.md.`,
      },
    ],
    // Drawer motion lasts 500 ms to track the full source drawer gesture.
    // Keep that one source-specific token above the general duration cap.
    // Reduced motion sets it to zero, as it sets every speed token.
    'declaration-property-value-allowed-list': [
      {
        '/^--speed-(?!drawer$)/': [atMost350ms],
        '--speed-drawer': [/^500ms$/u, /^0m?s$/u],
      },
      {
        message: (property: string, value: string) =>
          `\`${property}: ${value}\` is too slow. Keep a speed token at 350 ms or less, and \`--speed-drawer\` at 500 ms, because slower motion makes each action wait. See docs/principles/compositor-only-motion.md.`,
      },
    ],
  },
} satisfies Config;
