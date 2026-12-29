import type { Html } from 'effect/ui/html';

export function audioCoachRegion<M>(
  h: Html.H<M>,
  options: {
    readonly cueKey: string;
    readonly text: string;
    readonly enabled: boolean;
  },
) {
  return h.div
    .attr('role', 'status')
    .attr('aria-live', 'polite')
    .attr('data-cue-key', options.cueKey)
    .class('sr-only')
    .children(options.enabled ? options.text : '');
}
