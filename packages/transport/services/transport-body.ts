import type {
  CreateTransportBodyLoaderOptions,
  InferTransportBody,
  TransportBodyLoaderOptions,
  TransportBodyParser,
} from "@repo/transport/contracts/transport-body";
import type { TransportRequest } from "@repo/transport/contracts/transport-request";
import type { TransportParserMap } from "@repo/transport/contracts/transport-typed-parser";
import {
  createTransportInputError,
  isTransportInputError,
} from "@repo/transport/errors/transport-input-error";
import { createTransportObjectParser } from "@repo/transport/services/transport-typed-parser";

export function createTransportBodyLoader<Parsers extends TransportParserMap>(
  parsers: Parsers,
): (
  request: TransportRequest,
  loaderOptions?: TransportBodyLoaderOptions,
) => InferTransportBody<Parsers>;
export function createTransportBodyLoader<Output>(
  parse: TransportBodyParser<Output>,
  options: CreateTransportBodyLoaderOptions<Output>,
): (request: TransportRequest, loaderOptions?: TransportBodyLoaderOptions) => Output;
export function createTransportBodyLoader<Output>(
  input: TransportParserMap | TransportBodyParser<Output>,
  options?: CreateTransportBodyLoaderOptions<Output>,
) {
  const parse =
    typeof input === "function"
      ? input
      : createTransportObjectParser(input as TransportParserMap, { source: "body" });
  const getFallback = () => {
    if (typeof input === "function") {
      return options?.fallback;
    }

    return parse({});
  };

  return (request: TransportRequest, loaderOptions?: TransportBodyLoaderOptions) => {
    try {
      if (request.body === undefined) {
        if (loaderOptions?.strict) {
          throw createTransportInputError({
            code: "transport.body.missing",
            source: "body",
            title: "Missing request body.",
            issues: [
              {
                code: "missing_body",
                message: "Missing request body.",
                source: "body",
              },
            ],
          });
        }

        return getFallback();
      }

      return parse(request.body);
    } catch (error) {
      if (loaderOptions?.strict) {
        if (isTransportInputError(error)) {
          throw error;
        }

        throw createTransportInputError({
          cause: error,
          code: "transport.body.invalid",
          source: "body",
          title: "Invalid request body.",
          issues: [
            {
              code: "invalid_body",
              message: error instanceof Error ? error.message : "Invalid request body.",
              source: "body",
            },
          ],
        });
      }

      return getFallback();
    }
  };
}
