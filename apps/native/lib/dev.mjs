const child = Bun.spawn(
  [
    'bun',
    'x',
    '--no-install',
    'expo',
    'start',
    '--dev-client',
    '--port',
    process.env.PORT ?? '8081',
  ],
  {
    cwd: new URL('..', import.meta.url).pathname,
    env: {
      ...process.env,
      EXPO_NO_TYPESCRIPT_SETUP: '1',
      EXPO_PUBLIC_API_ORIGIN:
        process.env.DEV_API_URL ?? process.env.EXPO_PUBLIC_API_ORIGIN ?? 'http://localhost:4000',
    },
    stdin: 'inherit',
    stdout: 'inherit',
    stderr: 'inherit',
  },
);
process.on('SIGTERM', () => child.kill('SIGTERM'));
process.on('SIGINT', () => child.kill('SIGINT'));
process.exitCode = await child.exited;
