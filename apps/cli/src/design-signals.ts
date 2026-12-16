export const remedies = {
  'choice-control':
    'Choose by task and platform. Compare visible choices, a contextual picker and search.',
  'chat-actions':
    'Exercise each result action. Check its target, refusal, retry and final receipt in the same turn.',
  'header-count':
    'Check for two visible navigation headers on one screen. Keep one shared toolbar.',
  'header-alignment':
    'Left-align the shared title at the leading edge. Check narrow and long titles.',
  'assistant-header':
    'Keep chat header-free. Move conversation actions into the thread or composer.',
  'mobile-detail':
    'Try a form sheet from lists and chat. Preserve the source, permissions and pending edits.',
  'row-actions':
    'Give editable properties direct controls and a keyboard and touch equivalent for row actions.',
  'return-state':
    'Restore the query, focus, draft and position on return. Reset only on a deliberate context change.',
  'gesture-access':
    'Keep scrolling and platform back gestures usable. Pair swipes with a visible control and protect unsaved edits.',
} as const;
export type Rule = keyof typeof remedies;

export type Source = 'guidance' | 'implementation' | 'tests';

export const review = [
  'Static leads only. Trace the shared component and both entry points before changing a rule.',
  'Preserve project guarantees. Compare each invariant with its journey and run the relevant checks.',
  'Open the same record from list, search and conversation. Compare the phone sheet, available actions and return position.',
  'Scroll the sheet, cancel a swipe and check the draft. Dismiss and check the original list position.',
  'Activate editable row icons and compare the keyboard and context menus. Check read-only access separately.',
  'Run a chat action through refusal and recovery. Verify one change on the intended record and a matching receipt. No tests ran in this audit.',
];

function centeredTitle(line: string, docs: boolean, block: string) {
  if (docs) {
    return /(?:title|heading|header)s?\b.{0,45}\b(?:in the middle|cent(?:er|re)(?:ed|d)?)\b|\bcent(?:er|re)(?:ed|d)?\b.{0,30}\b(?:titles?|headers?|headings?)\b/iu.test(
      line,
    );
  }
  if (/headerTitleAlign\s*:\s*['"]center|centerTitle\s*:\s*true/iu.test(line)) {
    return true;
  }
  return (
    /(?:justify-?content|text-?align)\s*:\s*(?:\{\s*default:\s*)?['"]?center|(?:text|justify)-center/iu.test(
      line,
    ) &&
    /\b(?:app[-_ ]?bar|tool[-_ ]?bar|(?:app|screen|page|navigation|stack)?header|(?:page|screen|navigation|bar)[-_ ]?title)/iu.test(
      `${block} ${line}`,
    )
  );
}

export function mistakeDepth(raw: string, current: number) {
  const heading = /^(#+)\s+(.+)/u.exec(raw);
  const depth = heading?.[1]?.length;
  if (!depth || (current > 0 && depth > current)) {
    return current;
  }
  return /\b(?:mistakes|anti-patterns|what to avoid)\b/iu.test(raw) ? depth : 0;
}

// Track the owning style when a responsive declaration spans several lines.
export function styleBlock(current: string, line: string) {
  if (/^\s{0,2}(?:[\w-]+\s*:|[.#]?[\w-]+)\s*\{\s*$/u.test(line)) {
    return line;
  }
  return /^\s{0,2}\}/u.test(line) ? '' : current;
}

function controlSignals(file: string, line: string, docs: boolean): Rule[] {
  const hits: Rule[] = [];
  if (
    docs &&
    /\b(?:six|6) (?:or more|to (?:about )?(?:fifteen|15)) options\b.{0,32}\bselect\b/iu.test(line)
  ) {
    hits.push('choice-control');
  }
  if (
    !docs &&
    /(?:chat|assistant|conversation)/iu.test(file) &&
    /\b(?:onClick|onPress|onAction)\s*[:=]\s*\{?\s*\(\s*\)\s*=>\s*\{\s*\}/u.test(line)
  ) {
    hits.push('chat-actions');
  }
  if (
    !docs &&
    /\b(?:editable|canEdit)\b(?:\s*[:=]\s*\{?true\}?)?\s+[^>]{0,70}\b(?:pointerEvents=['"]none['"]|aria-disabled=\{true\})/u.test(
      line,
    )
  ) {
    hits.push('row-actions');
  }
  return hits;
}

export function signals(file: string, line: string, source: Source, block: string): Rule[] {
  const hits: Rule[] = [];
  const docs = source === 'guidance';
  if (
    docs &&
    /\b(?:avoid|never|remove|reject|flag|without|no|not|don't|don’t|instead of)\b/iu.test(line)
  ) {
    return hits;
  }
  hits.push(...controlSignals(file, line, docs));
  if (centeredTitle(line, docs, block)) {
    hits.push('header-alignment');
  }
  if (
    docs
      ? /(?:every|all) screens?.{0,36}(?:must |always )?(?:have|has|show|include|use|require)s? (?:a |the )?(?:shared )?header|(?:assistant|chat|conversation).{0,35}(?:has|have|needs?|shows?|requires?|uses?|includes?) (?:a |the )?(?:shared )?header/iu.test(
          line,
        )
      : /chat|assistant|conversation/iu.test(file) &&
        /<(?:(?:App|Page|Screen|Chat|Conversation)?Header\b|header\b)|headerShown\s*:\s*true|\bheading\(\)|\b(?:styles|s)\.header(?:\.view)?\)\)?\.children\(/u.test(
          line,
        )
  ) {
    hits.push('assistant-header');
  }
  if (
    docs
      ? /(?:mobile|phone|native).{0,65}(?:detail|record|item).{0,45}(?:full[- ](?:screen|page)|separate page|new route)|(?:detail|record|item).{0,45}(?:full[- ](?:screen|page)|separate page|new route).{0,45}(?:phone|mobile|native)/iu.test(
          line,
        )
      : /native|mobile|phone|ios|android/iu.test(file) &&
        /(?:push|navigate|fullScreenCover|presentation).{0,65}detail|detail.{0,65}(?:fullScreen|\.push\()/iu.test(
          line,
        )
  ) {
    hits.push('mobile-detail');
  }
  if (
    docs
      ? /hover[- ]only|(?:only|exclusively) on hover|(?:row|property|status|assignee).{0,28}(?:non-interactive|display[- ]only|passive|static icons)/iu.test(
          line,
        )
      : !(
          /(?:focus-within|focus-visible|group-focus-within):/u.test(line) &&
          /(?:pointer-coarse|any-pointer-coarse):/u.test(line)
        ) &&
        /group-hover:(?:opacity-100|visible|flex|block)|(?:row|actions?).{0,16}:hover.{0,48}(?:display|opacity|visibility)/iu.test(
          line,
        )
  ) {
    hits.push('row-actions');
  }
  if (
    docs
      ? /(?:reset|clear|discard).{0,28}(?:scroll|query|draft|position|filter).{0,36}(?:on return|on back|when returning|on dismissal)/iu.test(
          line,
        )
      : /scrollTo\(\s*0,\s*0\)|scrollTop\s*=\s*0\b|scrollToOffset\(\{\s*offset:\s*0\b/u.test(line)
  ) {
    hits.push('return-state');
  }
  if (
    docs
      ? /(?:swipe|gesture)[- ]only|(?:disable|block) (?:all |native )?(?:scrolling|back gestures)/iu.test(
          line,
        )
      : !/\b(?:handle|grip|dragHandle)\b/iu.test(`${block} ${line}`) &&
        /(?:gestureEnabled|scrollEnabled)\s*[:=]\s*\{?false|touch-action:\s*none\b|touchAction:\s*['"]none/u.test(
          line,
        )
  ) {
    hits.push('gesture-access');
  }
  return hits;
}

export const topics: [Rule, RegExp][] = [
  ['chat-actions', /confirmProposal|retryAction|chat[- ]?action|proposal[- ]?receipt/iu],
  ['header-count', /getByRole\(['"]banner['"]|headerCount/iu],
  ['header-alignment', /headerTitle|page[- ]?title|screen[- ]?title/iu],
  ['assistant-header', /assistant|conversation|chat/iu],
  ['mobile-detail', /form[- ]?sheet|bottom[- ]?sheet|openDetail|record-detail/iu],
  ['row-actions', /contextmenu|row[- ]?actions?|shift\+f10|longpress/iu],
  ['return-state', /scroll(?:Top|Y|To|Offset|Position)|restoreFocus|toBeFocused/iu],
  ['gesture-access', /swipe|dragTo|touchstart|gestureEnabled/iu],
];
