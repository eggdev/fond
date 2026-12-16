import { Option } from 'effect';

const decode = (text: string) =>
  text
    .replaceAll('&quot;', '"')
    .replaceAll('&apos;', "'")
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&amp;', '&');

/**
 * The active test cases in Bun's JUnit report, shared by timing and quarantine tools.
 * @yields {object} Each non-skipped case with its timing and failure status.
 */
export function* testCases(junit: string) {
  for (const match of junit.matchAll(/<testcase\b([^>]*?)(\/>|>([\s\S]*?)<\/testcase>)/gu)) {
    const body = match[3] ?? '';
    if (body.includes('<skipped')) {
      continue;
    }
    const attribute = (name: string) =>
      decode(
        new RegExp(`\\s${name}="([^"]*)"`, 'u').exec(
          Option.getOrThrow(Option.fromUndefinedOr(match[1])),
        )?.[1] ?? '',
      );
    yield {
      file: attribute('file'),
      name: attribute('name'),
      classname: attribute('classname'),
      seconds: Number(attribute('time')) || 0,
      failed: body.includes('<failure') || body.includes('<error'),
    };
  }
}
