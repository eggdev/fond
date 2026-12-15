/** The options of `AgentChat`. Web and native take the same shape. */
export type AgentChatOptions<M> = {
  /** Tells two chats in one view apart. */
  readonly key?: string | undefined;
  /** Optional topic tabs below the thread. The first is selected. */
  readonly tabs?: ReadonlyArray<string> | undefined;
  readonly placeholder?: string | undefined;
  /** Prompts offered under the thread. Pressing one sends it. */
  readonly suggestions?: ReadonlyArray<string> | undefined;
  /** Scales the pause before each reply. Left out, the replies keep the source pace. */
  readonly pace?: number | undefined;
  /** Sent with the prompt text each time the user sends one. */
  readonly onSubmit?: ((value: string) => M | undefined) | undefined;
  readonly className?: string | undefined;
};

export const defaultAgentChatTabs: ReadonlyArray<string> = [];
export const defaultAgentChatPlaceholder = 'Prompt or tag a flavor with @';
export const defaultAgentChatSuggestions: ReadonlyArray<string> = [
  'Which flavor sold best in June?',
  'Compare pistachio to last summer',
];
