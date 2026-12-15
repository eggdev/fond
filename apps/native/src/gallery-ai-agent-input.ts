import * as AiAgentInput from '@repo/design-system/ui/native/ai-agent-input';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

const failingEnhance = async (_prompt: string, signal?: AbortSignal): Promise<string> => {
  await new Promise<void>((resolve, reject) => {
    const timer = setTimeout(resolve, 120);
    signal?.addEventListener(
      'abort',
      () => {
        clearTimeout(timer);
        reject(new Error('Aborted'));
      },
      { once: true },
    );
  });
  throw new Error('enhance failed');
};

export function galleryAiAgentInput<M>(h: ThemedH<M>) {
  return {
    'ai-agent-input': () => AiAgentInput.aiAgentInput(h, { key: 'gallery-ai-agent-input' }),
    'ai-agent-input-failing': () =>
      AiAgentInput.aiAgentInput(h, {
        key: 'gallery-ai-agent-input-failing',
        onEnhance: failingEnhance,
      }),
  };
}
