import { expect, test } from 'bun:test';

import * as TimePickerState from '@repo/design-system/ui/time-picker-state';

test('a time reads as 12-hour fields and back', () => {
  expect(TimePickerState.fieldsOf('17:45')).toEqual({ hours: 5, minutes: 45, period: 'PM' });
  expect(TimePickerState.fieldsOf('00:05')).toEqual({ hours: 12, minutes: 5, period: 'AM' });
  expect(TimePickerState.timeOf(5, 45, 'PM')).toBe('17:45');
  expect(TimePickerState.timeOf(12, 0, 'AM')).toBe('00:00');
});

test('a caller with value and onChange owns the time; value alone only seeds it', () => {
  const kept = { hours: 9, minutes: 30, period: 'AM' } as const;
  const owned = TimePickerState.timePickerProps({
    value: '17:45',
    onChange: (value: string) => value,
  });
  expect(owned.controlled).toBe(true);
  expect(TimePickerState.shownTime(owned, kept)).toEqual({ hours: 5, minutes: 45, period: 'PM' });
  const seeded = TimePickerState.timePickerProps({ value: '17:45' });
  expect(seeded.controlled).toBe(false);
  expect(TimePickerState.shownTime(seeded, kept)).toEqual(kept);
  expect(seeded.labels.hours).toBe('Hours');
  expect(TimePickerState.timePickerProps({ labels: { hours: 'Stunden' } }).labels.hours).toBe(
    'Stunden',
  );
});
