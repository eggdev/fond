/** One model option shown in the `+` menu of `AiAgentInput`. */
export type AiAgentInputModelOption = {
  readonly id: string;
  readonly name: string;
  readonly desc: string;
  readonly context: string;
};

/** One skill option offered in the `+` menu flyout and `/` command palette. */
export type AiAgentInputSkillOption = {
  readonly id: string;
  readonly name: string;
};

export type AiAgentInputAttachmentKind = 'image' | 'file';

export type AiAgentInputAttachment = {
  readonly id: number;
  readonly name: string;
  readonly kind: AiAgentInputAttachmentKind;
};

/** Emitted when the user submits a prompt from `AiAgentInput`. */
export type AiAgentInputSubmitPayload = {
  readonly value: string;
  readonly skills: ReadonlyArray<string>;
  readonly model: string;
  readonly attachments: ReadonlyArray<AiAgentInputAttachment>;
};

/**
 * Turns a raw prompt into an improved one. Resolve to the enhanced prompt string
 * and honour the AbortSignal so an in-flight call can be cancelled.
 */
export type AiAgentInputEnhancer = (prompt: string, signal?: AbortSignal) => Promise<string>;

/** The options of `AiAgentInput` (and its `PromptInput` alias). Web and native share this contract. */
export type AiAgentInputOptions<M> = {
  /** Tells two prompt inputs in one view apart. */
  readonly key?: string | undefined;
  readonly placeholder?: string | undefined;
  readonly models?: ReadonlyArray<AiAgentInputModelOption> | undefined;
  readonly skills?: ReadonlyArray<AiAgentInputSkillOption> | undefined;
  readonly defaultModel?: string | undefined;
  /** Milliseconds the built-in mock enhancer waits before resolving. */
  readonly enhanceDelayMs?: number | undefined;
  /** Custom enhancer callback. Overrides the built-in mock enhancer for this instance. */
  readonly onEnhance?: AiAgentInputEnhancer | undefined;
  /** Sent when the user submits a prompt via Send or Enter. */
  readonly onSubmit?: ((payload: AiAgentInputSubmitPayload) => M | undefined) | undefined;
  readonly className?: string | undefined;
};

export const defaultAiAgentPlaceholder = 'Ask AI Agent';

export const defaultEnhancedPrompt =
  'This is an example prompt, rewritten to be clear and specific: state the goal, add the relevant context and constraints, define the expected output format and tone, and note any assumptions. Ask a clarifying question first if key details are missing.';

export const defaultAiAgentModels: ReadonlyArray<AiAgentInputModelOption> = [
  {
    id: 'claude-opus-4.8',
    name: 'Claude Opus 4.8',
    desc: "Anthropic's most capable model, best for complex, multi-step reasoning.",
    context: '200k context window',
  },
  {
    id: 'gpt-5.6',
    name: 'GPT-5.6',
    desc: "OpenAI's flagship, with strong all-round performance and tool use.",
    context: '400k context window',
  },
  {
    id: 'gemini-2.5-pro',
    name: 'Gemini 2.5 Pro',
    desc: "Google's long-context model, great for large documents and codebases.",
    context: '1M context window',
  },
];

export const defaultAiAgentSkills: ReadonlyArray<AiAgentInputSkillOption> = [
  { id: 'deep-research', name: 'Deep Research' },
  { id: 'code-review', name: 'Code Review' },
  { id: 'web-search', name: 'Web Search' },
  { id: 'summarize', name: 'Summarize' },
];
