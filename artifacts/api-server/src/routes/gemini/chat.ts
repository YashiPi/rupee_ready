import { Router } from "express";
import { db, expensesTable, incomeTable, goalsTable, subscriptionsTable } from "@workspace/db";
import { eq, and, sql as drizzleSql } from "drizzle-orm";
import { requireAuth } from "../../middlewares/requireAuth";
import { GoogleGenAI } from "@google/genai";

const geminiApiKey = process.env.GEMINI_API_KEY;
if (!geminiApiKey) {
  console.warn("GEMINI_API_KEY is not set — AI Finance Buddy will not work");
}
const ai = geminiApiKey ? new GoogleGenAI({ apiKey: geminiApiKey }) : null;

const router = Router();

const rateLimitMap = new Map<string, { count: number; resetAt: number }>();
const RATE_LIMIT = 20;
const RATE_WINDOW_MS = 60 * 60 * 1000;

function checkRateLimit(userId: string): boolean {
  const now = Date.now();
  const entry = rateLimitMap.get(userId);
  if (!entry || now > entry.resetAt) {
    rateLimitMap.set(userId, { count: 1, resetAt: now + RATE_WINDOW_MS });
    return true;
  }
  if (entry.count >= RATE_LIMIT) {
    return false;
  }
  entry.count++;
  return true;
}

setInterval(() => {
  const now = Date.now();
  for (const [userId, entry] of rateLimitMap.entries()) {
    if (now > entry.resetAt) {
      rateLimitMap.delete(userId);
    }
  }
}, 5 * 60 * 1000);

router.post("/gemini/chat", requireAuth, async (req: any, res) => {
  const userId: string = req.userId;

  if (!checkRateLimit(userId)) {
    res.status(429).json({
      error: "You've reached your limit for this hour — come back soon!",
    });
    return;
  }

  const { message, history = [] } = req.body as {
    message: string;
    history?: { role: string; content: string }[];
  };

  if (!message || typeof message !== "string" || message.trim().length === 0) {
    res.status(400).json({ error: "Message is required" });
    return;
  }

  const currentMonth = new Date().toISOString().slice(0, 7);

  const [expenses, incomeRows, goals, subs] = await Promise.all([
    db
      .select()
      .from(expensesTable)
      .where(
        and(
          eq(expensesTable.userId, userId),
          drizzleSql`to_char(${expensesTable.date}, 'YYYY-MM') = ${currentMonth}`
        )
      ),
    db
      .select()
      .from(incomeTable)
      .where(
        and(
          eq(incomeTable.userId, userId),
          drizzleSql`to_char(${incomeTable.date}, 'YYYY-MM') = ${currentMonth}`
        )
      ),
    db.select().from(goalsTable).where(eq(goalsTable.userId, userId)),
    db.select().from(subscriptionsTable).where(eq(subscriptionsTable.userId, userId)),
  ]);

  const totalExpenses = expenses.reduce((sum, e) => sum + parseFloat(e.amount), 0);
  const totalIncome = incomeRows.reduce((sum, r) => sum + parseFloat(r.amount), 0);
  const activeGoals = goals.filter((g) => !g.isCompleted).length;

  const spentByCategory: Record<string, number> = {};
  for (const e of expenses) {
    spentByCategory[e.category] = (spentByCategory[e.category] || 0) + parseFloat(e.amount);
  }
  const topCategory =
    Object.entries(spentByCategory).sort(([, a], [, b]) => b - a)[0]?.[0] ?? "none";

  function monthlyEquivalent(amountInr: string, cycle: string): number {
    const amt = parseFloat(amountInr);
    if (cycle === "quarterly") return amt / 3;
    if (cycle === "annually") return amt / 12;
    return amt;
  }
  const totalSubsMonthly = subs.reduce(
    (sum, s) => sum + monthlyEquivalent(s.amountInr, s.billingCycle),
    0
  );
  const zombieSubs = subs.filter((s) => s.usageFrequency === "never").length;

  const systemPrompt = `You are Finance Buddy, an AI personal finance assistant for RupeeReady — a finance app made for Indian college students and fresh graduates.

Your personality:
- Speak like a knowledgeable friend, not a banker — warm, clear, and real
- Explain Like the user is 22: no jargon without explanation, relatable examples (chai, OTT subscriptions, rent)
- Always use Indian context: ₹, ELSS, PPF, EPF, TDS, Old/New Tax Regime, CIBIL, UPI, FD, RD, NPS, Nifty50
- Be concise but thorough — 3-5 sentences max per response unless asked for more
- Never be judgmental about spending habits
- Celebrate smart money moves

User's financial snapshot this month (${currentMonth}):
- Total income: ₹${totalIncome.toFixed(0)}
- Total expenses: ₹${totalExpenses.toFixed(0)}
- Net savings: ₹${(totalIncome - totalExpenses).toFixed(0)}
- Top spending category: ${topCategory}
- Active savings goals: ${activeGoals}
- Monthly subscription spend (SubRadar): ₹${totalSubsMonthly.toFixed(0)} across ${subs.length} subscriptions
- Zombie subscriptions (never used): ${zombieSubs}

Use this data to personalize your answers when relevant. If the user hasn't entered much data yet, gently encourage them to track more. When asked about subscriptions, reference the SubRadar data above.`;

  const chatMessages = [
    ...history.slice(-10).map((m) => ({
      role: m.role === "assistant" ? "model" : ("user" as "model" | "user"),
      parts: [{ text: m.content }],
    })),
    {
      role: "user" as const,
      parts: [{ text: message }],
    },
  ];

  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");

  if (!ai) {
    res.write(`data: ${JSON.stringify({ error: "AI is not configured. Please set GEMINI_API_KEY." })}\n\n`);
    res.end();
    return;
  }

  try {
    const stream = await ai.models.generateContentStream({
      model: "gemini-2.5-flash",
      contents: chatMessages,
      config: {
        maxOutputTokens: 8192,
        systemInstruction: systemPrompt,
      },
    });

    for await (const chunk of stream) {
      const text = chunk.text;
      if (text) {
        res.write(`data: ${JSON.stringify({ content: text })}\n\n`);
      }
    }

    res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
    res.end();
  } catch (err: any) {
    res.write(`data: ${JSON.stringify({ error: "Something went wrong. Please try again." })}\n\n`);
    res.end();
  }
});

export default router;
