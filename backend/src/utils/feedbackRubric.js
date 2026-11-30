const SCORE_LABELS = { 1: 'Poor', 2: 'Weak', 3: 'Adequate', 4: 'Strong', 5: 'Exceptional' };

const metric = (key, label, five, four, three, two, one) => ({
  key,
  label,
  scores: { 5: five, 4: four, 3: three, 2: two, 1: one },
});

const SECTIONS = [
  {
    key: 'email',
    label: 'Email',
    metrics: [
      metric(
        'clarity',
        'Clarity of Intent & Personalization',
        'A clear purpose paired with specific accomplishments, making the connection highly relevant',
        'A clear purpose that includes relevant details like names, roles, or organizations',
        'A stated purpose that is vague or general, resulting in minimal personalization',
        'An unclear or buried purpose that gives the email a generic, copy-pasted feel',
        'No clear intent provided and a total lack of personalization'
      ),
      metric(
        'tone',
        'Professional Tone & Grammar',
        'A highly professional tone with concise, error-free writing and neutral language that avoids slang and casual language',
        'A professional tone with minor informal phrasing or a few, non-distracting grammatical errors',
        'A readable but casual tone that also includes minor grammar errors',
        'An inconsistent or overly casual tone with frequent errors and a lack of proper capitalization',
        'An outright unprofessional tone with major grammatical errors that mirror a text message'
      ),
      metric(
        'structure',
        'Writing Structure & Fundamentals',
        'A formal greeting, brief introduction, clear body paragraph(s), and professional closing with email signature that is easy to follow',
        'A well-organized email including a greeting, introduction, and closing, though one section may be slightly wordy or redundant',
        'Understandable organization but the email is a single block of text or is missing either a formal greeting or a signature',
        'A hard to follow layout where the email jumps straight into the request without an introduction or greeting, making the purpose feel abrupt',
        'A fragmented thought that lacks a greeting, introduction, and professional closing, preventing a clear understanding'
      ),
      metric(
        'scheduling',
        'Meeting Request & Scheduling',
        'An explicit, direct, and confident request paired with a functional Calendly link that offers simple scheduling options',
        'A clear and direct request accompanied by a present and functional Calendly link',
        'A vague or passive ask using vague or indirect language, or a functional link that requires extra steps or confusing options',
        'An unclear or buried ask only implied in the final paragraph, with a missing Calendly link',
        'No clear request for a chat and a Calendly link that is non-functional, broken, or missing'
      ),
    ],
  },
  {
    key: 'content',
    label: 'Content',
    metrics: [
      metric(
        'structure',
        'Conversation Structure',
        'Perfect conversation structure with clear beginning and end. References all email topics to maintain structure within conversation',
        'Very well structured. References most email topics to maintain a clear flow of discussion points',
        'Conversation was understandable but felt disorganized. References some email topics but structure was inconsistent',
        'Conversation felt disorganized. Does not reference email topics to maintain structure within conversation',
        'Conversation was completely rambling. No discernible structure or reference to prepared topics'
      ),
      metric(
        'intent',
        'Intent & Outcome',
        'Obtains desired outcome from conversation. Stays focused on the original intent while exploring relevant and logical new topics',
        'Mostly achieves the desired outcome. Stayed generally focused on the intent with minor relevant diversions that added value',
        'Achieves a general outcome but not the specific objective. Focus was occasionally lost or wandering from the core intent',
        'The desired outcome was unclear or not achieved. Focus was poor leading to significant irrelevant or random topic changes',
        'Conversation felt pointless and had no discernible outcome or strategic goal. Topic changes were erratic and illogical'
      ),
      metric(
        'balance',
        'Balance & Contribution',
        'Establishes meaningful connection. Great balance of personal and professional topics. Fully contributes and actively listens',
        'Establishes a good connection and maintains a good balance of personal and professional topics. Actively contributes and listens well',
        'Achieves a general connection. Adequate balance of topics but contribution was limited',
        'Connection felt forced. Asks questions without contributing to the conversation. Does not effectively balance topics',
        'No meaningful connection established. Conversation was entirely one-sided (only asking questions) and felt like an interrogation'
      ),
    ],
  },
  {
    key: 'delivery',
    label: 'Delivery',
    metrics: [
      metric(
        'clarity',
        'Verbal Clarity & Tone',
        'Speaking was articulate and engaging with a professional yet natural tone. The pledge used no distracting filler words or vocalized pauses',
        'Speaking was clear and maintained an appropriate and consistent tone. There were very few filler words',
        'Speaking was understandable but included minor filler words. Tone was generally monotone or slightly inconsistent',
        'Speaking was often monotonic or too quiet to hear clearly with a presence of a distracting amount of filler words',
        'Speaking was rambling, unclear, or difficult to hear. Tone was overly casual or inappropriate'
      ),
      metric(
        'transitions',
        'Conversational Transitions',
        'Transitions were highly logical and relevant, building upon previous topics. The conversation flowed well, making it easy to follow',
        'Transitions were smooth and clearly relevant to the preceding topic. The change was easy to follow and maintained a good flow',
        'Transitions were acceptable but sometimes felt abrupt or slightly forced, requiring attentiveness. The new topic was generally relevant',
        'Transitions were awkward/sudden, often changing the subject without a clear logical link. This interrupted the flow and confused the listener',
        'Topic changes were random and jarring, showing a lack of logical relevance to the ongoing conversation. The flow was broken'
      ),
      metric(
        'presence',
        'Presence & Engagement',
        'Consistent eye contact throughout the meeting. Active listening indicated by body language and no distracting movements or gestures',
        'Steady eye contact during the majority of the 1:1. Active listening shown through appropriate body language with a few distracting gestures',
        'Satisfactory but inconsistent eye contact. General attentiveness hindered by minor distracting hand gestures',
        'Significant lack of eye contact and presence of distracting movements. Body language suggests the pledge is disengaged',
        'Distracting body language with visible signs of disengagement that make the pledge appear disrespectful or uninterested'
      ),
    ],
  },
];

const TYPES = ['networking', 'brotherhood', 'alumni'];
const BROTHER_TYPES = ['networking', 'brotherhood'];
const SECTION_KEYS = SECTIONS.map((s) => s.key);
const METRIC_KEYS = Object.fromEntries(SECTIONS.map((s) => [s.key, s.metrics.map((m) => m.key)]));

module.exports = { SCORE_LABELS, SECTIONS, TYPES, BROTHER_TYPES, SECTION_KEYS, METRIC_KEYS };
