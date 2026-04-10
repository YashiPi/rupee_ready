import { Router } from "express";
import { db, expensesTable } from "@workspace/db";
import { eq, and, like, sql, desc, gte, lte } from "drizzle-orm";
import {
  CreateExpenseBody,
  DeleteExpenseParams,
  ListExpensesQueryParams,
  GetExpenseSummaryQueryParams,
  ParseSmsBody,
} from "@workspace/api-zod";
import { GoogleGenerativeAI } from "@google/generative-ai";
import { requireAuth } from "../middlewares/requireAuth";

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || "");
const geminiModel = genAI.getGenerativeModel({ model: "gemini-2.0-flash" });

const router = Router();

router.get("/expenses", requireAuth, async (req: any, res) => {
  const parseResult = ListExpensesQueryParams.safeParse(req.query);
  if (!parseResult.success) {
    res.status(400).json({ error: "Invalid query params" });
    return;
  }
  const { month, category, search, minAmount, maxAmount, dateFrom, dateTo } = parseResult.data;
  const userId = req.userId;

  let query = db.select().from(expensesTable).$dynamic();

  const conditions = [eq(expensesTable.userId, userId)];
  if (month) {
    conditions.push(sql`to_char(${expensesTable.date}, 'YYYY-MM') = ${month}`);
  }
  if (category) {
    conditions.push(eq(expensesTable.category, category));
  }
  if (search) {
    conditions.push(like(expensesTable.note, `%${search}%`));
  }
  if (minAmount !== undefined) {
    conditions.push(sql`${expensesTable.amount}::numeric >= ${minAmount}`);
  }
  if (maxAmount !== undefined) {
    conditions.push(sql`${expensesTable.amount}::numeric <= ${maxAmount}`);
  }
  if (dateFrom) {
    conditions.push(gte(expensesTable.date, dateFrom));
  }
  if (dateTo) {
    conditions.push(lte(expensesTable.date, dateTo));
  }

  query = query.where(and(...conditions));

  const expenses = await query.orderBy(desc(expensesTable.date));
  res.json(expenses.map((e) => ({
    ...e,
    amount: parseFloat(e.amount),
    createdAt: e.createdAt.toISOString(),
  })));
});

router.get("/expenses/summary", requireAuth, async (req: any, res) => {
  const parseResult = GetExpenseSummaryQueryParams.safeParse(req.query);
  if (!parseResult.success) {
    res.status(400).json({ error: "Invalid query params" });
    return;
  }
  const { month } = parseResult.data;
  const userId = req.userId;
  const currentMonth = month || new Date().toISOString().slice(0, 7);

  const expenses = await db
    .select()
    .from(expensesTable)
    .where(and(
      eq(expensesTable.userId, userId),
      sql`to_char(${expensesTable.date}, 'YYYY-MM') = ${currentMonth}`
    ))
    .orderBy(desc(sql`${expensesTable.amount}::numeric`));

  const totalExpenses = expenses.reduce((sum, e) => sum + parseFloat(e.amount), 0);

  const categoryMap: Record<string, { total: number; count: number }> = {};
  for (const e of expenses) {
    const amt = parseFloat(e.amount);
    if (!categoryMap[e.category]) categoryMap[e.category] = { total: 0, count: 0 };
    categoryMap[e.category].total += amt;
    categoryMap[e.category].count += 1;
  }

  const byCategory = Object.entries(categoryMap)
    .map(([category, { total, count }]) => ({ category, total, count }))
    .sort((a, b) => b.total - a.total);

  const topCategory = byCategory[0]?.category || null;
  const biggestSplurge = expenses[0]
    ? { amount: parseFloat(expenses[0].amount), note: expenses[0].note || "", category: expenses[0].category }
    : undefined;

  res.json({ totalExpenses, byCategory, topCategory, biggestSplurge });
});

router.post("/expenses/parse-sms", requireAuth, async (req: any, res) => {
  const parseResult = ParseSmsBody.safeParse(req.body);
  if (!parseResult.success) {
    res.status(400).json({ error: "Invalid body" });
    return;
  }
  const { sms } = parseResult.data;
  const today = new Date().toISOString().split("T")[0];

  const prompt = `You are a UPI/bank SMS parser for Indian users. Extract expense details from the SMS and return ONLY a valid JSON object with these fields:
- amount: number (the debit/payment amount in rupees, no currency symbol)
- merchant: string (merchant/payee name, e.g. "Swiggy", "Amazon", "BigBazaar")
- date: string (ISO format YYYY-MM-DD, today if not mentioned: ${today})
- category: string (one of: Food, Travel, Shopping, Entertainment, Subscriptions, Utilities, Education, Healthcare, Rent, Other)
- paymentMethod: string (one of: UPI, Credit Card, Debit Card, Net Banking, Cash)
- note: string (merchant name + short context, e.g. "Swiggy order")
- confidence: string ("high" if amount+merchant clear, "medium" if some guessing, "low" if very unclear)

If this is not a debit/expense SMS (e.g. it's a credit/income), return: {"error": "Not a debit transaction"}
Return ONLY the JSON, no markdown, no explanation.

SMS: ${sms}`;

  try {
    const result = await geminiModel.generateContent(prompt);
    const rawText = result.response.text().trim().replace(/^```json\n?/, "").replace(/\n?```$/, "");
    const parsed = JSON.parse(rawText);
    res.json(parsed);
  } catch (err: any) {
    console.error("SMS parse error:", err?.message || err);
    res.status(500).json({ error: "Failed to parse SMS", detail: err?.message });
  }
});

router.post("/expenses", requireAuth, async (req: any, res) => {
  const parseResult = CreateExpenseBody.safeParse(req.body);
  if (!parseResult.success) {
    res.status(400).json({ error: "Invalid body", issues: parseResult.error.issues });
    return;
  }
  const data = parseResult.data;
  const userId = req.userId;
  const [expense] = await db.insert(expensesTable).values({
    userId,
    amount: String(data.amount),
    category: data.category,
    note: data.note,
    date: data.date,
    paymentMethod: data.paymentMethod,
  }).returning();

  res.status(201).json({
    ...expense,
    amount: parseFloat(expense.amount),
    createdAt: expense.createdAt.toISOString(),
  });
});

router.delete("/expenses/:id", requireAuth, async (req: any, res) => {
  const parseResult = DeleteExpenseParams.safeParse(req.params);
  if (!parseResult.success) {
    res.status(400).json({ error: "Invalid id" });
    return;
  }
  const { id } = parseResult.data;
  const userId = req.userId;
  await db.delete(expensesTable).where(and(eq(expensesTable.id, id), eq(expensesTable.userId, userId)));
  res.json({ success: true });
});

export default router;
