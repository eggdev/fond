import { color, radius, size, text, weight } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

const reduced = '@media (prefers-reduced-motion: reduce)';
const hover = '@media (hover: hover)';

/** What only the web draws for the builder: hover, the focus ring, the file chooser, scrolling and the off track. */
export const blockAgentBuilderWeb = stylex.create({
  title: { letterSpacing: '-0.01em' },
  scroll: { overflowY: 'auto' },
  /** The newest message sits at the bottom and the thread grows upward from it. */
  messages: { overflowY: 'auto', flexDirection: 'column-reverse' },
  noResize: { resize: 'none' },
  noShadow: {
    boxShadow: { default: 'none', ':focus-visible': 'var(--shadow-field-focus)' },
  },
  clip: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
  tabular: { fontVariantNumeric: 'tabular-nums' },
  /** An unchecked switch reads on the card as the muted text at 35%. */
  trackOff: {
    backgroundColor: {
      default: null,
      ':is([data-state="unchecked"])': 'color-mix(in oklab, var(--fg-muted) 35%, transparent)',
    },
  },
  /** The model menu's button: a field that opens a list. */
  modelTrigger: {
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: 'calc(var(--spacing) * 48)',
    height: 'calc(var(--spacing) * 10)',
    paddingInline: 'calc(var(--spacing) * 3)',
    borderRadius: radius.control,
    borderWidth: size.hairline,
    borderStyle: 'solid',
    borderColor: color.line,
    color: color.fg,
    fontSize: text.label,
    lineHeight: 'calc(var(--spacing) * 5.625)',
    cursor: 'pointer',
    outlineStyle: 'none',
    backgroundColor: {
      default: 'color-mix(in oklab, var(--bg) 50%, transparent)',
      ':hover': { default: null, [hover]: 'var(--press)' },
      ':is([data-state="open"])': 'var(--press)',
    },
    boxShadow: { default: null, ':focus-visible': 'var(--shadow-ring)' },
    transitionProperty: { default: 'background-color, box-shadow', [reduced]: 'none' },
    transitionDuration: 'var(--speed-quick)',
  },
  menu: { width: 'calc(var(--spacing) * 64)' },
  /** The label that wraps the hidden file input is a button: it shows the ring while the input has focus. */
  fileLabel: {
    position: 'relative',
    cursor: 'pointer',
    fontWeight: weight.semibold,
    boxShadow: { default: null, ':has(:focus-visible)': 'var(--shadow-ring)' },
  },
});
