import * as BlockAnalytics from '@repo/design-system/ui/block-analytics';
import type { DataSlot } from '@repo/design-system/ui/block-colors';
import type {
  BlockJourneyFlowLabels,
  JourneyChannel,
  JourneyStep,
} from '@repo/design-system/ui/block-journey-flow-options';

export const NODE_W = 2.4;
/** The funnel's first step fills this much of the plot's height. */
const SPAN = 62;
const GAP = 12;
const SOURCE_GAP = 5;

export type JourneyNode = {
  readonly hit: string;
  readonly x: number;
  readonly top: number;
  readonly height: number;
};

export type JourneyLink = {
  readonly hit: string;
  readonly from: string;
  readonly to: string;
  readonly slot: DataSlot;
  readonly x0: number;
  readonly x1: number;
  readonly a: number;
  readonly b: number;
  readonly thickness: number;
  readonly counts: ReadonlyArray<number>;
};

/** A channel as the views read it: its counts and its categorical slot, in the order given. */
export type PlacedChannel = JourneyChannel & {
  readonly steps: ReadonlyArray<number>;
  readonly slot: DataSlot;
};

/** The slots of the people who went on and of the people who dropped. */
export const STEP_SLOT: DataSlot = 5;
export const DROP_SLOT: DataSlot = 6;

const band = (x0: number, x1: number, a0: number, a1: number, b0: number, b1: number) => {
  const xm = (x0 + x1) / 2;
  return `M${x0} ${a0}C${xm} ${a0} ${xm} ${b0} ${x1} ${b0}L${x1} ${b1}C${xm} ${b1} ${xm} ${a1} ${x0} ${a1}Z`;
};

/** A link's band, from its source edge to its target edge. */
const linkPath = (l: JourneyLink) =>
  band(l.x0, l.x1, l.a, l.a + l.thickness, l.b, l.b + l.thickness);

const sum = (xs: ReadonlyArray<number>) => {
  let total = 0;
  for (const x of xs) {
    total += x;
  }
  return total;
};

type JourneyInput = {
  readonly channels: ReadonlyArray<JourneyChannel>;
  readonly steps: ReadonlyArray<JourneyStep>;
};

/** Node and link boxes in a 0–100 plot: the first step fills `SPAN` of its height. */
function layoutOf(input: JourneyInput) {
  const { steps } = input;
  const last = steps.length - 1;
  const channelIds = input.channels.map((c) => c.id);
  const channels: Readonly<globalThis.Record<string, PlacedChannel>> = Object.fromEntries(
    input.channels.map((c, i) => [c.id, { ...c, steps: c.counts, slot: BlockAnalytics.slotAt(i) }]),
  );
  const totals = steps.map((_, k) => sum(input.channels.map((c) => c.counts[k] ?? 0)));
  const scale = SPAN / Math.max(1, totals[0] ?? 1);
  const column = 97.6 / Math.max(1, steps.length);
  const colX = (k: number) => column * (k + 1);
  const stepTop = (k: number) => 19 - (last === 0 ? 0 : (19 / last) * k);
  const stepIds = steps.map((s) => s.id);
  const dropIds = steps.slice(1).map((s) => s.drop?.id ?? `drop-${s.id}`);

  const sourceTop: globalThis.Record<string, number> = {};
  let top = 19;
  for (const c of input.channels) {
    sourceTop[c.id] = top;
    top += (c.counts[0] ?? 0) * scale + SOURCE_GAP;
  }
  const sourceNodes: ReadonlyArray<JourneyNode> = input.channels.map((c) => ({
    hit: `c:${c.id}`,
    x: 0,
    top: sourceTop[c.id] ?? 0,
    height: (c.counts[0] ?? 0) * scale,
  }));
  const stepNodes: ReadonlyArray<JourneyNode> = stepIds.map((id, k) => ({
    hit: `n:${id}`,
    x: colX(k),
    top: stepTop(k),
    height: (totals[k] ?? 0) * scale,
  }));
  const dropNodes: ReadonlyArray<JourneyNode> = dropIds.map((id, k) => ({
    hit: `n:${id}`,
    x: colX(k + 1),
    top: stepTop(k + 1) + (totals[k + 1] ?? 0) * scale + GAP,
    height: ((totals[k] ?? 0) - (totals[k + 1] ?? 0)) * scale,
  }));

  const links: JourneyLink[] = [];
  let offset = 0;
  for (const [i, c] of input.channels.entries()) {
    const first = c.counts[0] ?? 0;
    links.push({
      hit: `c:${c.id}`,
      from: `c:${c.id}`,
      to: `n:${stepIds[0] ?? ''}`,
      slot: BlockAnalytics.slotAt(i),
      x0: NODE_W,
      x1: colX(0),
      a: sourceTop[c.id] ?? 0,
      b: stepTop(0) + offset * scale,
      thickness: first * scale,
      counts: channelIds.map((k) => (k === c.id ? first : 0)),
    });
    offset += first;
  }
  for (let k = 0; k < last; k++) {
    const kept = totals[k + 1] ?? 0;
    const lost = (totals[k] ?? 0) - kept;
    links.push(
      {
        hit: `l:${stepIds[k + 1] ?? ''}`,
        from: `n:${stepIds[k] ?? ''}`,
        to: `n:${stepIds[k + 1] ?? ''}`,
        slot: STEP_SLOT,
        x0: colX(k) + NODE_W,
        x1: colX(k + 1),
        a: stepTop(k),
        b: stepTop(k + 1),
        thickness: kept * scale,
        counts: input.channels.map((c) => c.counts[k + 1] ?? 0),
      },
      {
        hit: `l:${dropIds[k] ?? ''}`,
        from: `n:${stepIds[k] ?? ''}`,
        to: `n:${dropIds[k] ?? ''}`,
        slot: DROP_SLOT,
        x0: colX(k) + NODE_W,
        x1: colX(k + 1),
        a: stepTop(k) + kept * scale,
        b: dropNodes[k]?.top ?? 0,
        thickness: lost * scale,
        counts: input.channels.map((c) => (c.counts[k] ?? 0) - (c.counts[k + 1] ?? 0)),
      },
    );
  }

  return {
    steps,
    last,
    channelIds,
    channels,
    totals,
    scale,
    stepIds,
    dropIds,
    sourceNodes,
    stepNodes,
    dropNodes,
    links,
  };
}

/**
 * The flow's geometry and words from the caller's channels and steps: node
 * and link boxes in a 0–100 plot, and the sentences a node and the caption say.
 */
export function journeyOf(
  input: JourneyInput,
  labels: BlockJourneyFlowLabels,
  locale: string | undefined,
) {
  const n = new Intl.NumberFormat(locale);
  const pctFmt = new Intl.NumberFormat(locale, {
    style: 'percent',
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });
  const fmt = (x: number) => n.format(x);
  const percent = (x: number, of: number) => pctFmt.format(of === 0 ? 0 : x / of);
  const dropPercent = (kept: number, of: number) => pctFmt.format(of === 0 ? 0 : 1 - kept / of);
  const layout = layoutOf(input);
  const { steps, last, channelIds, channels, totals, scale, stepIds, dropIds } = layout;
  const subPath = (l: JourneyLink, channel: string) => {
    const index = channelIds.indexOf(channel);
    const before = sum(l.counts.slice(0, index)) * scale;
    const t = (l.counts[index] ?? 0) * scale;
    return t <= 0
      ? ''
      : band(l.x0, l.x1, l.a + before, l.a + before + t, l.b + before, l.b + before + t);
  };
  const journeyOptions: ReadonlyArray<string> = [
    ...channelIds.map((c) => `c:${c}`),
    ...stepIds.flatMap((id, k) => [`n:${id}`, ...(k < last ? [`n:${dropIds[k] ?? ''}`] : [])]),
  ];
  const findChannelId = (id: string) => channelIds.find((c) => c === id);
  const dropSentence = (k: number) => {
    const cur = totals[k] ?? 0;
    const next = totals[k + 1] ?? 0;
    return BlockAnalytics.fill(labels.dropSentence, {
      lead: steps[k + 1]?.drop?.lead ?? '',
      lost: fmt(cur - next),
      share: dropPercent(next, cur),
      count: fmt(cur),
      verb: steps[k]?.verb ?? '',
    });
  };
  const biggestDrop = (counts: ReadonlyArray<number>) => {
    let at = 0;
    for (let k = 1; k < last; k++) {
      if ((counts[k] ?? 0) - (counts[k + 1] ?? 0) > (counts[at] ?? 0) - (counts[at + 1] ?? 0)) {
        at = k;
      }
    }
    return steps[at + 1]?.drop?.place ?? '';
  };
  const firstVerb = steps[0]?.verb ?? '';
  const lastVerb = steps[last]?.verb ?? '';
  const optionLabel = (hit: string): string => {
    const id = hit.slice(2);
    const ch = hit.startsWith('c:') ? channels[id] : undefined;
    if (ch !== undefined) {
      return BlockAnalytics.fill(labels.channelOption, {
        name: ch.name,
        first: fmt(ch.steps[0] ?? 0),
        firstVerb,
        share: percent(ch.steps[0] ?? 0, totals[0] ?? 0),
        last: fmt(ch.steps[last] ?? 0),
        lastVerb,
      });
    }
    const step = stepIds.indexOf(id);
    if (step === 0) {
      return BlockAnalytics.fill(labels.firstStep, {
        name: steps[0]?.name ?? '',
        count: fmt(totals[0] ?? 0),
      });
    }
    if (step > 0) {
      const count = totals[step] ?? 0;
      return BlockAnalytics.fill(labels.stepOption, {
        name: steps[step]?.name ?? '',
        count: fmt(count),
        share: percent(count, totals[0] ?? 0),
      });
    }
    const drop = dropIds.indexOf(id);
    return drop === -1 ? '' : dropSentence(drop);
  };
  const journeyCaption = (trace: string): string => {
    if (trace === '') {
      return BlockAnalytics.fill(labels.biggestDrop, { place: biggestDrop(totals) });
    }
    const id = trace.slice(2);
    const ch = trace.startsWith('c:') ? channels[id] : undefined;
    if (ch !== undefined) {
      return BlockAnalytics.fill(labels.channelSummary, {
        name: ch.name,
        first: fmt(ch.steps[0] ?? 0),
        firstVerb,
        last: fmt(ch.steps[last] ?? 0),
        lastVerb,
        pct: percent(ch.steps[last] ?? 0, ch.steps[0] ?? 0),
        place: biggestDrop(ch.steps),
      });
    }
    if (trace.startsWith('l:')) {
      const k = dropIds.indexOf(id);
      if (k !== -1) {
        return dropSentence(k);
      }
      const s = stepIds.indexOf(id);
      if (s > 0) {
        const cur = totals[s] ?? 0;
        const prev = totals[s - 1] ?? 1;
        return BlockAnalytics.fill(labels.wentOn, {
          count: fmt(cur),
          prev: fmt(prev),
          verb: steps[s - 1]?.verb ?? '',
          next: steps[s]?.verb ?? '',
          pct: percent(cur, prev),
        });
      }
    }
    return optionLabel(trace);
  };
  return {
    ...layout,
    fmt,
    percent,
    dropPercent,
    stepNames: steps.map((s) => s.name),
    dropNames: steps.slice(1).map((s) => s.drop?.name ?? ''),
    linkPath,
    subPath,
    journeyOptions,
    findChannelId,
    optionLabel,
    journeyCaption,
  };
}
export type Journey = ReturnType<typeof journeyOf>;
