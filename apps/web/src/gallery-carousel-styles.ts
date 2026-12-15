import * as stylex from '@stylexjs/stylex';

// The Tailwind classes of the original carousel demo as StyleX.

export const demo = stylex.create({
  /** `flex flex-col gap-12`. */
  stack: { display: 'flex', flexDirection: 'column', gap: 48 },
  /** `mx-auto w-full max-w-xs`. */
  frame: { marginInline: 'auto', width: '100%', maxWidth: 320 },
  /** `flex flex-col gap-3`, added to the frame. */
  column: { display: 'flex', flexDirection: 'column', gap: 12 },
  /** `flex gap-2`. */
  row: { display: 'flex', gap: 8 },
  /** `text-sm text-muted-foreground`. */
  note: { margin: 0, fontSize: 14, lineHeight: '20px', color: 'var(--fg-muted)' },
  /** `p-1`. */
  slide: { padding: 4 },
  /** `p-6`, over the card content's own padding. */
  cardBody: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 24,
  },
  /** `h-20`. */
  short: { height: 80 },
  /** `aspect-square`. */
  square: { aspectRatio: '1 / 1' },
  /** `text-4xl font-semibold`. */
  letter: { fontSize: 36, lineHeight: '40px', fontWeight: 600 },
  /** `flex h-full items-center justify-center rounded-lg border border-border text-2xl font-semibold`. */
  tile: {
    display: 'flex',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--line)',
    borderRadius: 8,
    fontSize: 24,
    lineHeight: '32px',
    fontWeight: 600,
  },
});
