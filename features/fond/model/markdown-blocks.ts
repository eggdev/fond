export type InlineSpan = {
  readonly text: string;
  readonly bold: boolean;
  readonly code?: boolean;
};

export type MarkdownBlock =
  | { readonly kind: 'heading'; readonly spans: ReadonlyArray<InlineSpan> }
  | { readonly kind: 'paragraph'; readonly spans: ReadonlyArray<InlineSpan> }
  | { readonly kind: 'bullet'; readonly spans: ReadonlyArray<InlineSpan> }
  | {
      readonly kind: 'numbered';
      readonly number: string;
      readonly spans: ReadonlyArray<InlineSpan>;
    };

const INLINE_TOKEN_RE = /(`[^`\n]+`|\*\*[^*\n]+\*\*|\*(?!\s)[^*\n]+(?<!\s)\*)/gu;
const HEADING_RE = /^#{1,6}\s+(.+)$/u;
const BULLET_RE = /^\s*[-*•]\s+(.+)$/u;
const NUMBERED_RE = /^\s*(\d+)[.)]\s+(.+)$/u;
const HORIZONTAL_RULE_RE = /^\s*(?:---+|\*\*\*+)\s*$/u;

function appendSpan(spans: InlineSpan[], next: InlineSpan) {
  if (next.text.length === 0) {
    return;
  }
  const previous = spans.at(-1);
  if (
    previous !== undefined &&
    previous.bold === next.bold &&
    Boolean(previous.code) === Boolean(next.code)
  ) {
    spans[spans.length - 1] = {
      ...previous,
      text: `${previous.text}${next.text}`,
    };
    return;
  }
  spans.push(next);
}

function cleanPlainSegment(segment: string): string {
  return segment.replaceAll('**', '');
}

/** Parses inline `**bold**` and `` `code` `` spans cleanly without leaking stray asterisks. */
export function parseInlineSpans(line: string): ReadonlyArray<InlineSpan> {
  if (line.length === 0) {
    return [];
  }
  const spans: InlineSpan[] = [];
  let cursor = 0;

  for (const match of line.matchAll(INLINE_TOKEN_RE)) {
    const token = match[0];
    const start = match.index;
    if (start > cursor) {
      appendSpan(spans, {
        text: cleanPlainSegment(line.slice(cursor, start)),
        bold: false,
      });
    }
    if (token.startsWith('`') && token.endsWith('`')) {
      appendSpan(spans, { text: token.slice(1, -1), bold: false, code: true });
    } else if (token.startsWith('**') && token.endsWith('**')) {
      appendSpan(spans, { text: token.slice(2, -2), bold: true });
    } else if (token.startsWith('*') && token.endsWith('*')) {
      appendSpan(spans, { text: token.slice(1, -1), bold: false });
    }
    cursor = start + token.length;
  }

  if (cursor < line.length) {
    appendSpan(spans, {
      text: cleanPlainSegment(line.slice(cursor)),
      bold: false,
    });
  }

  return spans;
}

/** Splits Markdown text into typed headings, bullets, numbered items, and paragraphs. */
export function parseMarkdownBlocks(text: string): ReadonlyArray<MarkdownBlock> {
  const normalized = text.replaceAll('\r\n', '\n').trim();
  if (!normalized) {
    return [];
  }

  const blocks: MarkdownBlock[] = [];
  let paragraphLines: string[] = [];

  const flushParagraph = () => {
    if (paragraphLines.length === 0) {
      return;
    }
    const spans = parseInlineSpans(paragraphLines.join(' ').trim());
    if (spans.length > 0) {
      blocks.push({ kind: 'paragraph', spans });
    }
    paragraphLines = [];
  };

  for (const rawLine of normalized.split('\n')) {
    const trimmed = rawLine.trim();
    if (!trimmed || HORIZONTAL_RULE_RE.test(trimmed)) {
      flushParagraph();
      continue;
    }

    const headingMatch = HEADING_RE.exec(trimmed);
    if (headingMatch?.[1]) {
      flushParagraph();
      const spans = parseInlineSpans(headingMatch[1].trim());
      if (spans.length > 0) {
        blocks.push({ kind: 'heading', spans });
      }
      continue;
    }

    const bulletMatch = BULLET_RE.exec(rawLine);
    if (bulletMatch?.[1]) {
      flushParagraph();
      const spans = parseInlineSpans(bulletMatch[1].trim());
      if (spans.length > 0) {
        blocks.push({ kind: 'bullet', spans });
      }
      continue;
    }

    const numberedMatch = NUMBERED_RE.exec(rawLine);
    if (numberedMatch?.[1] && numberedMatch[2]) {
      flushParagraph();
      const spans = parseInlineSpans(numberedMatch[2].trim());
      if (spans.length > 0) {
        blocks.push({ kind: 'numbered', number: numberedMatch[1], spans });
      }
      continue;
    }

    paragraphLines.push(trimmed);
  }

  flushParagraph();
  return blocks;
}
