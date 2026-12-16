import * as AdvancedLineOverlayOptions from '@repo/design-system/ui/advanced-line-overlay-options';

/** Dark Linear chart palette with WCAG AA contrast on dark surfaces. */
export const overlayPalette = {
  primary: '#5e6ad2',
  secondary: '#26b5ce',
  tertiary: '#8b5cf6',
  warm: '#f2994a',
} as const;

export type DataChangeKey = 'base' | 'shuffle' | 'rescale' | 'longer';

export const dataChangeButtons: ReadonlyArray<readonly [DataChangeKey, string]> = [
  ['base', 'Base'],
  ['shuffle', 'Shuffle'],
  ['rescale', 'Rescale'],
  ['longer', 'Longer'],
];

const makeSeries = (count: number, base: number, amp: number, drift: number, phase: number) =>
  globalThis.Array.from({ length: count }, (_, i) => ({
    date: new Date(2025, 0, 1 + i),
    value: Math.round(base + Math.sin(i * 0.6 + phase) * amp + i * drift),
  }));

export const dataChangeDatasets: Readonly<
  globalThis.Record<DataChangeKey, ReadonlyArray<Readonly<globalThis.Record<string, unknown>>>>
> = {
  base: makeSeries(24, 900, 220, 14, 0),
  shuffle: makeSeries(24, 900, 260, 10, 2),
  rescale: makeSeries(24, 90_000, 22_000, 1400, 1),
  longer: makeSeries(40, 900, 220, 14, 0),
};

export const areaValueLabelsData = globalThis.Array.from({ length: 24 }, (_, i) => ({
  date: new Date(2025, 0, 1 + i),
  visitors: Math.round(9000 + Math.sin(i * 0.6) * 2200 + i * 140),
  signups: Math.round(4200 + Math.cos(i * 0.5) * 1200 + i * 90),
}));

export const brushDemoData = globalThis.Array.from({ length: 90 }, (_, i) => ({
  date: new Date(2025, 0, 1 + i),
  value: Math.round(1000 + Math.sin(i * 0.25) * 260 + Math.cos(i * 0.07) * 180 + i * 6),
}));

/** Initial brush selection matching Jan 21 to Feb 25 (indices 20..55 in 90-day 2025 series). */
export const brushInitialRange = { startIndex: 20, endIndex: 55 } as const;

const backdropRows = (scale: number, phase: number) =>
  globalThis.Array.from({ length: 28 }, (_, i) => ({
    date: new Date(2025, 0, 1 + i),
    value: Math.round((600 + Math.sin(i * 0.45 + phase) * 260 + i * 12) * scale),
  }));

export const lineBackdropDatasets = [backdropRows(1, 0), backdropRows(1.9, 1.7)] as const;

export const lineBackgroundData = globalThis.Array.from({ length: 24 }, (_, i) => ({
  date: new Date(2025, 0, 1 + i),
  revenue: Math.round(900 + Math.sin(i * 0.6) * 220 + i * 14),
}));

const bandRows = (scale: number, phase: number) =>
  globalThis.Array.from({ length: 24 }, (_, i) => {
    const value = Math.round((900 + Math.sin(i * 0.6 + phase) * 220 + i * 14) * scale);
    const spread = Math.round((90 + 40 * Math.sin(i * 0.9)) * scale);
    return {
      date: new Date(2025, 0, 1 + i),
      value,
      upper: value + spread,
      lower: value - spread,
    };
  });

export const lineBandDatasets = [bandRows(1, 0), bandRows(2.4, 1.2)] as const;

const bollingerRows = (scale: number, phase: number) =>
  AdvancedLineOverlayOptions.withBollingerBands(
    globalThis.Array.from({ length: 48 }, (_, i) => ({
      date: new Date(2025, 0, 1 + i),
      price:
        Math.round(
          (100 + Math.sin(i * 0.35 + phase) * 14 + Math.sin(i * 1.7) * 5 + i * 0.4) * scale * 10,
        ) / 10,
    })),
    { dataKey: 'price', period: 10, minPeriods: 1 },
  );

export const lineBollingerDatasets = [bollingerRows(1, 0), bollingerRows(1.6, 2.2)] as const;

export const lineDashTailData = globalThis.Array.from({ length: 24 }, (_, i) => ({
  date: new Date(2025, 0, 1 + i),
  revenue: Math.round(900 + Math.sin(i * 0.6) * 220 + i * 14),
  cost: Math.round(520 + Math.cos(i * 0.5) * 140 + i * 8),
}));
