import { describe, expect, test } from 'bun:test';

import * as InputOtpSelection from '@repo/design-system/ui/input-otp-selection';

const caret = (start: number, end = start, direction: string | null = 'none') => ({
  start,
  end,
  direction,
});
const none = caret(0);
const digitsOnly = (text: string) => text.replaceAll(/\D/gu, '');

describe('otpSelection', () => {
  test('an empty value selects nothing and reports the caret as it is', () => {
    const next = InputOtpSelection.otpSelection(caret(0), '', 6, none);
    expect(next.select).toBeUndefined();
    expect(next.start).toBe(0);
    expect(next.end).toBe(0);
  });

  test('a caret at the start selects the first character', () => {
    const next = InputOtpSelection.otpSelection(caret(0), '123', 6, none);
    expect(next.select).toEqual({ start: 0, end: 1, direction: 'forward' });
    expect([next.start, next.end]).toEqual([0, 1]);
  });

  test('a caret at the end of a full value selects the last character', () => {
    const next = InputOtpSelection.otpSelection(caret(6), '123456', 6, caret(5));
    expect(next.select).toEqual({ start: 5, end: 6, direction: 'backward' });
  });

  test('a caret that appends to a short value stays a caret', () => {
    const next = InputOtpSelection.otpSelection(caret(3), '123', 6, caret(2));
    expect(next.select).toBeUndefined();
    expect([next.start, next.end]).toEqual([3, 3]);
  });

  test('a caret moved left between characters selects the one it moved toward', () => {
    const next = InputOtpSelection.otpSelection(caret(2), '123456', 6, caret(3, 4));
    expect(next.select).toEqual({ start: 1, end: 2, direction: 'backward' });
  });

  test('a caret moved right between characters selects the next one', () => {
    const next = InputOtpSelection.otpSelection(caret(3), '123456', 6, caret(1, 2));
    expect(next.select).toEqual({ start: 3, end: 4, direction: 'forward' });
  });

  test('a range is left alone', () => {
    const next = InputOtpSelection.otpSelection(caret(1, 4), '123456', 6, none);
    expect(next.select).toBeUndefined();
    expect([next.start, next.end]).toEqual([1, 4]);
  });

  test('a one-slot field never moves the selection between characters', () => {
    expect(InputOtpSelection.otpSelection(caret(0), '1', 1, none).select).toEqual({
      start: 0,
      end: 1,
      direction: 'forward',
    });
  });
});

describe('otpFocusRange', () => {
  test('focuses the end of a short value and the last slot of a full one', () => {
    expect(InputOtpSelection.otpFocusRange('', 6)).toEqual({ start: 0, end: 0 });
    expect(InputOtpSelection.otpFocusRange('123', 6)).toEqual({ start: 3, end: 3 });
    expect(InputOtpSelection.otpFocusRange('123456', 6)).toEqual({ start: 5, end: 6 });
  });
});

describe('otpAccepts and otpEdited', () => {
  test('an empty value always matches, any other must match the pattern', () => {
    expect(InputOtpSelection.otpAccepts('', '^[0-9]+$')).toBe(true);
    expect(InputOtpSelection.otpAccepts('12', '^[0-9]+$')).toBe(true);
    expect(InputOtpSelection.otpAccepts('1a', '^[0-9]+$')).toBe(false);
    expect(InputOtpSelection.otpAccepts('1a')).toBe(true);
  });

  test('an edit is cut to the length and refused when the pattern fails', () => {
    expect(InputOtpSelection.otpEdited('1234567', 6)).toBe('123456');
    expect(InputOtpSelection.otpEdited('12a', 6, '^[0-9]+$')).toBeUndefined();
    expect(InputOtpSelection.otpEdited('', 6, '^[0-9]+$')).toBe('');
  });
});

describe('otpPasted', () => {
  const digits = '^[0-9]+$';
  test('text replaces the selected range and is cut to the length', () => {
    expect(InputOtpSelection.otpPasted('12', '3456789', { start: 2, end: 2 }, 6)).toBe('123456');
    expect(InputOtpSelection.otpPasted('123456', '99', { start: 1, end: 3 }, 6)).toBe('199456');
  });

  test('a paste the pattern refuses changes nothing', () => {
    expect(
      InputOtpSelection.otpPasted('12', 'ab', { start: 2, end: 2 }, 6, digits),
    ).toBeUndefined();
  });
});

describe('otpTyped', () => {
  const options = { maxLength: 6, pattern: '^[0-9]+$', transform: undefined };

  test('one more character is an edit', () => {
    expect(InputOtpSelection.otpTyped('123', '12', options)).toBe('123');
    expect(InputOtpSelection.otpTyped('12a', '12', options)).toBeUndefined();
  });

  test('a longer text without a transformer is cut and checked as typed', () => {
    expect(InputOtpSelection.otpTyped('12345678', '', options)).toBe('123456');
  });

  test('text that grew by more than one character is a paste and goes through the transformer', () => {
    const paste = { ...options, transform: digitsOnly };
    expect(InputOtpSelection.otpTyped('12 34 56', '', paste)).toBe('123456');
    expect(InputOtpSelection.otpTyped('12ab34', '12', paste)).toBe('1234');
    // A text that does not start with the old one replaces it.
    expect(InputOtpSelection.otpTyped('9-9-9', '12', paste)).toBe('999');
  });

  test('one typed character does not go through the transformer', () => {
    const paste = { ...options, pattern: undefined, transform: () => 'x' };
    expect(InputOtpSelection.otpTyped('12a', '12', paste)).toBe('12a');
  });
});
