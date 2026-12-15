import { blockAgentApprovals } from '@repo/design-system/ui/web/block-agent-approvals';
import type { Html } from 'effect/ui/html';

import { blockFrame } from '@/src/gallery-block-frame-core';

export function galleryBlockAgentApprovals<M>(h: Html.H<M>) {
  return {
    'block-agent-approvals': () =>
      blockFrame(h).children(blockAgentApprovals(h, { key: 'agent-approvals' })),
  };
}
