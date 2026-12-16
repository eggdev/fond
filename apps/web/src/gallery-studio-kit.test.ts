import { expect, test } from 'bun:test';

import * as MagneticDropZoneState from '@repo/design-system/ui/magnetic-drop-zone-state';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import * as StudioChartsOptions from '@repo/design-system/ui/studio-charts-options';
import type { StudioKitRouteName } from '@repo/design-system/ui/studio-charts-options';
import * as StudioChartsScene from '@repo/design-system/ui/studio-charts-scene';
import { Effect, Layer, Schema } from 'effect';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay, TestFiles } from 'effect/ui/html/testing';
import { Locator, TestHost } from 'effect/ui/testing';

import { galleryStudioKit, memberDaily, paymentRanges } from '@/src/gallery-studio-kit';

const srgbChannel = (v: number) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const luminance = (hex: string) => {
  const n = Number.parseInt(hex.slice(1), 16);
  const r = srgbChannel(((n >> 16) & 255) / 255);
  const g = srgbChannel(((n >> 8) & 255) / 255);
  const b = srgbChannel((n & 255) / 255);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const wcagContrast = (a: string, b: string) => {
  const la = luminance(a);
  const lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
};

const Sample = (name: StudioKitRouteName) =>
  Html.component({
    name: `StudioKit-${name}`,
    model: Schema.Null,
    message: Schema.Never,
  }).make({
    init: () => null,
    update: {},
    view: (h) => galleryStudioKit(h)[name](),
  });

const run = <E>(
  name: StudioKitRouteName,
  body: (
    play: HtmlPlay.HtmlPlay<null, never, never, globalThis.Record<never, never>>,
  ) => Effect.Effect<void, E, TestHost.TestHost | TestFiles.TestFiles>,
) =>
  Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const play = yield* HtmlPlay.make(Sample(name), {});
        yield* body(play);
      }).pipe(Effect.provide(Layer.mergeAll(TestHost.layer(), TestFiles.layer))),
    ),
  );

const withAttr = (label: string, attr: string, value: string) =>
  Locator.make(label, (root) =>
    Locator.elements(root).filter((node) => node.attrs?.[attr] === value),
  );
const hit = (row: string) => withAttr(`hit ${row}`, 'data-row', row);
const file = (name: string, size: number, type: string) => ({ name, size, type });
const zone = HtmlLocator.role('button', { name: /Drop files here/u });

test('web renders every studio kit route with its title and dot-matrix SVG', async () => {
  const titles = {
    'magnetic-drop-zone': 'Drop files here',
    'studio-member-chart': 'New members',
    'studio-payments-chart': 'Payments',
    'studio-plan-donut': 'Members by plan',
  } as const;
  for (const name of StudioChartsOptions.studioKitRouteNames) {
    await run(name, (play) =>
      Effect.sync(() => {
        expect(play.root.text()).toContain(titles[name]);
        const svgs = Locator.elements(play.root.container).filter((n) => n.tag === 'svg');
        expect(svgs.length > 0 || name === 'magnetic-drop-zone').toBe(true);
      }),
    );
  }
});

test('web drop zone takes dropped files, reports the first problem and removes a file', () =>
  run('magnetic-drop-zone', (play) =>
    Effect.gen(function* () {
      yield* play.expect(Locator.text('Drop files here')).toExist();
      yield* play.fire(zone, 'dragenter', {});
      expect(play.root.get(zone).attrs?.['data-dragging']).toBe('true');
      yield* play.fire(zone, 'dragover', { x: 300, y: 100, width: 344, height: 256 });
      yield* play.fire(zone, 'dragleave', {});
      expect(play.root.get(zone).attrs?.['data-dragging']).toBeUndefined();

      const drop = (files: ReadonlyArray<ReturnType<typeof file>>) =>
        play.fire(zone, 'drop', { data: {}, files, x: 10, y: 10, width: 344, height: 256 });
      yield* drop([file('floor-plan.pdf', 2048, 'application/pdf')]);
      yield* play.expect(Locator.text('floor-plan.pdf')).toExist();
      yield* play.expect(Locator.text('2.0 KB')).toExist();
      yield* play.expect(Locator.text('1 file ready')).toExist();

      yield* drop([file('setup.exe', 100, 'application/x-msdownload')]);
      yield* play
        .expect(Locator.text('setup.exe is not an accepted file type. Choose image/*,.pdf,.zip.'))
        .toExist();
      yield* drop([file('huge.pdf', 30 * 1024 * 1024, 'application/pdf')]);
      yield* play.expect(Locator.text('huge.pdf is 30 MB. Choose a file under 20 MB.')).toExist();
      yield* play.expect(Locator.text('floor-plan.pdf')).toExist();

      yield* drop([file('photo.png', 512, 'image/png')]);
      yield* play.expect(Locator.text('2 files ready')).toExist();
      yield* play.expect(Locator.text('IMG')).toExist();

      yield* play.click(HtmlLocator.role('button', { name: 'Remove floor-plan.pdf' }));
      expect(play.root.text()).not.toContain('floor-plan.pdf');
      yield* play.expect(Locator.text('1 file ready')).toExist();
    }),
  ));

test('web drop zone opens the chooser from the keyboard and adds the chosen file', () =>
  run('magnetic-drop-zone', (play) =>
    Effect.gen(function* () {
      yield* play.fire(zone, 'keydown', { key: 'Enter' });
      yield* TestHost.settle;
      yield* TestFiles.choose([new File(['hello'], 'notes.pdf', { type: 'application/pdf' })]);
      yield* TestHost.settle;
      yield* play.expect(Locator.text('notes.pdf')).toExist();
      expect(play.root.text()).toContain('1 file ready');
    }),
  ));

test('web member chart inspects a day by hover and by keyboard and switches range', () =>
  run('studio-member-chart', (play) =>
    Effect.gen(function* () {
      yield* play.expect(Locator.text('New members')).toExist();
      yield* play.fire(hit('29'), 'pointerenter', { pointerType: 'mouse' });
      yield* play.expect(Locator.text('+33 joined')).toExist();
      yield* play.fire(hit('29'), 'pointerenter', { pointerType: 'mouse' });

      const plot = HtmlLocator.role('application');
      yield* play.fire(plot, 'keydown', { key: 'ArrowLeft' });
      yield* play.expect(Locator.text('+38 joined')).toExist();
      yield* play.fire(plot, 'keydown', { key: 'Escape' });
      expect(play.root.text()).not.toContain('joined');

      yield* play.click(HtmlLocator.role('button', { name: '7D' }));
      expect(
        play.root.get(HtmlLocator.role('button', { name: '7D' })).attrs?.['aria-pressed'],
      ).toBe('true');
      expect(
        play.root.get(HtmlLocator.role('button', { name: '30D' })).attrs?.['aria-pressed'],
      ).toBe('false');
      yield* play.expect(Locator.text('+202')).toExist();
    }),
  ));

test('web payments chart inspects a segment, keeps a method lit and switches range', () =>
  run('studio-payments-chart', (play) =>
    Effect.gen(function* () {
      yield* play.fire(hit('0-0'), 'pointerenter', { pointerType: 'mouse' });
      yield* play.expect(Locator.text('Downtown · Cash')).toExist();
      yield* play.expect(Locator.text('$129,200')).toExist();
      yield* play.fire(withAttr('plot', 'transform', 'translate(38,6)'), 'pointerleave', {});
      expect(play.root.text()).not.toContain('Downtown · Cash');

      yield* play.click(HtmlLocator.role('button', { name: 'QR' }));
      expect(
        play.root.get(HtmlLocator.role('button', { name: 'QR' })).attrs?.['aria-pressed'],
      ).toBe('true');
      yield* play.click(HtmlLocator.role('button', { name: 'QR' }));
      expect(
        play.root.get(HtmlLocator.role('button', { name: 'QR' })).attrs?.['aria-pressed'],
      ).toBe('false');

      yield* play.click(HtmlLocator.role('button', { name: 'Riverside' }));
      expect(
        play.root.get(HtmlLocator.role('button', { name: 'Riverside' })).attrs?.['aria-pressed'],
      ).toBe('true');

      yield* play.click(HtmlLocator.role('button', { name: 'Week' }));
      yield* play.expect(Locator.text('This week')).toExist();
      yield* play.expect(Locator.text('processed this week')).toExist();
    }),
  ));

test('web plan donut lights a plan on hover, keeps it on press and switches range', () =>
  run('studio-plan-donut', (play) =>
    Effect.gen(function* () {
      yield* play.expect(Locator.text('3,676')).toExist();
      yield* play.fire(hit('1'), 'pointerenter', { pointerType: 'mouse' });
      yield* play.click(HtmlLocator.role('button', { name: /Drop-in/u }));
      expect(
        play.root.get(HtmlLocator.role('button', { name: /Drop-in/u })).attrs?.['aria-pressed'],
      ).toBe('true');
      yield* play.click(HtmlLocator.role('button', { name: /Drop-in/u }));
      expect(
        play.root.get(HtmlLocator.role('button', { name: /Drop-in/u })).attrs?.['aria-pressed'],
      ).toBe('false');
      yield* play.click(HtmlLocator.role('button', { name: 'Week' }));
      yield* play.expect(Locator.text('3,501')).toExist();
      yield* play.expect(Locator.text('Week to date')).toExist();
    }),
  ));

test('the studio palette and text keep their contrast against the dark surface', () => {
  const { surface } = NativeTokens.nativeTokens.dark;
  for (const color of StudioChartsOptions.studioPalette) {
    expect(wcagContrast(color, surface)).toBeGreaterThanOrEqual(4.5);
  }
  expect(wcagContrast(NativeTokens.nativeTokens.dark.fgMuted, surface)).toBeGreaterThanOrEqual(4.5);
  expect(wcagContrast(NativeTokens.nativeTokens.dark.fg, surface)).toBeGreaterThanOrEqual(7);
  expect(wcagContrast(NativeTokens.nativeTokens.dark.errorFg, surface)).toBeGreaterThanOrEqual(4.5);
  expect(wcagContrast(NativeTokens.nativeTokens.dark.trendUp, surface)).toBeGreaterThanOrEqual(4.5);
});

test('chart scenes keep every mark inside the plot and the lean stops past its reach', () => {
  const member = StudioChartsScene.memberScene({
    daily: memberDaily,
    endDate: '2025-07-14',
    days: 30,
    hover: 4,
  });
  expect(member.ticks.every((tick) => tick.y >= 0 && tick.y <= member.innerHeight)).toBe(true);
  expect(member.hover?.index).toBe(4);
  expect(member.dots.every((tier) => tier.d.length > 0)).toBe(true);

  const [range] = paymentRanges;
  const payments = StudioChartsScene.paymentsScene({
    range: range ?? { value: '', label: '', caption: '', context: '', change: 0, branches: [] },
    methods: [
      { label: 'Cash', color: '#7c86f2' },
      { label: 'QR', color: '#26b5ce' },
      { label: 'Bank', color: '#f2994a' },
    ],
    litMethod: 1,
    litBranch: -1,
  });
  expect(payments.top).toBeLessThan(payments.height);
  expect(payments.ticks.every((tick) => tick.y >= 0 && tick.y <= payments.innerHeight)).toBe(true);
  for (const seg of payments.segments) {
    expect(seg.x).toBeGreaterThanOrEqual(0);
    expect(seg.x + seg.w).toBeLessThanOrEqual(payments.innerWidth);
    expect(seg.y).toBeGreaterThanOrEqual(0);
    expect(seg.y + seg.h).toBeLessThanOrEqual(payments.innerHeight + 0.001);
    expect(seg.dim).toBe(seg.method !== 1);
  }

  const donut = StudioChartsScene.donutScene({
    range: {
      value: 'w',
      label: 'W',
      caption: '',
      items: [
        { label: 'a', value: 3 },
        { label: 'b', value: 1 },
      ],
    },
    lit: 1,
  });
  expect(donut.slices.map((slice) => slice.share)).toEqual([75, 25]);
  expect(donut.slices.map((slice) => slice.dim)).toEqual([true, false]);
  expect(StudioChartsScene.sliceAt(0.5, 0.1, [3, 1])).toBe(0);
  expect(StudioChartsScene.sliceAt(0.1, 0.5, [3, 1])).toBe(1);
  expect(StudioChartsScene.sliceAt(0.5, 0.5, [3, 1])).toBe(-1);

  expect(MagneticDropZoneState.leanToward(172, 128, 344, 256)).toEqual({
    x: 0,
    y: 0,
    scale: 1.018,
  });
  expect(MagneticDropZoneState.leanToward(300, 200, 344, 256).scale).toBeGreaterThan(1);
  expect(MagneticDropZoneState.leanToward(2000, 2000, 344, 256)).toEqual(
    MagneticDropZoneState.restingLean,
  );
});
