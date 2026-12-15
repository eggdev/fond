import * as AiAgentInput from '@repo/design-system/ui/web/ai-agent-input';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';

const layout = stylex.create({
  demoWrap: {
    width: '100%',
    maxWidth: 'calc(var(--spacing) * 140)',
    paddingTop: 'calc(var(--spacing) * 20)',
  },
  failingWrap: {
    width: '100%',
    maxWidth: 'calc(var(--spacing) * 140)',
  },
});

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

export function galleryAiAgentInput<M>(h: Html.H<M>) {
  return {
    'ai-agent-input': () =>
      h.div
        .class(stylex.props(layout.demoWrap).className)
        .children(AiAgentInput.aiAgentInput(h, { key: 'gallery-ai-agent-input' })),
    'ai-agent-input-failing': () =>
      h.div.class(stylex.props(layout.failingWrap).className).children(
        AiAgentInput.aiAgentInput(h, {
          key: 'gallery-ai-agent-input-failing',
          onEnhance: failingEnhance,
        }),
      ),
  };
}
