import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';

/** Where a model's answer stands. Anything but `complete` says so on screen. */
export type AiResponseStatus = 'complete' | 'streaming' | 'stopped' | 'failed' | 'refused';
export type AiRating = 'helpful' | 'not-helpful';

/** What a refusal tells the person: the topic it will not cover, and what they can do instead. */
export type AiRefusal = {
  readonly topic: string;
  readonly alternative: string;
};

/**
 * What `TextResponse` takes. Web and native take the same shape. `text` is a small markdown
 * subset: paragraphs split by a blank line, `- ` bullets, `code`, **bold** and *italic*.
 */
export type TextResponseOptions<M> = {
  /** Tells two answers in one view apart. */
  readonly key?: string | undefined;
  readonly status?: AiResponseStatus | undefined;
  /** The visible marker that a model wrote this. Keep it on every answer. */
  readonly label?: string | undefined;
  readonly text?: string | undefined;
  readonly refusal?: AiRefusal | undefined;
  readonly onRetry?: (() => M | undefined) | undefined;
  /** Where a rating goes. Without it no rating buttons show, because a rating must reach someone. */
  readonly onFeedback?: ((rating: AiRating) => M | undefined) | undefined;
};

const rating = Schema.Literals(['helpful', 'not-helpful']);
export const textResponseMessage = UiSchema.TaggedEnum({ Retried: {}, Rated: { rating } });
export const textResponseEvent = UiSchema.TaggedEnum({ Retry: {}, Feedback: { rating } });

export const textResponseSpec = {
  name: 'TextResponse',
  props: Schema.Struct({
    status: Schema.Literals(['complete', 'streaming', 'stopped', 'failed', 'refused']),
    label: Schema.String,
    text: Schema.String,
    refusalTopic: Schema.optional(Schema.String),
    refusalAlternative: Schema.optional(Schema.String),
    hasRetry: Schema.Boolean,
    hasFeedback: Schema.Boolean,
  }),
  model: Schema.Struct({ rated: Schema.NullOr(rating) }),
  message: textResponseMessage,
  events: textResponseEvent,
} as const;

export type TextResponseProps = typeof textResponseSpec.props.Type;

export function textResponseProps<M>(options: TextResponseOptions<M>): TextResponseProps {
  return {
    status: options.status ?? 'complete',
    label: options.label ?? 'AI-generated',
    text: options.text ?? '',
    ...(options.refusal === undefined
      ? {}
      : { refusalTopic: options.refusal.topic, refusalAlternative: options.refusal.alternative }),
    hasRetry: options.onRetry !== undefined,
    hasFeedback: options.onFeedback !== undefined,
  };
}

export function textResponseEmit<M>(options: TextResponseOptions<M>) {
  return {
    Retry: () => options.onRetry?.(),
    Feedback: ({ rating: value }: { readonly rating: AiRating }) => options.onFeedback?.(value),
  };
}

export type Inline = {
  readonly kind: 'text' | 'code' | 'bold' | 'italic';
  readonly text: string;
};
export type Block = {
  readonly kind: 'paragraph' | 'item';
  readonly inlines: ReadonlyArray<Inline>;
};

const marked = /(`[^`]+`|\*\*[^*]+\*\*|\*[^*\n]+\*)/u;

/** Splits one line of prose into plain, code, bold and italic runs. */
export function parseInline(line: string): ReadonlyArray<Inline> {
  return line
    .split(marked)
    .filter((part) => part !== '')
    .map((part): Inline => {
      if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
        return { kind: 'code', text: part.slice(1, -1) };
      }
      if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
        return { kind: 'bold', text: part.slice(2, -2) };
      }
      if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
        return { kind: 'italic', text: part.slice(1, -1) };
      }
      return { kind: 'text', text: part };
    });
}

/** Turns an answer into paragraphs and bullet items. A blank line ends a paragraph. */
export function parseBlocks(text: string): ReadonlyArray<Block> {
  const blocks: Block[] = [];
  let paragraph: string[] = [];
  const flush = () => {
    if (paragraph.length > 0) {
      blocks.push({ kind: 'paragraph', inlines: parseInline(paragraph.join(' ')) });
      paragraph = [];
    }
  };
  for (const line of text.split(/\r?\n/u)) {
    const trimmed = line.trim();
    const bullet = /^[-*]\s+(.*)$/u.exec(trimmed);
    if (trimmed === '' || bullet) {
      flush();
      if (bullet) {
        blocks.push({ kind: 'item', inlines: parseInline(bullet[1] ?? '') });
      }
    } else {
      paragraph.push(trimmed);
    }
  }
  flush();
  return blocks;
}

/** The line that tells a refusal's topic, the same on web and native. */
export function refusalLine(props: Pick<TextResponseProps, 'refusalTopic'>) {
  return `I can't help with ${props.refusalTopic ?? 'this request'}.`;
}
export const stoppedLine = 'Stopped. The answer above is incomplete.';
export const failedLine = 'The answer failed before it finished. Nothing above was changed.';
export const thanksLine = 'Thanks. Your rating was sent.';
