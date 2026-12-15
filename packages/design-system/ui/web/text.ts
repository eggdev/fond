import * as Typography from '@repo/design-system/ui/web/typography';
import type { Html } from 'effect/ui/html';

export const text = <M>(h: Html.H<M>) => Typography.p(h).style({ marginTop: '0' });
