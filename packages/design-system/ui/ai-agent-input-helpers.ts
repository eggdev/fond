import type {
  AiAgentInputEnhancer,
  AiAgentInputSkillOption,
} from '@repo/design-system/ui/ai-agent-input-options';
import * as AiAgentInputOptions from '@repo/design-system/ui/ai-agent-input-options';

/** Registry of custom `onEnhance` callbacks keyed by component instance id. */
const enhancers = new Map<string, AiAgentInputEnhancer>();

export function registerAiAgentEnhancer(
  instance: string,
  enhancer: AiAgentInputEnhancer | undefined,
): void {
  if (enhancer === undefined) {
    enhancers.delete(instance);
  } else {
    enhancers.set(instance, enhancer);
  }
}

const mockEnhance =
  (delayMs: number): AiAgentInputEnhancer =>
  (_prompt, signal) =>
    new Promise((resolve, reject) => {
      if (signal?.aborted) {
        reject(new Error('Aborted'));
        return;
      }
      const timer = setTimeout(() => {
        if (signal?.aborted) {
          reject(new Error('Aborted'));
        } else {
          resolve(AiAgentInputOptions.defaultEnhancedPrompt);
        }
      }, delayMs);
      signal?.addEventListener(
        'abort',
        () => {
          clearTimeout(timer);
          reject(new Error('Aborted'));
        },
        { once: true },
      );
    });

export function resolveAiAgentEnhancer(instance: string, delayMs: number): AiAgentInputEnhancer {
  return enhancers.get(instance) ?? mockEnhance(delayMs);
}

const SLASH_PATTERN = /(?:^|\s)\/([^\s/]*)$/u;

export function detectSlashToken(value: string): {
  readonly open: boolean;
  readonly query: string;
} {
  const match = SLASH_PATTERN.exec(value);
  if (match === null) {
    return { open: false, query: '' };
  }
  return { open: true, query: match[1] ?? '' };
}

export function stripSlashToken(value: string): string {
  const match = SLASH_PATTERN.exec(value);
  if (match === null) {
    return value;
  }
  const token = `/${match[1] ?? ''}`;
  const start = value.length - token.length;
  return value.slice(0, start).trimEnd();
}

export function filterSlashSkills(
  skills: ReadonlyArray<AiAgentInputSkillOption>,
  query: string,
): ReadonlyArray<AiAgentInputSkillOption> {
  const needle = query.toLowerCase();
  return skills.filter((skill) => skill.name.toLowerCase().includes(needle));
}

export function skillNameById(skills: ReadonlyArray<AiAgentInputSkillOption>, id: string): string {
  return skills.find((skill) => skill.id === id)?.name ?? id;
}

export function hasPromptContent(model: {
  readonly value: string;
  readonly skills: ReadonlyArray<string>;
}): boolean {
  return model.value.trim().length > 0 || model.skills.length > 0;
}

export function formatPrompt(
  value: string,
  activeSkills: ReadonlyArray<string>,
  allSkills: ReadonlyArray<AiAgentInputSkillOption>,
): string {
  const prefix = activeSkills.map((id) => `/${skillNameById(allSkills, id)}`).join(' ');
  const trimmed = value.trim();
  if (prefix.length === 0) {
    return trimmed;
  }
  if (trimmed.length === 0) {
    return prefix;
  }
  return `${prefix} ${trimmed}`;
}
