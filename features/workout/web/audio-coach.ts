import * as MannequinMount from '@features/workout/model/mannequin-mount';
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
    .class('sr-only')
    .onMount(
      MannequinMount.audioCoachMount({
        cueKey: options.cueKey,
        text: options.text,
        enabled: options.enabled,
      }),
    )
    .children(options.enabled ? options.text : '');
}
