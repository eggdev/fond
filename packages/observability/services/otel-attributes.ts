import type { Attributes } from "@opentelemetry/api";

type OtelAttributeArray =
  | Array<boolean | null | undefined>
  | Array<number | null | undefined>
  | Array<string | null | undefined>;

const isPrimitiveAttributeValue = (value: unknown): value is string | number | boolean =>
  typeof value === "string" || typeof value === "number" || typeof value === "boolean";

const isHomogeneousPrimitiveArray = (value: unknown[]): value is OtelAttributeArray => {
  const definedValues = value.filter((item) => item !== null && item !== undefined);

  if (definedValues.length === 0) {
    return true;
  }

  const firstType = typeof definedValues[0];

  if (firstType !== "string" && firstType !== "number" && firstType !== "boolean") {
    return false;
  }

  return definedValues.every((item) => typeof item === firstType);
};

export const formatOtelAttributeValue = (value: unknown): string => {
  if (value instanceof Error) {
    return `${value.name}: ${value.message}`;
  }

  if (typeof value === "string") {
    return value;
  }

  if (typeof value === "bigint" || typeof value === "symbol" || typeof value === "function") {
    return String(value);
  }

  try {
    return JSON.stringify(value) ?? String(value);
  } catch {
    return String(value);
  }
};

export const createOtelAttributes = (
  attributes: Readonly<Record<string, unknown>> = {},
): Attributes => {
  const otelAttributes: Attributes = {};

  for (const [key, value] of Object.entries(attributes)) {
    if (value === null || value === undefined) {
      continue;
    }

    if (isPrimitiveAttributeValue(value)) {
      otelAttributes[key] = value;
      continue;
    }

    if (Array.isArray(value) && isHomogeneousPrimitiveArray(value)) {
      otelAttributes[key] = value;
      continue;
    }

    otelAttributes[key] = formatOtelAttributeValue(value);
  }

  return otelAttributes;
};

export const createOtelException = (
  error: unknown,
): string | { readonly message: string; readonly name?: string; readonly stack?: string } => {
  if (error instanceof Error) {
    return {
      message: error.message,
      name: error.name,
      ...(error.stack === undefined ? {} : { stack: error.stack }),
    };
  }

  return formatOtelAttributeValue(error);
};
