import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const blockModelArenaMeta = {
  component: 'blockModelArena',
  whenNotToUse: [],
  aliases: ['model comparison', 'side by side eval', 'blind vote', 'LLM leaderboard'],
  example:
    "blockModelArena(h, { key: 'model-arena', title: 'Model arena', subtitle: 'Staff votes, this month', models: model.models, standings: model.standings, presets: model.presets, round: model.round, vote: model.vote, votePending: model.voting, empty: { title: 'No votes yet' }, onRun: (prompt) => Message.Run({ prompt }), onStop: () => Message.Stop(), onVote: (vote) => Message.Vote({ vote }), onNextRound: () => Message.NextRound() })",
} satisfies ComponentMeta;
