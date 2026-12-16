import { codeBlock } from '@repo/design-system/ui/native/code-block';
import { codeTabs } from '@repo/design-system/ui/native/code-tabs';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

const program = `import { Effect } from 'effect'

const program = Effect.succeed(42)

Effect.runPromise(program).then(console.log)`;

const tabs = [
  {
    label: 'TypeScript',
    lang: 'ts',
    code: `import { Effect } from 'effect'

const program = Effect.gen(function* () {
  const user = yield* fetchUser('42')
  return user.name
})`,
  },
  {
    label: 'Python',
    lang: 'py',
    code: `def greet(name: str) -> str:
    return f"Hello, {name}"

print(greet("world"))`,
  },
  {
    label: 'Shell',
    lang: 'sh',
    code: `npm install effect
npm run dev
npm run build
npm run test -- --watch
git commit -m "ship it"`,
  },
];

export const galleryCode = <M>(h: ThemedH<M>) => ({
  'code-block': () =>
    h.view.children(
      codeBlock(h, { key: 'install', code: 'bun add effect' }),
      codeBlock(h, {
        key: 'program',
        code: program,
        filename: 'program.ts',
        language: 'ts',
        showLineNumbers: true,
      }),
    ),
  'code-tabs': () => codeTabs(h, { key: 'demo', tabs }),
});
