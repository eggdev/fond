/**
 * The source x-axis's `selectEvenlySpacedIndices`: which data rows get a date
 * label. It scores every layout of `targetCount - 1` to `targetCount + 1`
 * labels (or the evenly rounded one when there are too many layouts) by how
 * even the gaps are, how close the count is to the target, and how symmetric
 * the layout is, and keeps the first and the last row. The rows are evenly
 * spaced in time here, so a row's index stands for its position.
 */
const MAX_GAP_LAYOUTS = 400;

type Score = { score: number; symmetry: number; distance: number; edge: number };

function binomial(n: number, k: number) {
  if (k < 0 || k > n) {
    return 0;
  }
  let result = 1;
  for (let i = 0; i < k; i++) {
    result = (result * (n - i)) / (i + 1);
  }
  return result;
}

function compositions(sum: number, parts: number): number[][] {
  if (parts === 1) {
    return sum >= 1 ? [[sum]] : [];
  }
  const layouts: number[][] = [];
  for (let gap = 1; gap <= sum - (parts - 1); gap++) {
    for (const tail of compositions(sum - gap, parts - 1)) {
      layouts.push([gap, ...tail]);
    }
  }
  return layouts;
}

function fromGaps(gaps: ReadonlyArray<number>) {
  const indices = [0];
  let position = 0;
  for (const gap of gaps) {
    position += gap;
    indices.push(position);
  }
  return indices;
}

function rounded(length: number, count: number) {
  const span = length - 1;
  const indices = new Set([
    0,
    span,
    ...globalThis.Array.from({ length: count }, (_, i) => Math.round((i / (count - 1)) * span)),
  ]);
  return [...indices].toSorted((a, b) => a - b);
}

function candidates(length: number, count: number): number[][] {
  const span = length - 1;
  if (count - 1 <= 0) {
    return [[0]];
  }
  return binomial(span - 1, count - 2) > MAX_GAP_LAYOUTS
    ? [rounded(length, count)]
    : compositions(span, count - 1).map(fromGaps);
}

function gapsOf(indices: ReadonlyArray<number>) {
  return indices.slice(1).map((index, i) => index - (indices[i] ?? index));
}

function score(indices: ReadonlyArray<number>, target: number): Score {
  const gaps = gapsOf(indices);
  const min = Math.min(...gaps);
  const max = Math.max(...gaps);
  const mean = gaps.reduce((sum, gap) => sum + gap, 0) / gaps.length;
  const spread = mean > 0 ? (max - min) / mean : max - min;
  const distance = Math.abs(indices.length - target);
  const smallest = gaps.indexOf(min);
  const interior = smallest > 0 && smallest < gaps.length - 1 ? 0.08 : 0;
  const symmetry =
    gaps.reduce((sum, gap, i) => sum + Math.abs(gap - (gaps.at(-1 - i) ?? gap)), 0) / gaps.length;
  let edge = 2;
  if (smallest === gaps.length - 1) {
    edge = 0;
  } else if (smallest === 0) {
    edge = 1;
  }
  return { score: spread + 0.1 * distance + interior + symmetry * 0.02, symmetry, distance, edge };
}

function better(next: Score, best: Score) {
  if (Math.abs(next.score - best.score) > 1e-6) {
    return next.score < best.score;
  }
  if (next.distance !== best.distance) {
    return next.distance < best.distance;
  }
  if (Math.abs(next.symmetry - best.symmetry) > 1e-6) {
    return next.symmetry < best.symmetry;
  }
  return next.edge < best.edge;
}

export function selectEvenlySpacedIndices(length: number, target: number): ReadonlyArray<number> {
  if (length <= 0) {
    return [];
  }
  if (length <= target) {
    return globalThis.Array.from({ length }, (_, i) => i);
  }
  let best = rounded(length, target);
  let bestScore = score(best, target);
  for (let count = Math.max(2, target - 1); count <= Math.min(length, target + 1); count++) {
    for (const indices of candidates(length, count)) {
      const next = score(indices, target);
      if (indices.length >= 2 && better(next, bestScore)) {
        best = indices;
        bestScore = next;
      }
    }
  }
  return best;
}
