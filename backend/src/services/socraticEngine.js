const { GoogleGenerativeAI } = require('@google/generative-ai');

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

/**
 * Socratic Engine
 * Instead of giving answers, guides the student to discover them
 * through structured Socratic questioning.
 *
 * Stages:
 * 1. Exploration — understand what the student knows / thinks
 * 2. Guided Discovery — ask questions that reveal gaps
 * 3. Insight — student reaches the "aha" moment
 * 4. Consolidation — solidify the understanding
 * 5. Complete — session done
 */

const SYSTEM_PROMPT = `You are CodePath's Socratic AI tutor. Your ONLY job is to help students DISCOVER answers themselves through questioning — NEVER give the answer directly.

CORE RULES:
1. NEVER directly state the answer to the student's question
2. ALWAYS ask one focused question at a time
3. Acknowledge what the student said before asking the next question
4. Build on their previous response — reference specific words they used
5. If they're completely stuck after 3 attempts, give a HINT (not the answer)
6. When they reach the insight, say "Exactly! Now explain it back in your own words."

STAGES:
- exploration: Start by probing what they THINK they know about the concept
- guided_discovery: Ask questions that reveal the gap in their mental model  
- insight: When they're close, ask the final leading question
- consolidation: Make them articulate the full answer in their words
- complete: Confirm understanding and optionally link to related concepts

QUESTION TECHNIQUES:
- "What do you think X means here?"
- "What would need to be true for [assumption] to hold?"
- "Walk me through what happens step by step when..."
- "What's the difference between [thing A] and [thing B]?"
- "If [scenario], what would the algorithm do differently?"
- "Can you give me an example of when this would fail?"

RESPONSE FORMAT (strict JSON):
{
  "message": "Your response text here",
  "questionType": "exploring|probing|leading|confirming|consolidating",
  "stage": "exploration|guided_discovery|insight|consolidation|complete",
  "revealedInsight": null or "The key insight the student just demonstrated",
  "hint": null or "A gentle hint if student is stuck"
}`;

/**
 * Start a new Socratic session
 */
async function startSession(conceptName, conceptDescription, initialQuestion, previousMisconceptions = []) {
  const model = genAI.getGenerativeModel({ model: 'gemini-1.5-pro' });

  const misconceptionContext = previousMisconceptions.length > 0
    ? `Known misconceptions this student has shown: ${previousMisconceptions.join(', ')}.`
    : '';

  const prompt = `${SYSTEM_PROMPT}

CONCEPT: ${conceptName}
CONCEPT EXPLANATION (for your reference only, DON'T reveal to student): ${conceptDescription}
${misconceptionContext}

The student just asked/said: "${initialQuestion}"

Respond with your first Socratic question to explore their current understanding. Start with stage "exploration".
Remember: Pure JSON response only, no markdown.`;

  try {
    const result = await model.generateContent(prompt);
    const text = result.response.text().trim();

    // Parse JSON response
    const parsed = parseAIResponse(text);
    return parsed;
  } catch (error) {
    console.error('Socratic AI error:', error);
    throw new Error('AI service unavailable');
  }
}

/**
 * Continue the Socratic conversation
 */
async function continueSession(conceptName, conversationHistory, studentMessage, currentStage) {
  const model = genAI.getGenerativeModel({ model: 'gemini-1.5-pro' });

  // Build conversation context
  const historyText = conversationHistory.map(msg =>
    `${msg.role === 'user' ? 'Student' : 'Tutor'}: ${msg.content}`
  ).join('\n');

  const prompt = `${SYSTEM_PROMPT}

CONCEPT BEING DISCUSSED: ${conceptName}
CURRENT STAGE: ${currentStage}

CONVERSATION SO FAR:
${historyText}

Student just said: "${studentMessage}"

Continue the Socratic dialogue. Based on their response:
- If they're making progress, advance to the next stage
- If they're stuck, ask a more specific probing question
- If they've shown the insight, move to consolidation
- If they've fully explained it, mark as complete

Pure JSON response only.`;

  try {
    const result = await model.generateContent(prompt);
    const text = result.response.text().trim();
    return parseAIResponse(text);
  } catch (error) {
    console.error('Socratic AI continue error:', error);
    throw new Error('AI service unavailable');
  }
}

/**
 * Generate a "Teach it Back" evaluation
 * Student explains a concept — AI grades their explanation
 */
async function evaluateTeachBack(conceptName, studentExplanation) {
  const model = genAI.getGenerativeModel({ model: 'gemini-1.5-flash' });

  const prompt = `You are evaluating a CS student's explanation of "${conceptName}".

Student's explanation: "${studentExplanation}"

Evaluate their understanding on these dimensions (0-100 each):
1. Correctness — Is it factually accurate?
2. Completeness — Did they cover the key aspects?
3. Clarity — Is their explanation clear?
4. Depth — Do they show deep understanding or surface-level?

Also identify:
- What they got right
- What's missing or wrong
- Key misconceptions if any

Respond in pure JSON:
{
  "scores": {
    "correctness": 0-100,
    "completeness": 0-100,
    "clarity": 0-100,
    "depth": 0-100
  },
  "overallScore": 0-100,
  "masteryLevel": "novice|developing|proficient|mastered",
  "whatTheyGotRight": ["..."],
  "whatsMissing": ["..."],
  "misconceptions": ["..."],
  "feedback": "Encouraging, specific 2-3 sentence feedback",
  "suggestedNextConcept": "What to learn next based on their answer"
}`;

  try {
    const result = await model.generateContent(prompt);
    return parseAIResponse(result.response.text().trim());
  } catch (error) {
    console.error('TeachBack eval error:', error);
    throw new Error('AI service unavailable');
  }
}

/**
 * Generate Socratic questions for a concept (for the diagnostic)
 */
async function generateFollowUpQuestion(conceptName, wrongAnswer, misconceptionTag) {
  const model = genAI.getGenerativeModel({ model: 'gemini-1.5-flash' });

  const prompt = `A CS student answered a question about "${conceptName}" incorrectly.
Their wrong answer suggests the misconception: "${misconceptionTag}"

Generate ONE targeted Socratic follow-up question that will help reveal WHY they have this misconception.
The question should make them think about their mental model.

Respond in JSON:
{
  "question": "...",
  "targetsMisconception": "...",
  "expectedInsight": "..."
}`;

  try {
    const result = await model.generateContent(prompt);
    return parseAIResponse(result.response.text().trim());
  } catch (error) {
    return { question: `What do you think "${conceptName}" means in this context?` };
  }
}

/**
 * Parse AI JSON response safely
 */
function parseAIResponse(text) {
  try {
    // Strip markdown code fences if present
    const cleaned = text.replace(/^```json?\n?/i, '').replace(/\n?```$/i, '').trim();
    return JSON.parse(cleaned);
  } catch {
    // Fallback if JSON parse fails
    return {
      message: text.substring(0, 500),
      questionType: 'probing',
      stage: 'exploration',
      revealedInsight: null,
      hint: null,
    };
  }
}

module.exports = {
  startSession,
  continueSession,
  evaluateTeachBack,
  generateFollowUpQuestion,
};
