export function joinedEdges(vertical: boolean, index: number, count: number) {
  const start = vertical ? 'top' : 'left';
  const end = vertical ? 'bottom' : 'right';
  const overlap = vertical ? 'overlapY' : 'overlapX';
  return {
    first: index === 0 ? start : undefined,
    last: index === count - 1 ? end : undefined,
    overlap: index > 0 ? overlap : undefined,
  } as const;
}
