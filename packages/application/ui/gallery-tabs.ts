export const accountTabs = [
  { value: 'account', label: 'Account', content: 'Make changes to your account here.' },
  { value: 'password', label: 'Password', content: 'Change your password here.' },
  { value: 'billing', label: 'Billing', content: 'Billing details.', disabled: true },
] as const;
export const rangeTabs = [
  { value: 'day', label: 'Day', content: 'Today' },
  { value: 'week', label: 'Week', content: 'This week' },
  { value: 'month', label: 'Month', content: 'This month' },
] as const;
