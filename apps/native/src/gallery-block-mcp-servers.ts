import { blockMcpServers } from '@repo/design-system/ui/native/block-mcp-servers';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export function galleryBlockMcpServers<M>(h: ThemedH<M>) {
  return {
    'block-mcp-servers': () => blockMcpServers(h, { key: 'mcp-servers' }),
  };
}
