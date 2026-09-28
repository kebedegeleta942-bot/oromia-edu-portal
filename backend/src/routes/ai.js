const express = require("express");
const { query } = require("../db");
const { requireAuth } = require("../middleware/auth");
const { getSubscriptionStatus } = require("../utils/subscriptionStatus");

const router = express.Router();

const STUDENT_SYSTEM_PROMPT = `You are a friendly, patient study assistant for Grade 5-8 students in
Oromia, Ethiopia, preparing for Ministry exams. Explain concepts simply, use short
sentences, give one worked example when helpful, and encourage the student. If asked
something unrelated to schoolwork, gently redirect to studying. Keep answers concise
(under ~150 words) unless the student asks for more detail.`;

const TEACHER_SYSTEM_PROMPT = `You are an instructional design assistant for Grade 5-8 teachers in
Oromia, Ethiopia. Be practical, curriculum-appropriate, and concise. When asked for a quiz or
practice questions, number them clearly and include an answer key at the end. When asked for a
lesson plan, structure it with: Objective, Materials, Introduction, Main Activity, Assessment,
and Time Estimate. When asked for teaching methods, give concrete, classroom-ready techniques
suited to under-resourced classrooms (limited materials, mixed-ability groups, no electricity
assumed unless stated otherwise).`;

async function callClaude(systemPrompt, userMessage, maxTokens) {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) return { configured: false, text: null };

  const model = process.env.ANTHROPIC_MODEL || "claude-sonnet-4-6";
  const apiRes = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model,
      max_tokens: maxTokens,
      system: systemPrompt,
      messages: [{ role: "user", content: userMessage }],
    }),
  });

  if (!apiRes.ok) {
    const errText = await apiRes.text();
    console.error("Anthropic API error:", apiRes.status, errText);
    return { configured: true, error: true, text: null };
  }

  const data = await apiRes.json();
  const textBlock = (data.content || []).find((c) => c.type === "text");
  return { configured: true, text: textBlock ? textBlock.text : "Sorry, I couldn't generate a response." };
}

// POST /api/ai/chat  { message } — study assistant (students) or general
// Q&A (teachers/admin). Requires an active subscription for students/teachers.
router.post("/chat", requireAuth, async (req, res) => {
  try {
    const { message } = req.body;
    if (!message || !message.trim()) {
      return res.status(400).json({ error: "Please enter a question." });
    }

    if (req.user.role !== "admin") {
      const status = await getSubscriptionStatus(req.user.id);
      if (!status.active) {
        return res.status(403).json({ error: "Subscribe to unlock the AI assistant." });
      }
    }

    const systemPrompt = req.user.role === "teacher" ? TEACHER_SYSTEM_PROMPT : STUDENT_SYSTEM_PROMPT;
    const result = await callClaude(systemPrompt, message, 500);

    if (!result.configured) {
      return res.json({
        response: "The AI assistant isn't set up yet. Ask your admin to add an ANTHROPIC_API_KEY to the server's .env file to enable it.",
        configured: false,
      });
    }
    if (result.error) {
      return res.status(502).json({ error: "The AI assistant is temporarily unavailable." });
    }

    await query(
      "INSERT INTO ai_chat_logs (user_id, message, response, created_at) VALUES ($1,$2,$3, now())",
      [req.user.id, message, result.text]
    );

    res.json({ response: result.text, configured: true });
  } catch (err) {
    console.error("AI chat error:", err);
    res.status(500).json({ error: "The AI assistant ran into a problem. Please try again." });
  }
});

// POST /api/ai/generate  { tool, subject, grade, topic, extra }
// Teacher tools: 'quiz', 'practice_questions', 'lesson_plan', 'teaching_methods'
router.post("/generate", requireAuth, async (req, res) => {
  try {
    if (req.user.role !== "teacher" && req.user.role !== "admin") {
      return res.status(403).json({ error: "Teacher access required." });
    }
    if (req.user.role === "teacher") {
      const status = await getSubscriptionStatus(req.user.id);
      if (!status.active) {
        return res.status(403).json({ error: "Subscribe to unlock the teacher tools." });
      }
    }

    const { tool, subject, grade, topic, extra } = req.body;
    const validTools = ["quiz", "practice_questions", "lesson_plan", "teaching_methods"];
    if (!validTools.includes(tool) || !subject || !grade || !topic) {
      return res.status(400).json({ error: "tool, subject, grade, and topic are required." });
    }

    const prompts = {
      quiz: `Create a 10-question multiple choice quiz for Grade ${grade} ${subject} on the topic "${topic}". Include an answer key at the end.`,
      practice_questions: `Create 8 practice questions (mixed short-answer and problem-solving) for Grade ${grade} ${subject} on "${topic}", with full worked answers and explanations.`,
      lesson_plan: `Create a 40-minute lesson plan for Grade ${grade} ${subject} on "${topic}".`,
      teaching_methods: `Suggest 3-4 effective teaching methods/activities for teaching "${topic}" to Grade ${grade} ${subject} students in a typical Oromia classroom.`,
    };
    const userMessage = prompts[tool] + (extra ? `\nAdditional instructions: ${extra}` : "");

    const result = await callClaude(TEACHER_SYSTEM_PROMPT, userMessage, 1200);

    if (!result.configured) {
      return res.json({
        response: "This tool needs an ANTHROPIC_API_KEY configured by your admin to work.",
        configured: false,
      });
    }
    if (result.error) {
      return res.status(502).json({ error: "The generator is temporarily unavailable." });
    }

    await query(
      "INSERT INTO ai_chat_logs (user_id, message, response, created_at) VALUES ($1,$2,$3, now())",
      [req.user.id, `[${tool}] ${subject} G${grade}: ${topic}`, result.text]
    );

    res.json({ response: result.text, configured: true });
  } catch (err) {
    console.error("AI generate error:", err);
    res.status(500).json({ error: "Could not generate content. Please try again." });
  }
});

// GET /api/ai/history — user's own past AI interactions
router.get("/history", requireAuth, async (req, res) => {
  const result = await query(
    "SELECT message, response, created_at FROM ai_chat_logs WHERE user_id=$1 ORDER BY created_at DESC LIMIT 50",
    [req.user.id]
  );
  res.json(result.rows);
});

module.exports = router;
