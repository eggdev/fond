/** Supported journey formats and the hosts that execute them. */
export const journeyKinds = [['.journey.ts', ['web', 'native']]] as const;

/** Journey IDs and core goals from source declarations; no host filesystem policy. */
export function journeysPresent(sources: ReadonlyArray<{ file: string; source: string }>) {
  const names = new Set<string>();
  for (const { file, source } of sources) {
    const kind = journeyKinds.find(([suffix]) => file.endsWith(suffix));
    if (!kind) {
      continue;
    }
    names.add((file.split('/').at(-1) ?? file).slice(0, -kind[0].length));
    const core = /^\s*(?:\*|#)\s*Core:\s*(\S+)/mu.exec(source);
    if (core?.[1]) {
      names.add(core[1]);
    }
  }
  return names;
}

/** Product goals used by Effect Schema configuration and journey verification. */
export const coreJourneys = [
  'sign-up',
  'sign-in',
  'onboarding',
  'profile-management',
  'billing-and-checkout',
  'roles-and-access',
  'account-security',
  'contact-support',
] as const;
