/**
 * The edit rules of a one-time code field, as the `input-otp` library has
 * them. Both hosts use them: the web host over the selection of its hidden
 * input, native over the text its hidden input reports.
 */

type OtpDirection = 'forward' | 'backward' | 'none';

/** A caret or a range inside the hidden input, as `selectionStart`, `selectionEnd` and `selectionDirection` report it. */
export type OtpCaret = {
  readonly start: number | null;
  readonly end: number | null;
  readonly direction: string | null;
};

export type OtpSelection = {
  /** What the model learns: the range the field draws as the active slots. */
  readonly start: number | null;
  readonly end: number | null;
  readonly direction: string | null;
  /** The range to select in the hidden input, when the rule moves it; `undefined` leaves it alone. */
  readonly select:
    | { readonly start: number; readonly end: number; readonly direction: OtpDirection | undefined }
    | undefined;
};

type Target = { start: number; end: number; direction: OtpDirection | undefined };

/** The one character the hidden input selects for a single caret, `undefined` when the caret stays. */
function targetOf(
  caretStart: number,
  caretEnd: number,
  valueLength: number,
  maxLength: number,
  previous: OtpCaret,
): Target | undefined {
  const isInsertMode = caretStart === valueLength && valueLength < maxLength;
  if (caretStart !== caretEnd || isInsertMode) {
    return undefined;
  }
  if (caretStart === 0) {
    return { start: 0, end: 1, direction: 'forward' };
  }
  if (caretStart === maxLength) {
    return { start: caretStart - 1, end: caretStart, direction: 'backward' };
  }
  if (maxLength <= 1 || valueLength <= 1) {
    return undefined;
  }
  if (previous.start === null || previous.end === null) {
    return { start: caretStart, end: caretStart + 1, direction: undefined };
  }
  const direction = caretStart < previous.end ? 'backward' : 'forward';
  const wasInserting = previous.start === previous.end && previous.start < maxLength;
  const offset = direction === 'backward' && !wasInserting ? -1 : 0;
  return { start: offset + caretStart, end: offset + caretStart + 1, direction };
}

/**
 * The library's `selectionchange` rule: the hidden input always keeps one
 * character selected, so the active slot is the slot of that character.
 * A caret at the start selects the first character, a caret at the end the
 * last one, and a caret between two characters selects the one it moved
 * toward. A caret that appends (at the end of a value shorter than
 * `maxLength`) stays a caret.
 */
export function otpSelection(
  current: OtpCaret,
  value: string,
  maxLength: number,
  previous: OtpCaret,
): OtpSelection {
  const { start: caretStart, end: caretEnd } = current;
  const target =
    value.length !== 0 && caretStart !== null && caretEnd !== null
      ? targetOf(caretStart, caretEnd, value.length, maxLength, previous)
      : undefined;
  const select = target !== undefined && target.start !== target.end ? target : undefined;
  return {
    start: select?.start ?? caretStart,
    end: select?.end ?? caretEnd,
    direction: select?.direction ?? current.direction,
    select,
  };
}

/** The caret a focus puts in the hidden input: the last character, or the end of a shorter value. */
export function otpFocusRange(value: string, maxLength: number) {
  return { start: Math.min(value.length, maxLength - 1), end: value.length };
}

/** A pattern the browser can't compile is ignored, as the `pattern` attribute ignores it. */
function matches(pattern: string, value: string) {
  try {
    return new RegExp(pattern, 'u').test(value);
  } catch {
    return true;
  }
}

/** Whether `value` matches the field's pattern. An empty value always does, as the library has it. */
export function otpAccepts(value: string, pattern?: string): boolean {
  return value.length === 0 || pattern === undefined || matches(pattern, value);
}

/** The value a typed edit leaves, or `undefined` when the pattern refuses it. */
export function otpEdited(raw: string, maxLength: number, pattern?: string) {
  const next = raw.slice(0, maxLength);
  return otpAccepts(next, pattern) ? next : undefined;
}

/**
 * The value a paste leaves: `content` replaces the selected range (or goes at
 * the caret), is cut to `maxLength`, and `undefined` when the pattern
 * refuses the result.
 */
export function otpPasted(
  current: string,
  content: string,
  range: { readonly start: number; readonly end: number },
  maxLength: number,
  pattern?: string,
) {
  const next = (current.slice(0, range.start) + content + current.slice(range.end)).slice(
    0,
    maxLength,
  );
  return otpAccepts(next, pattern) ? next : undefined;
}

/**
 * The value a native text edit leaves. Native reports the whole text, never
 * a paste event, so a text that grew by more than one character at the end
 * is read as a paste and goes through `transform`.
 */
export function otpTyped(
  raw: string,
  current: string,
  options: {
    readonly maxLength: number;
    readonly pattern: string | undefined;
    readonly transform: ((content: string) => string) | undefined;
  },
) {
  const { maxLength, pattern, transform } = options;
  const grew = raw.length - current.length > 1;
  if (transform === undefined || !grew) {
    return otpEdited(raw, maxLength, pattern);
  }
  const text = raw.startsWith(current)
    ? current + transform(raw.slice(current.length))
    : transform(raw);
  return otpEdited(text, maxLength, pattern);
}
