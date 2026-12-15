import { agentRun } from '@repo/design-system/ui/native/block-agent-run';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export function galleryBlockAgentRun<M>(h: ThemedH<M>) {
  return {
    'block-agent-run': () => agentRun(h, { key: 'agent-run' }),
  };
}
