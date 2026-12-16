// cmdk's `commandScore`, unchanged: how well a search matches an item's value.
const SCORE_CONTINUE_MATCH = 1;
const SCORE_SPACE_WORD_JUMP = 0.9;
const SCORE_NON_SPACE_WORD_JUMP = 0.8;
const SCORE_CHARACTER_JUMP = 0.17;
const SCORE_TRANSPOSITION = 0.1;
const PENALTY_SKIPPED = 0.999;
const PENALTY_CASE_MISMATCH = 0.9999;
const PENALTY_NOT_COMPLETE = 0.99;
const IS_GAP = /[\\/_+.#"@[({&]/u;
const COUNT_GAPS = /[\\/_+.#"@[({&]/gu;
const IS_SPACE = /[\s-]/u;
const COUNT_SPACE = /[\s-]/gu;

type Inputs = {
  readonly string: string;
  readonly abbreviation: string;
  readonly lowerString: string;
  readonly lowerAbbreviation: string;
  readonly memo: Map<string, number>;
};

function jumped(inputs: Inputs, stringIndex: number, index: number, abbreviationIndex: number) {
  const { string, abbreviation } = inputs;
  const previous = string.charAt(index - 1);
  let factor: number;
  if (index === stringIndex) {
    factor = SCORE_CONTINUE_MATCH;
  } else if (IS_GAP.test(previous)) {
    const breaks = string.slice(stringIndex, index - 1).match(COUNT_GAPS);
    factor = SCORE_NON_SPACE_WORD_JUMP;
    if (breaks && stringIndex > 0) {
      factor *= PENALTY_SKIPPED ** breaks.length;
    }
  } else if (IS_SPACE.test(previous)) {
    const breaks = string.slice(stringIndex, index - 1).match(COUNT_SPACE);
    factor = SCORE_SPACE_WORD_JUMP;
    if (breaks && stringIndex > 0) {
      factor *= PENALTY_SKIPPED ** breaks.length;
    }
  } else {
    factor = SCORE_CHARACTER_JUMP;
    if (stringIndex > 0) {
      factor *= PENALTY_SKIPPED ** (index - stringIndex);
    }
  }
  return string.charAt(index) === abbreviation.charAt(abbreviationIndex)
    ? factor
    : factor * PENALTY_CASE_MISMATCH;
}

function scoreOf(inputs: Inputs, stringIndex: number, abbreviationIndex: number): number {
  const { string, abbreviation, lowerString, lowerAbbreviation, memo } = inputs;
  if (abbreviationIndex === abbreviation.length) {
    return stringIndex === string.length ? SCORE_CONTINUE_MATCH : PENALTY_NOT_COMPLETE;
  }
  const memoKey = `${stringIndex},${abbreviationIndex}`;
  const known = memo.get(memoKey);
  if (known !== undefined) {
    return known;
  }
  const abbreviationChar = lowerAbbreviation.charAt(abbreviationIndex);
  const nextChar = lowerAbbreviation.charAt(abbreviationIndex + 1);
  let index = lowerString.indexOf(abbreviationChar, stringIndex);
  let highScore = 0;
  while (index >= 0) {
    let score = scoreOf(inputs, index + 1, abbreviationIndex + 1);
    if (score > highScore) {
      score *= jumped(inputs, stringIndex, index, abbreviationIndex);
    }
    if (
      (score < SCORE_TRANSPOSITION && lowerString.charAt(index - 1) === nextChar) ||
      (nextChar === abbreviationChar && lowerString.charAt(index - 1) !== abbreviationChar)
    ) {
      const transposed = scoreOf(inputs, index + 1, abbreviationIndex + 2);
      if (transposed * SCORE_TRANSPOSITION > score) {
        score = transposed * SCORE_TRANSPOSITION;
      }
    }
    highScore = Math.max(highScore, score);
    index = lowerString.indexOf(abbreviationChar, index + 1);
  }
  memo.set(memoKey, highScore);
  return highScore;
}

const formatInput = (value: string) => value.toLowerCase().replaceAll(COUNT_SPACE, ' ');

/** cmdk's default filter: how well `search` matches `value` (and `keywords`). */
export function commandScore(value: string, search: string, keywords?: ReadonlyArray<string>) {
  const string = keywords && keywords.length > 0 ? `${value} ${keywords.join(' ')}` : value;
  return scoreOf(
    {
      string,
      abbreviation: search,
      lowerString: formatInput(string),
      lowerAbbreviation: formatInput(search),
      memo: new Map(),
    },
    0,
    0,
  );
}
