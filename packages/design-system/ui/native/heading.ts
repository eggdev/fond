import type { ThemedH } from '@repo/design-system/ui/native/theme';
import * as Typography from '@repo/design-system/ui/native/typography';

export const heading = <M>(h: ThemedH<M>, level: 1 | 2 = 1) =>
  level === 1 ? Typography.h1(h) : Typography.h2(h);
