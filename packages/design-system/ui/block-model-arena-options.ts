import type { AiModel } from '@repo/design-system/ui/block-ai-options';
import type { BlockStatusOptions } from '@repo/design-system/ui/block-analytics';

/** One of the two answers of a round: what has arrived so far and where it stands. */
export type ArenaAnswer = {
  readonly modelId: string;
  /** The words so far. The caller grows it as the answer streams in. */
  readonly text: string;
  /** `thinking` before the first word, `writing` while words arrive, then `done`, `stopped` or `error`. */
  readonly status: 'thinking' | 'writing' | 'done' | 'stopped' | 'error';
};

/** One prompt sent to two hidden models. */
export type ArenaRound = {
  readonly prompt: string;
  readonly a: ArenaAnswer;
  readonly b: ArenaAnswer;
};

/** A vote on a finished round. */
export type ArenaVote = 'a' | 'b' | 'tie';

/** A model's place on the leaderboard. */
export type ArenaStanding = {
  readonly modelId: string;
  readonly rating: number;
  readonly votes: number;
};

/** A prompt the person can start from. */
export type ArenaPreset = { readonly label: string; readonly prompt: string };

/** The words of the arena, in English by default. `{name}` slots are filled in. */
export const blockModelArenaLabels = {
  leaderboard: 'Leaderboard',
  voteOne: '{votes} vote',
  voteMany: '{votes} votes',
  rank: '{model}, rating {rating}, {votes}',
  hideNames: 'Hide model names until I vote',
  prompt: 'Prompt',
  placeholder: 'Write a prompt for both models',
  run: 'Run',
  stop: 'Stop',
  stopHint: 'Stop (Escape)',
  examples: 'Example prompts',
  answer: 'Answer {side}',
  hiddenModel: 'Hidden model',
  thinking: 'Thinking',
  writing: 'Writing',
  done: 'Done',
  stopped: 'Stopped',
  failed: 'No answer',
  idleBody: 'Run a prompt to see this answer.',
  failedBody: 'This model did not answer. Run the prompt again.',
  runAgain: 'Run again',
  vote: 'Vote',
  aBetter: 'Pick A',
  tie: 'Call a tie',
  bBetter: 'Pick B',
  voting: 'Saving your vote',
  nextRound: 'Start next round',
  votedTie: 'You called it a tie.',
  votedFor: 'You picked {model}.',
  bothThinking: 'Both models are thinking',
  bothWriting: 'Both models are writing',
  ready: 'Both answers are ready. Vote for the better one.',
  retry: 'Try again',
  loading: 'Loading the leaderboard',
  error: 'The leaderboard did not load. Try again.',
};
export type BlockModelArenaLabels = {
  readonly [K in keyof typeof blockModelArenaLabels]: string;
};

/**
 * The options of `BlockModelArena`. Web and native take the same shape. The
 * caller runs each round: it answers `onRun` with a `round` whose answers
 * grow word by word, `onStop` by marking them stopped, and `onVote` with the
 * new `standings`. `status` and `empty` describe the leaderboard.
 */
export type BlockModelArenaOptions<M> = BlockStatusOptions<M> & {
  /** Tells two arenas in one view apart. */
  readonly key?: string | undefined;
  readonly className?: string | undefined;
  /** Such as `Model arena`. */
  readonly title: string;
  /** Whose votes the leaderboard counts, such as `Staff votes, this month`. */
  readonly subtitle?: string | undefined;
  /** The models the standings and answers name, in a fixed order that gives each its color. */
  readonly models: ReadonlyArray<AiModel>;
  readonly standings: ReadonlyArray<ArenaStanding>;
  readonly presets?: ReadonlyArray<ArenaPreset> | undefined;
  /** The round on screen. Left out, the answers wait for a prompt. */
  readonly round?: ArenaRound | undefined;
  /** The vote on the round on screen, once the person voted. */
  readonly vote?: ArenaVote | undefined;
  /** The vote waits for the server. */
  readonly votePending?: boolean | undefined;
  /** The prompt in the field at first. */
  readonly defaultPrompt?: string | undefined;
  /** Whether the names start hidden until a vote. Default `true`. */
  readonly defaultHideNames?: boolean | undefined;
  readonly labels?: Partial<BlockModelArenaLabels> | undefined;
  /** Run the prompt on two models. Answer with a new `round`. */
  readonly onRun?: ((prompt: string) => M | undefined) | undefined;
  /** Stop the answers that are still coming. */
  readonly onStop?: (() => M | undefined) | undefined;
  readonly onVote?: ((vote: ArenaVote) => M | undefined) | undefined;
  /** Clear the round for the next prompt. */
  readonly onNextRound?: (() => M | undefined) | undefined;
};
