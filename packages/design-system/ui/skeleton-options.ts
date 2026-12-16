import type { SurfacePartOptions } from '@repo/design-system/ui/options';

/** A length in spacing steps of 4 points (`9` is 36), or a share of the container (`'50%'`). */
export type SkeletonLength = number | `${number}%`;

/**
 * A skeleton takes the shape of the content it stands for: the height of a
 * line or a control, and the width of the text it holds. Left out, the width
 * fills the container and the height is zero.
 */
export type SkeletonOptions = SurfacePartOptions & {
  readonly height?: SkeletonLength | undefined;
  readonly width?: SkeletonLength | undefined;
  /** A circle, for an avatar. Give it the same height and width. */
  readonly round?: boolean | undefined;
};

/** A length as CSS: spacing steps become a multiple of `--spacing`. */
export const skeletonLength = (length: SkeletonLength | undefined) =>
  typeof length === 'number' ? `calc(var(--spacing) * ${length})` : length;
