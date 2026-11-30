const crypto = require('crypto');
const Anthropic = require('@anthropic-ai/sdk').default;
const { zodOutputFormat } = require('@anthropic-ai/sdk/helpers/zod');
const { z } = require('zod');

const DEFAULT_MODEL = 'claude-opus-5-5';
const MAX_ITEMS = 4;
const ITEM_MAX = 400;
const OVERALL_MAX = 800;

const SummarySchema = z.object({
  strengths: z.array(z.string()).max(MAX_ITEMS),
  improve: z.array(z.string()).max(MAX_ITEMS),
  overall: z.string(),
});

const SYSTEM = [
  'You summarize weekly 1:1 feedback that fraternity brothers wrote about one pledge in a professional business fraternity.',
  'Write general themes the pledge can act on: what they did well and what to work on next.',
  'Never quote the notes. Never include names, specific events, dates, places, or any detail that could identify who wrote a note.',
  'If notes disagree, describe the overall pattern rather than any single note.',
  'Address the pledge as "you". Be plain, direct and encouraging. Give 1 to 4 short bullets for strengths and for improvements, and one or two sentences overall.',
].join(' ');

class SummaryError extends Error {
  constructor(reason) {
    super(reason);
    this.reason = reason;
  }
}

const isConfigured = () => Boolean(process.env.ANTHROPIC_API_KEY);
const modelName = () => process.env.FEEDBACK_SUMMARY_MODEL || DEFAULT_MODEL;

let client;
const getClient = () => {
  if (!client) client = new Anthropic({ timeout: 60_000, maxRetries: 2 });
  return client;
};

const shuffle = (items) => {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = crypto.randomInt(i + 1);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
};

const clip = (text, max) => String(text || '').trim().slice(0, max);

const prompt = (notes) =>
  `Notes from ${notes.length} 1:1s with this pledge this week, in random order:\n\n${notes
    .map((note) => `---\n${note}`)
    .join('\n\n')}`;

const reasonFor = (error) => {
  if (error instanceof Anthropic.RateLimitError) return 'The AI service is busy. Try again later.';
  if (error instanceof Anthropic.AuthenticationError) return "AI summaries aren't set up correctly.";
  if (error instanceof Anthropic.APIConnectionError) return "Couldn't reach the AI service.";
  if (error instanceof Anthropic.APIError) return 'The AI service returned an error.';
  return 'Summary failed.';
};

const summarize = async (notes) => {
  if (!isConfigured()) throw new SummaryError("AI summaries aren't set up");
  let response;
  try {
    response = await getClient().messages.parse({
      model: modelName(),
      max_tokens: 2000,
      output_config: { format: zodOutputFormat(SummarySchema), effort: 'low' },
      system: SYSTEM,
      messages: [{ role: 'user', content: prompt(shuffle(notes)) }],
    });
  } catch (error) {
    console.error('Feedback summary error:', error.status || '', error.message);
    throw new SummaryError(reasonFor(error));
  }
  if (response.stop_reason === 'refusal') throw new SummaryError('The AI declined to summarize these notes.');
  const parsed = response.parsed_output;
  if (!parsed) throw new SummaryError("The AI's answer couldn't be read.");
  return {
    strengths: parsed.strengths.slice(0, MAX_ITEMS).map((s) => clip(s, ITEM_MAX)).filter(Boolean),
    improve: parsed.improve.slice(0, MAX_ITEMS).map((s) => clip(s, ITEM_MAX)).filter(Boolean),
    overall: clip(parsed.overall, OVERALL_MAX),
    model: response.model || modelName(),
  };
};

module.exports = { summarize, isConfigured, SummaryError };
