import * as Typography from '@repo/design-system/ui/web/typography';
import type { Html } from 'effect/ui/html';

export const heading = <M>(h: Html.H<M>, level: 1 | 2 = 1) =>
  level === 1 ? Typography.h1(h) : Typography.h2(h);
