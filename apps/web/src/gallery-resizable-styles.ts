import * as stylex from '@stylexjs/stylex';

// The Tailwind classes of the original resizable demo as StyleX.

export const demo = stylex.create({
  /** `flex flex-col gap-8`. */
  stack: { display: 'flex', flexDirection: 'column', gap: 32 },
  /** `flex flex-col gap-2`. */
  column: { display: 'flex', flexDirection: 'column', gap: 8 },
  /** `flex flex-wrap gap-2`. */
  actions: { display: 'flex', flexWrap: 'wrap', gap: 8 },
  /** `rounded-lg border`. */
  framed: {
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--line)',
    borderRadius: 'var(--radius-control)',
  },
  /** `min-h-[200px] max-w-md`. */
  tall: { minHeight: 200, maxWidth: 448 },
  /** `h-24`: the library's inline `height: 100%` wins over it on a group. */
  short: { height: 96 },
  /** `flex h-full items-center justify-center p-6`. */
  label: {
    display: 'flex',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  /** `font-semibold`. */
  strong: { fontWeight: 600 },
  /** `flex h-full items-center justify-center text-sm`. */
  small: {
    display: 'flex',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    fontSize: 14,
    lineHeight: '20px',
  },
  /** `text-sm text-muted-foreground`. */
  note: { margin: 0, fontSize: 14, lineHeight: '20px', color: 'var(--fg-muted)' },
  /** `text-muted-foreground`, with `small` on the hidden group's placeholder. */
  muted: { color: 'var(--fg-muted)' },
  /** `w-fit`. */
  fit: { width: 'fit-content' },
});
