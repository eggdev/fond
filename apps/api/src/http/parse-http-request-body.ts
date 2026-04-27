import { createTransportInputError } from "@repo/transport/errors/transport-input-error";

const hasBody = (request: Request): boolean =>
  request.method !== "GET" && request.method !== "HEAD";

interface FormDataLike {
  entries(): IterableIterator<[string, unknown]>;
}

const toRecord = (formData: FormDataLike): Record<string, string | readonly string[]> => {
  const values = new Map<string, string[]>();

  for (const [key, value] of formData.entries()) {
    if (typeof value !== "string") {
      continue;
    }

    const existing = values.get(key);

    if (existing) {
      existing.push(value);
      continue;
    }

    values.set(key, [value]);
  }

  return Object.fromEntries(
    Array.from(values.entries()).map(([key, entries]) => [
      key,
      entries.length === 1 ? entries[0] : entries,
    ]),
  );
};

export const parseHttpRequestBody = async (request: Request): Promise<unknown> => {
  if (!hasBody(request)) {
    return undefined;
  }

  const contentType = request.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase();

  if (!contentType) {
    return undefined;
  }

  if (contentType === "application/json") {
    try {
      return await request.json();
    } catch (error) {
      throw createTransportInputError({
        cause: error,
        code: "transport.body.malformed_json",
        source: "body",
        title: "Malformed JSON request body.",
        issues: [
          {
            code: "malformed_json",
            message: "Request body is not valid JSON.",
            source: "body",
          },
        ],
      });
    }
  }

  if (contentType === "application/x-www-form-urlencoded") {
    return toRecord(await request.formData());
  }

  if (contentType.startsWith("text/")) {
    return request.text();
  }

  if (contentType === "multipart/form-data") {
    return request.formData();
  }

  throw createTransportInputError({
    code: "transport.body.unsupported_content_type",
    detail: `Unsupported content type: ${contentType}.`,
    source: "body",
    title: "Unsupported request content type.",
    issues: [
      {
        code: "unsupported_content_type",
        message: `Unsupported content type: ${contentType}.`,
        source: "body",
      },
    ],
  });
};
