export interface TransportTypedParser<T> {
  readonly defaultValue?: T;
  readonly hasDefault: boolean;
  readonly parse: (input: unknown) => T;
  readonly withDefault: (defaultValue: NonNullable<T>) => TransportTypedParser<NonNullable<T>>;
}

export type TransportParserMap = Record<string, TransportTypedParser<any>>;

export type InferTransportParserValue<Parser> =
  Parser extends TransportTypedParser<infer Value> ? Value : never;

export type InferTransportParserMap<Parsers extends TransportParserMap> = {
  [Key in keyof Parsers]: InferTransportParserValue<Parsers[Key]>;
};
