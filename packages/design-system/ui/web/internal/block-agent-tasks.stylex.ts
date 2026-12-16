import { color, font, radius, size, space, weight } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

/** What only the web draws for the background tasks block: hover, the focus ring, resizing, motion. */
export const blockAgentTasksWeb = stylex.create({
  draft: {
    resize: 'none',
    boxShadow: { default: 'none', ':focus-visible': 'var(--shadow-field-focus)' },
  },
  toggle: {
    cursor: 'pointer',
    outlineStyle: 'none',
    color: {
      default: color.fgMuted,
      ':hover': { default: null, '@media (hover: hover)': color.fg },
    },
    boxShadow: { default: null, ':focus-visible': 'var(--shadow-ring)' },
    transitionProperty: 'color, box-shadow',
    transitionDuration: 'var(--speed-quick)',
  },
  /** Steps not reached yet are the muted ink at 60%, a share native cannot hold. */
  stepTodo: { color: 'color-mix(in oklab, var(--fg-muted) 60%, transparent)' },
  /** A menu button that holds a repository, a branch or a model. */
  chip: {
    display: 'inline-flex',
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[2],
    height: space[9],
    paddingInline: space[3],
    borderRadius: radius.control,
    borderWidth: size.hairline,
    borderStyle: 'solid',
    borderColor: color.line,
    color: color.fg,
    fontSize: 'calc(var(--spacing) * 3.5)',
    lineHeight: space[5],
    fontWeight: weight.semibold,
    cursor: 'pointer',
    outlineStyle: 'none',
    backgroundColor: {
      default: 'transparent',
      ':hover': { default: null, '@media (hover: hover)': color.press },
      ':is([data-state="open"])': color.press,
    },
    boxShadow: { default: null, ':focus-visible': 'var(--shadow-ring)' },
    transitionProperty: 'background-color, box-shadow',
    transitionDuration: 'var(--speed-quick)',
  },
  kbd: {
    display: 'inline-flex',
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[1],
    height: space[6],
    paddingInline: 'calc(var(--spacing) * 1.5)',
    borderRadius: 'calc(var(--spacing) * 1.6)',
    borderWidth: size.hairline,
    borderStyle: 'solid',
    borderColor: color.line,
    backgroundColor: color.bg,
    fontFamily: font.mono,
    fontSize: 'calc(var(--spacing) * 2.75)',
    lineHeight: 'calc(var(--spacing) * 4.125)',
    color: color.fgMuted,
  },
  menuRepo: { width: 'calc(var(--spacing) * 56)' },
  menuBranch: { width: 'calc(var(--spacing) * 44)' },
  menuModel: { width: 'calc(var(--spacing) * 48)' },
  noWrap: { whiteSpace: 'nowrap' },
});
