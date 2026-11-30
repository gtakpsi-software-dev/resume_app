export const SCORE_LABELS = { 1: "Poor", 2: "Weak", 3: "Adequate", 4: "Strong", 5: "Exceptional" };

export const SCORES = [1, 2, 3, 4, 5];

export const TYPES = [
  { key: "networking", label: "Networking" },
  { key: "brotherhood", label: "Brotherhood" },
  { key: "alumni", label: "Alumni" },
];

export const typeLabel = (key) => TYPES.find((t) => t.key === key)?.label || key;

export const SECTIONS = [
  {
    key: "email",
    label: "Email",
    metrics: [
      {
        key: "clarity",
        label: "Clarity of Intent & Personalization",
        rubric: {
          5: "A clear purpose paired with specific accomplishments, making the connection highly relevant",
          4: "A clear purpose that includes relevant details like names, roles, or organizations",
          3: "A stated purpose that is vague or general, resulting in minimal personalization",
          2: "An unclear or buried purpose that gives the email a generic, copy-pasted feel",
          1: "No clear intent provided and a total lack of personalization",
        },
      },
      {
        key: "tone",
        label: "Professional Tone & Grammar",
        rubric: {
          5: "A highly professional tone with concise, error-free writing and neutral language that avoids slang and casual language",
          4: "A professional tone with minor informal phrasing or a few, non-distracting grammatical errors",
          3: "A readable but casual tone that also includes minor grammar errors",
          2: "An inconsistent or overly casual tone with frequent errors and a lack of proper capitalization",
          1: "An outright unprofessional tone with major grammatical errors that mirror a text message",
        },
      },
      {
        key: "structure",
        label: "Writing Structure & Fundamentals",
        rubric: {
          5: "A formal greeting, brief introduction, clear body paragraph(s), and professional closing with email signature that is easy to follow",
          4: "A well-organized email including a greeting, introduction, and closing, though one section may be slightly wordy or redundant",
          3: "Understandable organization but the email is a single block of text or is missing either a formal greeting or a signature",
          2: "A hard to follow layout where the email jumps straight into the request without an introduction or greeting, making the purpose feel abrupt",
          1: "A fragmented thought that lacks a greeting, introduction, and professional closing, preventing a clear understanding",
        },
      },
      {
        key: "scheduling",
        label: "Meeting Request & Scheduling",
        rubric: {
          5: "An explicit, direct, and confident request paired with a functional Calendly link that offers simple scheduling options",
          4: "A clear and direct request accompanied by a present and functional Calendly link",
          3: "A vague or passive ask using vague or indirect language, or a functional link that requires extra steps or confusing options",
          2: "An unclear or buried ask only implied in the final paragraph, with a missing Calendly link",
          1: "No clear request for a chat and a Calendly link that is non-functional, broken, or missing",
        },
      },
    ],
  },
  {
    key: "content",
    label: "Content",
    metrics: [
      {
        key: "structure",
        label: "Conversation Structure",
        rubric: {
          5: "Perfect conversation structure with clear beginning and end. References all email topics to maintain structure within conversation",
          4: "Very well structured. References most email topics to maintain a clear flow of discussion points",
          3: "Conversation was understandable but felt disorganized. References some email topics but structure was inconsistent",
          2: "Conversation felt disorganized. Does not reference email topics to maintain structure within conversation",
          1: "Conversation was completely rambling. No discernible structure or reference to prepared topics",
        },
      },
      {
        key: "intent",
        label: "Intent & Outcome",
        rubric: {
          5: "Obtains desired outcome from conversation. Stays focused on the original intent while exploring relevant and logical new topics",
          4: "Mostly achieves the desired outcome. Stayed generally focused on the intent with minor relevant diversions that added value",
          3: "Achieves a general outcome but not the specific objective. Focus was occasionally lost or wandering from the core intent",
          2: "The desired outcome was unclear or not achieved. Focus was poor leading to significant irrelevant or random topic changes",
          1: "Conversation felt pointless and had no discernible outcome or strategic goal. Topic changes were erratic and illogical",
        },
      },
      {
        key: "balance",
        label: "Balance & Contribution",
        rubric: {
          5: "Establishes meaningful connection. Great balance of personal and professional topics. Fully contributes and actively listens",
          4: "Establishes a good connection and maintains a good balance of personal and professional topics. Actively contributes and listens well",
          3: "Achieves a general connection. Adequate balance of topics but contribution was limited",
          2: "Connection felt forced. Asks questions without contributing to the conversation. Does not effectively balance topics",
          1: "No meaningful connection established. Conversation was entirely one-sided (only asking questions) and felt like an interrogation",
        },
      },
    ],
  },
  {
    key: "delivery",
    label: "Delivery",
    metrics: [
      {
        key: "clarity",
        label: "Verbal Clarity & Tone",
        rubric: {
          5: "Speaking was articulate and engaging with a professional yet natural tone. The pledge used no distracting filler words or vocalized pauses",
          4: "Speaking was clear and maintained an appropriate and consistent tone. There were very few filler words",
          3: "Speaking was understandable but included minor filler words. Tone was generally monotone or slightly inconsistent",
          2: "Speaking was often monotonic or too quiet to hear clearly with a presence of a distracting amount of filler words",
          1: "Speaking was rambling, unclear, or difficult to hear. Tone was overly casual or inappropriate",
        },
      },
      {
        key: "transitions",
        label: "Conversational Transitions",
        rubric: {
          5: "Transitions were highly logical and relevant, building upon previous topics. The conversation flowed well, making it easy to follow",
          4: "Transitions were smooth and clearly relevant to the preceding topic. The change was easy to follow and maintained a good flow",
          3: "Transitions were acceptable but sometimes felt abrupt or slightly forced, requiring attentiveness. The new topic was generally relevant",
          2: "Transitions were awkward/sudden, often changing the subject without a clear logical link. This interrupted the flow and confused the listener",
          1: "Topic changes were random and jarring, showing a lack of logical relevance to the ongoing conversation. The flow was broken",
        },
      },
      {
        key: "presence",
        label: "Presence & Engagement",
        rubric: {
          5: "Consistent eye contact throughout the meeting. Active listening indicated by body language and no distracting movements or gestures",
          4: "Steady eye contact during the majority of the 1:1. Active listening shown through appropriate body language with a few distracting gestures",
          3: "Satisfactory but inconsistent eye contact. General attentiveness hindered by minor distracting hand gestures",
          2: "Significant lack of eye contact and presence of distracting movements. Body language suggests the pledge is disengaged",
          1: "Distracting body language with visible signs of disengagement that make the pledge appear disrespectful or uninterested",
        },
      },
    ],
  },
];

export const NOTES_MIN = 10;
export const NOTES_MAX = 4000;

export const emptyRatings = () =>
  Object.fromEntries(SECTIONS.map((s) => [s.key, Object.fromEntries(s.metrics.map((m) => [m.key, null]))]));
