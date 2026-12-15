import * as stylex from '@stylexjs/stylex';

export const selectGallery = stylex.create({
  fixture: { display: 'flex', height: 420, flexDirection: 'column', gap: 32 },
  row: { display: 'flex', alignItems: 'flex-start', gap: 32 },
  summaryRow: { display: 'flex', alignItems: 'center', gap: 16 },
  combo: { display: 'flex', height: 360, gap: 32 },
  compact: { display: 'flex', width: 360, maxWidth: '100%', flexDirection: 'column', gap: 16 },
  caption: { fontSize: 14, lineHeight: '20px', color: 'var(--fg-muted)' },
  fruit: { width: 180 },
  priority: { width: 140 },
  locked: { width: 160 },
});
