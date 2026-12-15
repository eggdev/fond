import { Schema } from 'effect';
import { Calendar, Database, FolderOpen, Plug, Users, Wallet } from 'lucide';
import type { IconNode } from 'lucide';

export const MCP_BUDGET = 8000;
export const MCP_CONNECT_BEATS = 4;
export const MCP_BEAT_MS = 450;

const McpToneSchema = Schema.Literals(['blue', 'green', 'orange', 'violet', 'pink']);
export type McpTone = typeof McpToneSchema.Type;

const McpStatusSchema = Schema.Literals(['connected', 'signin', 'failed', 'connecting', 'off']);
export type McpStatus = typeof McpStatusSchema.Type;

const McpToolSchema = Schema.Struct({
  name: Schema.String,
  desc: Schema.String,
  tokens: Schema.Number,
  on: Schema.Boolean,
});
export type McpTool = typeof McpToolSchema.Type;

export const McpServerSchema = Schema.Struct({
  id: Schema.Number,
  appId: Schema.String,
  name: Schema.String,
  tone: McpToneSchema,
  host: Schema.String,
  status: McpStatusSchema,
  prev: McpStatusSchema,
  beats: Schema.Number,
  tools: Schema.Array(McpToolSchema),
});
export type McpServer = typeof McpServerSchema.Type;

export const MCP_TONE_HEX: Readonly<globalThis.Record<McpTone, string>> = {
  blue: 'oklch(0.707 0.165 254.6)',
  green: 'oklch(0.792 0.209 151.7)',
  orange: 'oklch(0.75 0.183 55.9)',
  violet: 'oklch(0.702 0.183 293.5)',
  pink: 'oklch(0.718 0.202 349.8)',
};

export const MCP_TONE_TINT: Readonly<globalThis.Record<McpTone, string>> = {
  blue: 'oklch(0.707 0.165 254.6 / 16%)',
  green: 'oklch(0.792 0.209 151.7 / 16%)',
  orange: 'oklch(0.75 0.183 55.9 / 16%)',
  violet: 'oklch(0.702 0.183 293.5 / 16%)',
  pink: 'oklch(0.718 0.202 349.8 / 16%)',
};

const APP_ICONS: Readonly<globalThis.Record<string, IconNode>> = {
  diary: Calendar,
  records: Database,
  payments: Wallet,
  rota: Users,
  files: FolderOpen,
};

export const mcpAppIcon = (appId: string): IconNode => APP_ICONS[appId] ?? Plug;

export const NEW_MCP_TOOLS: ReadonlyArray<McpTool> = [
  { name: 'Search', desc: 'Searches everything the server holds.', tokens: 380, on: true },
  { name: 'Read an item', desc: 'Reads one item as plain text.', tokens: 420, on: true },
];

export const NEW_MCP_TONES: ReadonlyArray<McpTone> = ['blue', 'green', 'orange', 'violet', 'pink'];

export const INITIAL_MCP_SERVERS: ReadonlyArray<McpServer> = [
  {
    id: 1,
    appId: 'diary',
    name: 'Fernhill Diary',
    tone: 'blue',
    host: 'Hosted',
    status: 'connected',
    prev: 'connected',
    beats: 0,
    tools: [
      {
        name: 'Find free slots',
        desc: "Searches each practitioner's open times by room and length.",
        tokens: 640,
        on: true,
      },
      {
        name: 'Book a visit',
        desc: 'Creates a booking and sends the patient a confirmation.',
        tokens: 720,
        on: true,
      },
      {
        name: 'Move a visit',
        desc: 'Shifts a booking to another time and tells the patient.',
        tokens: 560,
        on: true,
      },
      {
        name: 'Cancel a visit',
        desc: 'Cancels a booking and frees the room.',
        tokens: 410,
        on: true,
      },
      {
        name: 'Block time',
        desc: "Holds a practitioner's time for training or leave.",
        tokens: 380,
        on: false,
      },
      {
        name: 'Export a day',
        desc: 'Writes one clinic day as a printable list.',
        tokens: 300,
        on: false,
      },
    ],
  },
  {
    id: 2,
    appId: 'records',
    name: 'Patient records',
    tone: 'orange',
    host: 'Hosted',
    status: 'connected',
    prev: 'connected',
    beats: 0,
    tools: [
      {
        name: 'Find a patient',
        desc: 'Looks a patient up by name or date of birth.',
        tokens: 520,
        on: true,
      },
      {
        name: 'Read a record',
        desc: 'Reads the notes and recalls on a patient record.',
        tokens: 880,
        on: true,
      },
      {
        name: 'Update contact details',
        desc: 'Changes a phone number, email or address.',
        tokens: 460,
        on: false,
      },
    ],
  },
  {
    id: 3,
    appId: 'payments',
    name: 'Clinic payments',
    tone: 'pink',
    host: 'Hosted',
    status: 'signin',
    prev: 'signin',
    beats: 0,
    tools: [
      {
        name: 'Look up a balance',
        desc: 'Shows what a patient owes and since when.',
        tokens: 480,
        on: true,
      },
      {
        name: 'Send a payment link',
        desc: 'Emails a link to pay an open invoice.',
        tokens: 630,
        on: true,
      },
      {
        name: 'Refund a payment',
        desc: 'Returns a payment to the card it came from.',
        tokens: 540,
        on: false,
      },
    ],
  },
  {
    id: 4,
    appId: 'rota',
    name: 'Staff rota',
    tone: 'violet',
    host: 'On this computer',
    status: 'connected',
    prev: 'connected',
    beats: 0,
    tools: [
      {
        name: 'Read the rota',
        desc: 'Lists who works which session this week.',
        tokens: 520,
        on: true,
      },
      {
        name: 'Find cover',
        desc: 'Suggests who can cover a gap.',
        tokens: 450,
        on: true,
      },
      {
        name: 'Swap a shift',
        desc: 'Swaps two shifts and tells both people.',
        tokens: 480,
        on: true,
      },
      {
        name: 'Publish the rota',
        desc: "Posts next week's rota to the team.",
        tokens: 390,
        on: false,
      },
    ],
  },
  {
    id: 5,
    appId: 'files',
    name: 'Shared files',
    tone: 'green',
    host: 'Hosted',
    status: 'failed',
    prev: 'failed',
    beats: 0,
    tools: [
      {
        name: 'Find a file',
        desc: 'Searches shared folders by name and text.',
        tokens: 410,
        on: true,
      },
      {
        name: 'Read a file',
        desc: 'Reads one shared file as plain text.',
        tokens: 610,
        on: true,
      },
    ],
  },
];

const intFmt = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });
export const fmtMcpInt = (n: number) => intFmt.format(Math.round(n));

export const mcpUsedTokens = (servers: ReadonlyArray<McpServer>): number =>
  servers
    .filter((s) => s.status === 'connected')
    .reduce((n, s) => n + s.tools.filter((t) => t.on).reduce((m, t) => m + t.tokens, 0), 0);

export function mcpFitServer(server: McpServer, others: ReadonlyArray<McpServer>): McpServer {
  let left = MCP_BUDGET - mcpUsedTokens(others);
  return {
    ...server,
    tools: server.tools.map((t) => {
      if (!t.on) {
        return t;
      }
      if (t.tokens <= left) {
        left -= t.tokens;
        return t;
      }
      return { ...t, on: false };
    }),
  };
}

export function mcpActionLabel(status: McpStatus): string {
  if (status === 'signin') {
    return 'Sign in';
  }
  if (status === 'failed') {
    return 'Retry';
  }
  if (status === 'off') {
    return 'Connect';
  }
  return 'Cancel';
}
