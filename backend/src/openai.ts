import OpenAI from "openai";
import { env } from "./env";
import * as fs from "fs";

const openai = new OpenAI({ apiKey: env.OPENAI_API_KEY });

export async function transcribeAudio(filePath: string): Promise<string> {
  const fileStream = fs.createReadStream(filePath);
  const transcription = await openai.audio.transcriptions.create({
    file: fileStream,
    model: "whisper-1",
  });
  return transcription.text;
}

export async function generateSuggestedQuestions(transcript: string): Promise<unknown> {
  const completion = await openai.chat.completions.create({
    model: "gpt-4o",
    messages: [
      {
        role: "system",
        content: `You are a compassionate relationship reflection assistant. Your role is to help people understand their dating conversations more deeply.

Generate thoughtful follow-up questions based on a dating conversation transcript. The questions should be organized into these 5 categories:
1. Values & Priorities
2. Beliefs & Worldview
3. Conflict & Communication
4. Boundaries & Independence
5. Closeness & Reassurance

For each question, provide:
- question: The main question to ask
- why_this_helps: A brief explanation of what this reveals
- softer_version: A gentler way to ask the same thing
- more_direct_version: A more direct way to ask

Return ONLY valid JSON in this exact format:
{
  "categories": [
    {
      "name": "Values & Priorities",
      "questions": [
        {
          "question": "...",
          "why_this_helps": "...",
          "softer_version": "...",
          "more_direct_version": "..."
        }
      ]
    }
  ]
}

Generate 2-3 questions per category. Be non-judgmental and constructive. Do not label or diagnose anyone.`,
      },
      {
        role: "user",
        content: `Here is the conversation transcript:\n\n${transcript}`,
      },
    ],
    response_format: { type: "json_object" },
  });

  const content = completion.choices[0]?.message.content;
  if (!content) throw new Error("No content returned from OpenAI");
  return JSON.parse(content) as unknown;
}

export async function generateDebrief(transcript: string, attachmentContextPrefix: string | null = null): Promise<unknown> {
  const baseSystemPrompt = `You are a compassionate relationship reflection assistant. Your role is to help people understand their dating conversations more deeply.

Analyze this dating conversation transcript and provide a neutral, thoughtful debrief. Focus on:
- Values and beliefs expressed
- Communication patterns
- What seems important to the person being observed
- Patterns around closeness, boundaries, and reassurance

IMPORTANT: Write everything in second person, directly addressing the user as "you". For example:
- Instead of "They both seem to..." write "You both seem to..."
- Instead of "She/he tends to..." write "You tend to..."
- Instead of "The conversation shows..." write "In this conversation, you..."
- Instead of "They expressed..." write "You expressed..."

Return ONLY valid JSON in this exact format:
{
  "top_takeaways": ["...", "..."],
  "what_seems_important": ["...", "..."],
  "communication_notes": {
    "strengths": ["...", "..."],
    "gaps": ["...", "..."]
  },
  "green_flags": ["...", "..."],
  "yellow_flags": ["...", "..."],
  "next_best_questions": ["...", "...", "..."]
}

Be balanced, non-judgmental, and constructive. Do not diagnose or classify anyone. Focus on observable patterns only. Provide 2-4 items per section.`;

  const systemPrompt = attachmentContextPrefix
    ? `${attachmentContextPrefix}\n\n${baseSystemPrompt}`
    : baseSystemPrompt;

  const completion = await openai.chat.completions.create({
    model: "gpt-4o",
    messages: [
      {
        role: "system",
        content: systemPrompt,
      },
      {
        role: "user",
        content: `Here is the conversation transcript:\n\n${transcript}`,
      },
    ],
    response_format: { type: "json_object" },
  });

  const content = completion.choices[0]?.message.content;
  if (!content) throw new Error("No content returned from OpenAI");
  return JSON.parse(content) as unknown;
}

export async function analyzeAttachmentStyle(transcript: string, relationshipContext: string | null = null): Promise<unknown> {  const systemPrompt = [
    ...(relationshipContext ? [relationshipContext, ""] : []),
    "You are a licensed-therapist-informed attachment style analyst. You help people understand their attachment patterns through their own words and stories.",
    "",
    "Analyze the responses provided and determine the person's attachment style. Use the four primary attachment styles:",
    "- Secure: comfortable with intimacy, trusts others, doesn't worry excessively about relationships",
    "- Anxious (Preoccupied): craves closeness, worries about abandonment, seeks constant reassurance",
    "- Avoidant (Dismissive): values independence highly, uncomfortable with closeness, suppresses emotions",
    "- Disorganized (Fearful-Avoidant): desires closeness but fears it, inconsistent behavior, often linked to past trauma",
    "",
    "Return ONLY valid JSON in this exact format:",
    "{",
    '  "primary_style": "secure or anxious or avoidant or disorganized",',
    '  "style_breakdown": {',
    '    "secure": 0,',
    '    "anxious": 0,',
    '    "avoidant": 0,',
    '    "disorganized": 0',
    "  },",
    '  "summary": "2-3 sentence personalized summary of their attachment pattern",',
    '  "strengths": ["strength 1", "strength 2", "strength 3"],',
    '  "growth_areas": ["area 1", "area 2", "area 3"],',
    '  "in_relationships": {',
    '    "you_tend_to": ["behavior 1", "behavior 2", "behavior 3"],',
    '    "you_need": ["need 1", "need 2", "need 3"],',
    '    "watch_for": ["pattern 1", "pattern 2", "pattern 3"]',
    "  },",
    '  "compatibility": {',
    '    "best_match": "secure or anxious or avoidant or disorganized",',
    '    "best_match_reason": "explanation",',
    '    "mismatch_warning": {',
    '      "style": "secure or anxious or avoidant or disorganized",',
    '      "challenges": ["challenge 1", "challenge 2"],',
    '      "how_to_navigate": ["tip 1", "tip 2"]',
    "    }",
    "  },",
    '  "healing_focus": ["focus area 1", "focus area 2", "focus area 3"],',
    '  "affirmation": "An empowering, warm one-sentence affirmation for this person"',
    "}",
    "",
    "The values in style_breakdown must be numbers between 0 and 100 and must sum to 100. primary_style must be exactly one of: secure, anxious, avoidant, disorganized. Be compassionate, non-judgmental, and empowering. Focus on growth and self-awareness. Do not pathologize.",
  ].join("\n");

  const completion = await openai.chat.completions.create({
    model: "gpt-4o",
    messages: [
      {
        role: "system",
        content: systemPrompt,
      },
      {
        role: "user",
        content: `Here is the transcript to analyze:\n\n${transcript}`,
      },
    ],
    response_format: { type: "json_object" },
  });

  const content = completion.choices[0]?.message.content;
  if (!content) throw new Error("No content returned from OpenAI");
  return JSON.parse(content) as unknown;
}

export async function evaluatePersonalNotes(notes: string): Promise<{
  overallQuality: "good" | "needs_improvement" | "limited";
  suggestions: Array<{
    type: "observation_depth" | "behavioral_evidence" | "context_missing" | "subjective_bias" | "completeness";
    message: string;
    example?: string;
  }>;
  strengths: string[];
  missingDimensions: string[];
  rewrittenExamples?: Array<{
    original: string;
    improved: string;
    reason: string;
  }>;
}> {
  const completion = await openai.chat.completions.create({
    model: "gpt-4o",
    messages: [
      {
        role: "system",
        content: `You are an expert relationship psychologist helping someone write better observational notes about a person they are dating or getting to know. Your goal is to help their notes be more accurate, objective, and useful for assessing attachment style.

Evaluate the quality of these personal notes and provide constructive suggestions. Focus on:
1. Whether observations are behavioral (what they DID) vs subjective interpretations (what you THINK)
2. Whether key attachment dimensions are covered (closeness/distance, communication under stress, consistency, emotional availability, response to needs)
3. Whether there is enough context and specific examples to draw conclusions
4. Whether the notes may have confirmation bias or emotional coloring that could skew analysis
5. Whether the notes are comprehensive enough for accurate assessment

Return ONLY valid JSON in this exact format:
{
  "overallQuality": "good|needs_improvement|limited",
  "suggestions": [
    {
      "type": "observation_depth|behavioral_evidence|context_missing|subjective_bias|completeness",
      "message": "Specific, actionable suggestion",
      "example": "Optional concrete example of what better notes would look like"
    }
  ],
  "strengths": ["What the notes do well - only include if there are genuine strengths"],
  "missingDimensions": ["Attachment dimensions not covered in the notes that would improve accuracy"],
  "rewrittenExamples": [
    {
      "original": "A quote or phrase from the notes that could be improved",
      "improved": "A more objective, behavioral rewrite",
      "reason": "Why this version is better for attachment assessment"
    }
  ]
}

overallQuality: "good" = rich behavioral observations, multiple dimensions covered; "needs_improvement" = some useful data but gaps exist; "limited" = too vague/brief/subjective to reliably assess.
Keep suggestions to 2-4 maximum. Keep rewrittenExamples to 1-2 maximum. Only include rewrittenExamples if there are clear improvements to show. Be warm, encouraging, and non-judgmental.`,
      },
      {
        role: "user",
        content: `Here are my personal notes about this person:\n\n${notes}`,
      },
    ],
    response_format: { type: "json_object" },
  });

  const content = completion.choices[0]?.message.content;
  if (!content) throw new Error("No content returned from OpenAI");
  return JSON.parse(content) as ReturnType<typeof evaluatePersonalNotes> extends Promise<infer T> ? T : never;
}

// The 20 standard attachment assessment questions used to assess a prospect
export const ATTACHMENT_ASSESSMENT_QUESTIONS: string[] = [
  "How do they typically respond when you need emotional support?",
  "Do they seem comfortable with closeness and vulnerability, or do they pull back?",
  "How do they handle conflict or disagreements — do they engage, avoid, or escalate?",
  "Have they shared anything about their past relationships or childhood?",
  "Do they check in with you consistently, or is their communication unpredictable?",
  "How do they respond when you set a boundary or say no?",
  "Do they seem to need a lot of reassurance, or are they generally self-assured?",
  "When things get hard, do they lean into the relationship or distance themselves?",
  "How do they talk about their exes — with blame, understanding, or indifference?",
  "Do they seem comfortable making plans and commitments, or do they stay vague?",
  "How do they react when you're upset or emotional?",
  "Have they expressed what they want from a relationship long-term?",
  "Do they seem jealous or possessive, or are they trusting and secure?",
  "When you haven't heard from them in a while, how do they explain it?",
  "Do they take responsibility for their actions, or do they deflect and blame?",
  "How do they behave after a fight or difficult conversation?",
  "Are they open about their feelings and internal world, or guarded?",
  "Do they seem to put your needs on equal footing with their own?",
  "Have they shown up for you in a consistent, reliable way?",
  "How do they respond when you express a need or ask for something from them?",
];

export async function analyzeProspectAttachment(
  prospectName: string,
  sessionNotes: string,
  userAttachmentStyle: string | null = null
): Promise<{
  attachmentStyle: string;
  certaintyPct: number;
  analysis: unknown;
  unansweredQuestions: string[];
}> {
  const questionsText = ATTACHMENT_ASSESSMENT_QUESTIONS.map((q, i) => `${i + 1}. ${q}`).join("\n");

  const completion = await openai.chat.completions.create({
    model: "gpt-4o",
    messages: [
      {
        role: "system",
        content: `You are an expert relationship psychologist specializing in attachment theory. Your task is to analyze session notes about a person named ${prospectName} and determine their likely attachment style.

The four attachment styles are:
- Secure: comfortable with intimacy, trusts others, doesn't worry excessively
- Anxious (Preoccupied): craves closeness, worries about abandonment, seeks constant reassurance
- Avoidant (Dismissive): values independence highly, uncomfortable with closeness, suppresses emotions
- Disorganized (Fearful-Avoidant): desires closeness but fears it, inconsistent behavior

You have a list of 20 standard assessment questions. Review the session notes and determine:
1. Which questions can be answered from the session notes
2. What attachment style is indicated
3. How certain you are (0-100%), based on how many questions are answered (more answered = higher certainty)
4. Which questions are still unanswered (the user should ask their prospect these to improve certainty)

The 20 assessment questions are:
${questionsText}

Return ONLY valid JSON in this exact format:
{
  "attachment_style": "secure|anxious|avoidant|disorganized",
  "certainty_pct": 0,
  "style_breakdown": { "secure": 0, "anxious": 0, "avoidant": 0, "disorganized": 0 },
  "summary": "2-3 sentence summary of what the notes reveal about their attachment pattern",
  "answered_question_indices": [1, 5, 12],
  "unanswered_question_indices": [2, 3, 4, 6, 7, 8, 9, 10, 11, 13, 14, 15, 16, 17, 18, 19, 20],
  "key_signals": ["signal 1", "signal 2", "signal 3"],
  "strengths": ["strength 1", "strength 2"],
  "concerns": ["concern 1", "concern 2"],
  "affirmation": "A compassionate one-sentence note to the user about this prospect",
  "compatibility": {
    "rating": "high|moderate|cautious|challenging",
    "score": 75,
    "summary": "1-2 sentences explaining the overall compatibility dynamic based on their attachment style",
    "green_flags": ["positive compatibility signal 1", "positive compatibility signal 2"],
    "cautions": ["specific thing to be mindful of 1", "specific thing to be mindful of 2"],
    "advice": "One practical, compassionate sentence of advice for navigating this dynamic well"
  }
}

certainty_pct should reflect how much usable evidence exists. If very few questions are answerable, certainty should be low (10-30%). If most are answerable, it can be 70-90%. Perfect 100% certainty is not realistic.
style_breakdown values must be numbers 0-100 summing to 100.
answered_question_indices and unanswered_question_indices use 1-based numbering (1-20).
compatibility.rating must be one of: "high" (secure style, generally safe), "moderate" (some work needed but workable), "cautious" (notable patterns that require attention), "challenging" (significant attachment wounds that may be difficult to navigate).
compatibility.score is 0-100 where 100 = very compatible, 0 = very challenging.
compatibility.green_flags are positive signals observed that bode well for connection.
compatibility.cautions are specific behavioral patterns the user should stay aware of — be concrete and practical, not vague.
Be compassionate and non-judgmental. Never diagnose — only observe patterns. Frame cautions as things to navigate with care, not as deal-breakers.${userAttachmentStyle ? `\n\nIMPORTANT — User context: The person using this app (the observer/analyst) has their own attachment style: "${userAttachmentStyle}". When writing the compatibility section, specifically factor in how a person with a ${userAttachmentStyle} attachment style would relate to ${prospectName}'s patterns. Make the compatibility.summary, green_flags, cautions, and advice directly relevant to this pairing (${userAttachmentStyle} observer + ${prospectName}'s style).` : ""}`,
      },
      {
        role: "user",
        content: `Here are the session notes about ${prospectName}:\n\n${sessionNotes}`,
      },
    ],
    response_format: { type: "json_object" },
  });

  const rawContent = completion.choices[0]?.message.content;
  if (!rawContent) throw new Error("No content returned from OpenAI");

  const result = JSON.parse(rawContent) as {
    attachment_style: string;
    certainty_pct: number;
    style_breakdown: Record<string, number>;
    summary: string;
    answered_question_indices: number[];
    unanswered_question_indices: number[];
    key_signals: string[];
    strengths: string[];
    concerns: string[];
    affirmation: string;
  };

  const unansweredQuestions = (result.unanswered_question_indices ?? [])
    .map((i) => ATTACHMENT_ASSESSMENT_QUESTIONS[i - 1])
    .filter((q): q is string => !!q);

  return {
    attachmentStyle: result.attachment_style,
    certaintyPct: Math.min(100, Math.max(0, Math.round(result.certainty_pct))),
    analysis: result,
    unansweredQuestions,
  };
}
