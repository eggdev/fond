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
    track_meal: {
      tag: 'Meal logged',
      text: `Captured "${text}". Nutrition tracking will sync this straight to your daily intake log as we build out the Kitchen module.`,
    },
    add_grocery: {
      tag: 'Grocery captured',
      text: `Captured "${text}". Grocery & pantry tracking will sync this into your household list.`,
    },
    add_recipe: {
      tag: 'Recipe saved',
      text: `Captured "${text}". Recipe library will index ingredients and prep steps here next.`,
    },
    general: {
      tag: 'Fond Agent',
      text: 'Got it. Tell me how you feel to adjust today’s workout, or tap a Quick Action below to add gear, track a meal, log groceries, or save a recipe.',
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
