import type { ThemedH } from '@repo/design-system/ui/native/theme';
import * as Typography from '@repo/design-system/ui/native/typography';

export const text = <M>(h: ThemedH<M>) => Typography.p(h).style({ marginTop: 0 });
