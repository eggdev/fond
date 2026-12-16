import { agentTasks } from '@repo/design-system/ui/native/block-agent-tasks';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export function galleryBlockAgentTasks<M>(h: ThemedH<M>) {
  return {
    'block-agent-tasks': () => agentTasks(h, { key: 'agent-tasks' }),
  };
}
