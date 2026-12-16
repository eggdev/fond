export const clipboardSamples = {
  install: {
    key: 'install',
    value: 'npm i effect',
    attrs: { 'aria-label': 'Copy install command' },
  },
  short: { key: 'short', value: 'short', timeout: 500, attrs: { 'aria-label': 'Copy short' } },
  denied: {
    key: 'denied',
    value: 'denied',
    attrs: { 'aria-label': 'Copy denied' },
    writeText: () => Promise.reject(new Error('Clipboard permission denied')),
  },
  apiKey: { key: 'api-key', id: 'api-key', label: 'API key', value: 'sk_live_abc123' },
  repository: {
    key: 'repo',
    id: 'repo',
    label: 'Repository',
    value: 'git@example.com:lv/clutch.git',
  },
} as const;
