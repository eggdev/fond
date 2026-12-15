import type { IconShape } from '@repo/design-system/ui/options';

export type IconStackOptions = {
  readonly icon?: ReadonlyArray<IconShape> | undefined;
  readonly iconSize?: number | undefined;
  readonly className?: string | undefined;
};
