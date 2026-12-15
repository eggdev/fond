import * as SonnerGeometry from '@repo/design-system/ui/sonner-geometry';
import type { SonnerToasterOptions } from '@repo/design-system/ui/sonner-options';
import * as SonnerState from '@repo/design-system/ui/sonner-state';
import type { SonnerEntry, sonnerSpec } from '@repo/design-system/ui/sonner-state';

type Model = typeof sonnerSpec.model.Type;

/** What one toast needs to know of its stack, for both hosts. */
export type SonnerScene = {
  readonly options: SonnerToasterOptions;
  readonly model: Model;
  readonly position: NonNullable<SonnerToasterOptions['position']>;
  /** The toasts of this position, and the gap and visible count they stack with. */
  readonly length: number;
  readonly gap: number;
  readonly visible: number;
  readonly frontHeight: number;
  readonly directions: ReadonlyArray<string>;
};

/** Where the stack puts one toast now. */
export function toastFrame(scene: SonnerScene, entry: SonnerEntry, index: number) {
  const { options, model, position } = scene;
  return SonnerGeometry.sonnerFrame({
    index,
    top: position.startsWith('top'),
    mounted: entry.mounted,
    removed: entry.removed,
    swiping: entry.swiping,
    swipeOut: entry.swipeOut,
    swipeDirection: entry.swipeDirection,
    swipeX: entry.swipeX,
    swipeY: entry.swipeY,
    expanded: model.expanded || (options.expand === true && entry.mounted),
    visible: index + 1 <= scene.visible,
    gap: scene.gap,
    offset: entry.removed
      ? entry.offsetBeforeRemove
      : SonnerState.toastOffset(model, entry.toast, options),
    initialHeight: options.expand ? undefined : entry.initialHeight,
    frontHeight: scene.frontHeight,
  });
}
