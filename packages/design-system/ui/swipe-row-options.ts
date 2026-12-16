import type { SwipeActionTone } from '@repo/design-system/ui/swipe-row-state';
import type { IconNode } from 'lucide';

export type SwipeRowAction<M> = {
  readonly label: string;
  readonly icon: IconNode;
  readonly tone: SwipeActionTone;
  readonly onTrigger: M;
};

export type SwipeRowOptions<M, Children> = {
  readonly key: string;
  readonly leadingPrimary?: SwipeRowAction<M> | undefined;
  readonly leadingSecondary?: SwipeRowAction<M> | undefined;
  readonly trailingPrimary?: SwipeRowAction<M> | undefined;
  readonly trailingSecondary?: SwipeRowAction<M> | undefined;
  readonly children: Children;
};
