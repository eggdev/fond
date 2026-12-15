import { codeBlock } from '@repo/design-system/ui/web/code-block';
import { codeTabs } from '@repo/design-system/ui/web/code-tabs';
import type { Html } from 'effect/ui/html';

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

export const galleryCode = <M>(h: Html.H<M>) => ({
  'code-block': () =>
    h.div
      .attr('style', 'display:flex;flex-direction:column;gap:24px;width:560px;max-width:100%')
      .children(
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
