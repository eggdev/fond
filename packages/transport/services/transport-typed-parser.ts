import type {
  InferTransportParserMap,
  TransportParserMap,
  TransportTypedParser,
} from "@repo/transport/contracts/transport-typed-parser";
import {
  createTransportInputError,
  isTransportInputError,
  prependTransportInputErrorPath,
  type TransportInputSource,
} from "@repo/transport/errors/transport-input-error";

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const describeInput = (input: unknown): string => {
  if (input === null) {
    return "null";
  }

  if (Array.isArray(input)) {
    return "array";
  }

  return typeof input;
};

const createParserError = (message: string, expected: string, received: unknown) =>
  createTransportInputError({
    code: "transport.input.invalid_value",
    source: "request",
    title: "Invalid request input.",
    issues: [
      {
        code: "invalid_value",
        expected,
        message,
        received: describeInput(received),
      },
    ],
  });

export const createTransportTypedParser = <T>(
  parse: (input: unknown) => T,
  defaultValue?: T,
): TransportTypedParser<T> => ({
  defaultValue,
  hasDefault: defaultValue !== undefined,
  parse,
  withDefault: (nextDefaultValue) =>
    createTransportTypedParser<NonNullable<T>>(
      (input) => parse(input) as NonNullable<T>,
      nextDefaultValue,
    ),
});

export const parseTransportString = createTransportTypedParser((input) => {
  if (typeof input !== "string") {
    throw createParserError("Expected string.", "string", input);
  }

  return input;
});

export const parseTransportInteger = createTransportTypedParser((input) => {
  const value = typeof input === "number" ? input : Number.parseInt(String(input), 10);

  if (!Number.isInteger(value)) {
    throw createParserError("Expected integer.", "integer", input);
  }

  return value;
});

export const parseTransportFloat = createTransportTypedParser((input) => {
  const value = typeof input === "number" ? input : Number.parseFloat(String(input));

  if (Number.isNaN(value)) {
    throw createParserError("Expected number.", "number", input);
  }

  return value;
});

export const parseTransportBoolean = createTransportTypedParser((input) => {
  if (typeof input === "boolean") {
    return input;
  }

  if (input === "true") {
    return true;
  }

  if (input === "false") {
    return false;
  }

  throw createParserError("Expected boolean.", "boolean", input);
});

export const parseTransportStringEnum = <Value extends string>(values: readonly Value[]) =>
  createTransportTypedParser((input) => {
    if (typeof input !== "string" || !values.includes(input as Value)) {
      throw createParserError(`Expected one of: ${values.join(", ")}.`, values.join(" | "), input);
    }

    return input as Value;
  });

export const createTransportObjectParser = <Parsers extends TransportParserMap>(
  parsers: Parsers,
  options: {
    readonly source?: TransportInputSource;
  } = {},
) => {
  const source = options.source ?? "request";

  return (input: unknown): InferTransportParserMap<Parsers> => {
    if (!isRecord(input)) {
      throw createTransportInputError({
        code: "transport.input.expected_object",
        source,
        title: "Invalid request input.",
        issues: [
          {
            code: "expected_object",
            expected: "object",
            message: "Expected object.",
            received: describeInput(input),
            source,
          },
        ],
      });
    }

    const output: Record<string, unknown> = {};

    for (const [key, parser] of Object.entries(parsers)) {
      const value = input[key];

      if (value === undefined) {
        if (parser.hasDefault) {
          output[key] = parser.defaultValue;
          continue;
        }

        throw createTransportInputError({
          code: "transport.input.missing_required_field",
          source,
          title: "Missing required request input.",
          issues: [
            {
              code: "missing_required_field",
              message: `Missing required field: ${key}.`,
              path: [key],
              source,
            },
          ],
        });
      }

      try {
        output[key] = parser.parse(value);
      } catch (error) {
        if (isTransportInputError(error)) {
          throw prependTransportInputErrorPath(error, key, source);
        }

        throw createTransportInputError({
          cause: error,
          code: "transport.input.invalid_value",
          source,
          title: "Invalid request input.",
          issues: [
            {
              code: "invalid_value",
              message: error instanceof Error ? error.message : "Invalid value.",
              path: [key],
              source,
            },
          ],
        });
      }
    }

    return output as InferTransportParserMap<Parsers>;
  };
};

export type { InferTransportParserMap, TransportParserMap, TransportTypedParser };
