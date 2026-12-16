/**
 * Single shortcut registry for the application. Menus, buttons, tooltips and
 * keyboard subscriptions read from here so no view file invents a key binding.
 * See docs/principles/keyboard-first.md.
 */

export type SequenceShortcutSpec = {
  readonly keys: readonly [string, ...ReadonlyArray<string>];
  readonly display: string;
  readonly label: string;
  readonly scope: 'global';
  readonly whileTyping: false;
};

export type KeyShortcutSpec = {
  readonly key: string;
  readonly mod?: boolean;
  readonly shift?: boolean;
  readonly display: string;
  readonly label: string;
  readonly scope: 'global';
  readonly whileTyping: boolean;
};

export const appShortcuts = {
  'auth.signIn': {
    keys: ['g', 'i'],
    display: 'G I',
    label: 'Sign in',
    scope: 'global',
    whileTyping: false,
  } satisfies SequenceShortcutSpec,
  'auth.signUp': {
    keys: ['g', 'u'],
    display: 'G U',
    label: 'Sign up',
    scope: 'global',
    whileTyping: false,
  } satisfies SequenceShortcutSpec,
  'auth.signOut': {
    key: 'o',
    mod: true,
    shift: true,
    display: 'Mod+Shift+O',
    label: 'Sign out',
    scope: 'global',
    whileTyping: false,
  } satisfies KeyShortcutSpec,
  'workspace.save': {
    key: 'Enter',
    mod: true,
    display: 'Mod+Enter',
    label: 'Save changes',
    scope: 'global',
    whileTyping: true,
  } satisfies KeyShortcutSpec,
  'workspace.search': {
    key: '/',
    display: '/',
    label: 'Search this list',
    scope: 'global',
    whileTyping: false,
  } satisfies KeyShortcutSpec,
  'reply.send': {
    key: 'Enter',
    mod: true,
    display: 'Mod+Enter',
    label: 'Send the reply',
    scope: 'global',
    whileTyping: true,
  } satisfies KeyShortcutSpec,
  'auth.submit': {
    key: 'Enter',
    mod: true,
    display: 'Mod+Enter',
    label: 'Submit auth form',
    scope: 'global',
    whileTyping: true,
  } satisfies KeyShortcutSpec,
} as const;
