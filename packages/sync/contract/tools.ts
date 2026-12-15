import * as ContractCommand from '@repo/sync/contract/command';
import type { CommandDeclaration } from '@repo/sync/contract/command';
import type { Contract } from '@repo/sync/contract/define';
import * as Fields from '@repo/sync/contract/fields';
import type { Load } from '@repo/sync/contract/record';
import { sorted } from '@repo/sync/contract/sort';
import { Array, Schema } from 'effect';
import type { JsonSchema } from 'effect';

/**
 * The tools that an app offers to an agent, made from its contracts. A write
 * tool is a command with a `tool` declaration: the same input, the same
 * access rule and the same server change as the screen uses. A read tool is
 * a load function with a `tool` declaration: the records that a client gets
 * when it loads the group, with the same access. Nothing here is written by
 * hand for one tool, so no tool holds logic of its own. See
 * docs/contributing/architecture/mcp.md.
 */

/** What a tool does when it is called: it runs a command, lists a group or gets one record of it. */
export type ToolTarget =
  | { readonly kind: 'command'; readonly command: string }
  | { readonly kind: 'list'; readonly load: string; readonly fields: ReadonlyArray<string> }
  | { readonly kind: 'get'; readonly load: string };

export type ToolDefinition = {
  /** The tool name in snake case, such as `notes_rename` or `notes_of_space_list`. */
  readonly name: string;
  readonly target: ToolTarget;
  readonly description: string;
  readonly inputSchema: JsonSchema.JsonSchema;
  /** The four MCP annotations, from the words of the `tool` declaration. */
  readonly annotations: {
    readonly readOnlyHint: boolean;
    readonly destructiveHint: boolean;
    readonly idempotentHint: boolean;
    readonly openWorldHint: boolean;
  };
  /** Each code with which a call can be refused: the tool's own, then the built-in ones. */
  readonly refusals: ReadonlyArray<string>;
};

/** The most records that one call of a list tool returns, and how many it returns when the caller names no limit. */
export const listLimit = { most: 200, usual: 50 } as const;

/** The tool name of a command or a load function: `notes/rename` is `notes_rename`. */
export function toolName(name: string): string {
  return name.replaceAll(/[/-]/gu, '_');
}

function commandTool(declared: CommandDeclaration): ToolDefinition[] {
  const { tool } = declared;
  if (tool === 'none') {
    return [];
  }
  const fields = Object.fromEntries(
    Object.entries(declared.input)
      .filter(([, kind]) => kind !== 'now')
      .map(([name, kind]) => {
        const schema = Fields.fieldSchema(kind, true);
        if (kind === 'new-id') {
          return [
            name,
            Schema.optionalKey(
              schema.annotate({
                description:
                  'The ID of the new record. Pass the same ID to repeat the call safely. Leave it out, and the server makes one.',
              }),
            ),
          ];
        }
        const missing: unknown = undefined;
        return [
          name,
          Schema.is(Fields.fieldSchema(kind))(missing) ? Schema.optionalKey(schema) : schema,
        ];
      }),
  );
  const input = Array.isReadonlyArrayEmpty(Object.keys(fields))
    ? Schema.Record(Schema.String, Schema.Never)
    : Schema.Struct(fields);
  return [
    {
      name: toolName(declared.name),
      target: { kind: 'command', command: declared.name },
      description: tool.says,
      inputSchema: Schema.toJsonSchemaDocument(input, { onExcessProperty: 'error' }).schema,
      annotations: {
        readOnlyHint: false,
        // MCP reads a change that is not only an addition as destructive.
        destructiveHint: tool.does !== 'adds',
        idempotentHint: tool.idempotent,
        openWorldHint: !tool.closed,
      },
      refusals: [...sorted(declared.refuses), ...ContractCommand.builtInRefusals],
    },
  ];
}

const readOnly = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: false,
} as const;

/**
 * The two read tools of a load function. The list tool gives a slim index
 * with a limit and a cursor, and the get tool gives one whole record, so no
 * call returns a list without a bound.
 */
function readTools(declared: Load): ToolDefinition[] {
  const { tool } = declared;
  if (tool === 'none') {
    return [];
  }
  const group = {
    type: 'string',
    description: `The ID of the ${declared.prefix} whose records to read.`,
  };
  const name = toolName(declared.name);
  return [
    {
      name: `${name}_list`,
      target: { kind: 'list', load: declared.name, fields: tool.fields },
      description: `${tool.says} Each item has: ${['id', ...tool.fields.filter((field) => field !== 'id')].join(', ')}. Pass \`nextCursor\` as \`cursor\` for the next page. Call ${name}_get for a whole record.`,
      inputSchema: {
        type: 'object',
        properties: {
          id: group,
          limit: {
            type: 'integer',
            minimum: 1,
            maximum: listLimit.most,
            default: listLimit.usual,
            description: `How many items to return, from 1 to ${listLimit.most}. The default is ${listLimit.usual}.`,
          },
          cursor: { type: 'string', description: 'The `nextCursor` of the page before.' },
        },
        required: ['id'],
        additionalProperties: false,
      },
      annotations: readOnly,
      refusals: [...ContractCommand.builtInRefusals],
    },
    {
      name: `${name}_get`,
      target: { kind: 'get', load: declared.name },
      description: `One whole ${declared.record} of a ${declared.prefix}, by its ID. Call ${name}_list to find the ID.`,
      inputSchema: {
        type: 'object',
        properties: {
          id: group,
          record: { type: 'string', description: `The ID of the ${declared.record}.` },
        },
        required: ['id', 'record'],
        additionalProperties: false,
      },
      annotations: readOnly,
      refusals: [...ContractCommand.builtInRefusals],
    },
  ];
}

/**
 * The tools of the contracts, sorted by name: one for each command that
 * declares a tool, and two for each load function that declares one.
 */
export function toolsOf(contracts: ReadonlyArray<Contract>): ReadonlyArray<ToolDefinition> {
  return sorted(
    contracts.flatMap((contract) => [
      ...contract.commands.flatMap((declared) => commandTool(declared)),
      ...contract.loads.flatMap((declared) => readTools(declared)),
    ]),
    (a, b) => a.name.localeCompare(b.name),
  );
}
