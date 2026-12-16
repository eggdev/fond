import { aspectRatio as aspectRatioStyles } from '@repo/design-system/ui/native/styles/aspect-ratio';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import type { AspectRatioOptions } from '@repo/design-system/ui/options';

/** Yoga derives the height from the available width. */
export const aspectRatio = <M>(h: ThemedH<M>, options: AspectRatioOptions = {}) =>
  h.view.style({ ...aspectRatioStyles(h.reads.theme).frame.view, aspectRatio: options.ratio ?? 1 });
