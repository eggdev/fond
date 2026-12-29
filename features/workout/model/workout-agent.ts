import * as Helpers from '@features/workout/model/workout-helpers';
import type { AgentPromptIntent } from '@features/workout/model/workout-helpers';
import { Schema } from 'effect';

export const AgentChatEntrySchema = Schema.Struct({
  id: Schema.String,
  role: Schema.Literals(['user', 'assistant']),
  text: Schema.String,
  tag: Schema.NullOr(Schema.String),
});
export type AgentChatEntry = typeof AgentChatEntrySchema.Type;

export type AgentPromptResolution =
  | { readonly kind: 'empty' }
  | {
      readonly kind: 'adjust';
      readonly text: string;
      readonly queuedWorkoutId: string;
      readonly messages: AgentChatEntry[];
    }
  | { readonly kind: 'open_add_gear'; readonly messages: AgentChatEntry[] }
  | { readonly kind: 'fallback'; readonly messages: AgentChatEntry[] };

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

export function resolveAgentPromptSubmission(
  existing: ReadonlyArray<AgentChatEntry>,
  rawText: string,
  queuedWorkoutId: string | undefined,
): AgentPromptResolution {
  const text = rawText.trim();
  if (text.length === 0) {
    return { kind: 'empty' };
  }
  const nextId = existing.length + 1;
  const userEntry: AgentChatEntry = { id: `u-${nextId}`, role: 'user', text, tag: null };
  const intent = Helpers.classifyAgentPrompt(text);
  if (intent === 'adjust_workout' && queuedWorkoutId !== undefined) {
    return {
      kind: 'adjust',
      text,
      queuedWorkoutId,
      messages: [...existing, userEntry],
    };
  }
  if (intent === 'open_add_gear') {
    const reply: AgentChatEntry = {
      id: `a-${nextId + 1}`,
      role: 'assistant',
      text: 'Opening your equipment catalog so you can rack it right away.',
      tag: 'Gear',
    };
    return { kind: 'open_add_gear', messages: [...existing, userEntry, reply] };
  }
  return {
    kind: 'fallback',
    messages: [...buildAgentFallbackConversation(existing, text, intent)],
  };
}

export function appendMutationChatReply(
  existing: ReadonlyArray<AgentChatEntry>,
  quickActionsOpen: boolean,
  ok: boolean,
  message: string | null | undefined,
  swapsCount: number,
): AgentChatEntry[] {
  if (!quickActionsOpen) {
    return [...existing];
  }
  const fallback = ok ? 'Workout updated.' : 'Could not update workout.';
  const base = message ?? fallback;
  const text =
    ok && swapsCount > 0
      ? `${base} (${swapsCount} ${swapsCount === 1 ? 'swap' : 'swaps'} applied)`
      : base;
  return [
    ...existing,
    {
      id: `a-${existing.length + 1}`,
      role: 'assistant',
      text,
      tag: ok ? 'Workout updated' : 'Error',
    },
  ];
}
