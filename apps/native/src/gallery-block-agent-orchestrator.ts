import { agentOrchestrator } from '@repo/design-system/ui/native/block-agent-orchestrator';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export function galleryBlockAgentOrchestrator<M>(h: ThemedH<M>) {
  return {
    'block-agent-orchestrator': () => agentOrchestrator(h, { key: 'agent-orchestrator' }),
  };
}
