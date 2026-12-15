import { simulator } from '@repo/application/ui/gallery-simulator';
import * as LeadScoring from '@repo/design-system/fixtures/lead-scoring';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';

const Lead = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  role: Schema.String,
  why: Schema.String,
  receivedAt: Schema.String,
  tags: Schema.Array(Schema.String),
  scores: Schema.Array(Schema.Number),
  scoring: Schema.Boolean,
});
type LeadData = typeof Lead.Type;

/** What the lead scoring sample asks its stand-in server. */
export const LeadIntent = UiSchema.TaggedEnum({
  Rescore: {},
  /** The server scored the next lead. */
  Scored: { index: Schema.Number },
  Stop: {},
  Send: { id: Schema.String },
});

const LeadData = Schema.Struct({
  leads: Schema.Array(Lead),
  rescoring: Schema.Boolean,
  sentIds: Schema.Array(Schema.String),
  /** How many rescores ran: it seeds the new scores. */
  runs: Schema.Number,
});
type Data = typeof LeadData.Type;

/** A score moved by up to six points either way, the same each time for one run and lead. */
const nudged = (score: number, seed: number) => {
  const wobble = Math.round(Math.sin(seed * 12.9898) * 6);
  return Math.max(0, Math.min(100, score + wobble));
};

const rescored = (lead: LeadData, run: number, index: number): LeadData => ({
  ...lead,
  scoring: false,
  scores: lead.scores.map((s, j) => nudged(s, run * 97 + index * 13 + j)),
});

/** The server scores a lead every 330 ms and sends one to the sales tool in 900 ms. */
export const leadSample = simulator({
  name: 'GalleryBlockLeadScoring',
  data: LeadData,
  intent: LeadIntent,
  delayMs: (intent) => (intent._tag === 'Send' ? 900 : 330),
  asked: (data, intent) =>
    LeadIntent.match(intent, {
      Rescore: () => ({
        ...data,
        rescoring: true,
        runs: data.runs + 1,
        leads: data.leads.map((lead) => ({ ...lead, scoring: true })),
      }),
      Scored: () => data,
      Stop: () => ({
        ...data,
        rescoring: false,
        leads: data.leads.map((lead) => ({ ...lead, scoring: false })),
      }),
      Send: () => data,
    }),
  answer: (data, intent): { readonly data: Data; readonly next?: typeof LeadIntent.Type } =>
    LeadIntent.match(intent, {
      Rescore: () => ({ data, next: LeadIntent.Scored({ index: 0 }) }),
      Scored: ({ index }) => {
        if (!data.rescoring) {
          return { data };
        }
        const leads = data.leads.map((lead, i) =>
          i === index ? rescored(lead, data.runs, i) : lead,
        );
        const done = index + 1 >= leads.length;
        return done
          ? { data: { ...data, leads, rescoring: false } }
          : { data: { ...data, leads }, next: LeadIntent.Scored({ index: index + 1 }) };
      },
      Stop: () => ({ data }),
      Send: ({ id }) => ({ data: { ...data, sentIds: [...data.sentIds, id] } }),
    }),
});

const leads = LeadScoring.LEADS.map((lead) => ({ ...lead, scoring: false }));

export const leadInitial: typeof leadSample.spec.props.Type = {
  initial: { leads, rescoring: false, sentIds: [], runs: 0 },
};

/** The domain copy and the sample data every state of the gallery page shares. */
export const leadData = {
  title: 'Inbound leads',
  leads,
  factors: LeadScoring.LEAD_FACTORS,
  now: LeadScoring.LEADS_NOW,
  destination: 'Pipeway',
  sentNote: 'Deal created in the New leads stage',
  defaultOpenId: 'hannah',
  empty: {
    title: 'No new leads',
    description: 'Leads from the sign-up form and demo requests show here.',
  },
};
