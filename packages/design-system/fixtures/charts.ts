/**
 * Sample rows for the cartesian charts, for the gallery, the tests and the
 * journeys. A chart never reads these itself: the caller passes them as `data`.
 */

/** Visitors by month on each platform and other devices, with a month-on-month change that dips below zero. */
export const monthlyVisitors = [
  { month: 'January', desktop: 186, mobile: 80, other: 45, change: 186 },
  { month: 'February', desktop: 305, mobile: 200, other: 100, change: 205 },
  { month: 'March', desktop: 237, mobile: 120, other: 150, change: -207 },
  { month: 'April', desktop: 73, mobile: 190, other: 50, change: 173 },
  { month: 'May', desktop: 209, mobile: 130, other: 100, change: -209 },
  { month: 'June', desktop: 214, mobile: 140, other: 160, change: 214 },
] as const;

/** Visitors by browser, each with its fixed categorical slot. */
export const browserVisitors = [
  { browser: 'Chrome', visitors: 275, token: 'data-1' },
  { browser: 'Safari', visitors: 200, token: 'data-2' },
  { browser: 'Firefox', visitors: 187, token: 'data-3' },
  { browser: 'Edge', visitors: 173, token: 'data-4' },
  { browser: 'Other', visitors: 90, token: 'data-5' },
] as const;

/** Minutes of exercise a day by activity. */
export const activityMinutes = [
  { date: '2024-07-15', running: 450, swimming: 300 },
  { date: '2024-07-16', running: 380, swimming: 420 },
  { date: '2024-07-17', running: 520, swimming: 120 },
  { date: '2024-07-18', running: 140, swimming: 550 },
  { date: '2024-07-19', running: 600, swimming: 350 },
  { date: '2024-07-20', running: 480, swimming: 400 },
] as const;
