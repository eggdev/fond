import { blockAgentApprovals } from '@repo/design-system/ui/native/block-agent-approvals';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export function galleryBlockAgentApprovals<M>(h: ThemedH<M>) {
  return {
    'block-agent-approvals': () => blockAgentApprovals(h, { key: 'agent-approvals' }),
  };
}
