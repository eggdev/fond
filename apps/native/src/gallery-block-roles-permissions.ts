import { blockRolesPermissions } from '@repo/design-system/ui/native/block-roles-permissions';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export function galleryBlockRolesPermissions<M>(h: ThemedH<M>) {
  return {
    'block-roles-permissions': () => blockRolesPermissions(h, { key: 'roles-permissions' }),
  };
}
