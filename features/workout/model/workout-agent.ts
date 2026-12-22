import type { AgentPromptIntent } from '@features/workout/model/workout-helpers';
import { Schema } from 'effect';

export const AgentChatEntrySchema = Schema.Struct({
  id: Schema.String,
  role: Schema.Literals(['user', 'assistant']),
  text: Schema.String,
  tag: Schema.NullOr(Schema.String),
});
export type AgentChatEntry = typeof AgentChatEntrySchema.Type;

export function buildAgentFallbackConversation(
  existing: ReadonlyArray<AgentChatEntry>,
  text: string,
  intent: Exclude<AgentPromptIntent, 'open_add_gear'>,
): ReadonlyArray<AgentChatEntry> {
  const nextId = existing.length + 1;
  const userEntry: AgentChatEntry = {
    id: `u-${nextId}`,
    role: 'user',
    text,
    tag: null,
  };
  const replyMap: globalThis.Record<
    Exclude<AgentPromptIntent, 'open_add_gear'>,
    { readonly tag: string; readonly text: string }
  > = {
    adjust_workout: {
      tag: 'Coach',
      text: 'Queue today’s workout on Today first, then tell me any soreness or time limit and I will adjust it live.',
    },
    track_meal: { tag: 'Meal draft', text: 'This draft stays here until you reload Fond.' },
    add_grocery: { tag: 'Grocery draft', text: 'This draft stays here until you reload Fond.' },
    add_recipe: { tag: 'Recipe draft', text: 'This draft stays here until you reload Fond.' },
    general: {
      tag: 'Fond',
      text: 'Describe a workout change or choose a quick action below.',
    },
  };
  const matched = replyMap[intent];
  const assistantEntry: AgentChatEntry = {
    id: `a-${nextId + 1}`,
    role: 'assistant',
    text: matched.text,
    tag: matched.tag,
  };
  return [...existing, userEntry, assistantEntry];
}
