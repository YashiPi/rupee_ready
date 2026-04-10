import { Router } from "express";
import { db, incomeTable } from "@workspace/db";
import { eq, and, sql, desc } from "drizzle-orm";
import {
  CreateIncomeBody,
  DeleteIncomeParams,
  ListIncomeQueryParams,
} from "@workspace/api-zod";
import { requireAuth } from "../middlewares/requireAuth";

const router = Router();

router.get("/income", requireAuth, async (req: any, res) => {
  const parseResult = ListIncomeQueryParams.safeParse(req.query);
  if (!parseResult.success) {
    res.status(400).json({ error: "Invalid query params" });
    return;
  }
  const { month } = parseResult.data;
  const userId = req.userId;

  const conditions: any[] = [eq(incomeTable.userId, userId)];
  if (month) {
    conditions.push(sql`to_char(${incomeTable.date}, 'YYYY-MM') = ${month}`);
  }

  const rows = await db.select().from(incomeTable).where(and(...conditions)).orderBy(desc(incomeTable.date));

  res.json(rows.map((r) => ({
    ...r,
    amount: parseFloat(r.amount),
    createdAt: r.createdAt.toISOString(),
  })));
});

router.get("/income/summary", requireAuth, async (req: any, res) => {
  const userId = req.userId;
  const all = await db.select().from(incomeTable).where(eq(incomeTable.userId, userId)).orderBy(desc(incomeTable.date));

  const monthMap: Record<string, { total: number; fixed: number; variable: number }> = {};
  let totalIncome = 0;
  let fixedIncome = 0;
  let variableIncome = 0;

  for (const r of all) {
    const amt = parseFloat(r.amount);
    const month = String(r.date).slice(0, 7);
    if (!monthMap[month]) monthMap[month] = { total: 0, fixed: 0, variable: 0 };
    monthMap[month].total += amt;
    if (r.isFixed) {
      monthMap[month].fixed += amt;
      fixedIncome += amt;
    } else {
      monthMap[month].variable += amt;
      variableIncome += amt;
    }
    totalIncome += amt;
  }

  const currentMonth = new Date().toISOString().slice(0, 7);
  const currentTotal = monthMap[currentMonth]?.total || 0;

  // Get previous month
  const prevDate = new Date();
  prevDate.setMonth(prevDate.getMonth() - 1);
  const prevMonth = prevDate.toISOString().slice(0, 7);
  const prevTotal = monthMap[prevMonth]?.total || 0;

  const growthPercent = prevTotal > 0 ? ((currentTotal - prevTotal) / prevTotal) * 100 : 0;

  // Last 6 months
  const monthlyBreakdown = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date();
    d.setMonth(d.getMonth() - i);
    const m = d.toISOString().slice(0, 7);
    monthlyBreakdown.push({
      month: m,
      total: monthMap[m]?.total || 0,
      fixed: monthMap[m]?.fixed || 0,
      variable: monthMap[m]?.variable || 0,
    });
  }

  res.json({ totalIncome, fixedIncome, variableIncome, monthlyBreakdown, growthPercent });
});

router.post("/income", requireAuth, async (req: any, res) => {
  const parseResult = CreateIncomeBody.safeParse(req.body);
  if (!parseResult.success) {
    res.status(400).json({ error: "Invalid body", issues: parseResult.error.issues });
    return;
  }
  const data = parseResult.data;
  const userId = req.userId;
  const [income] = await db.insert(incomeTable).values({
    userId,
    amount: String(data.amount),
    source: data.source,
    note: data.note,
    date: data.date,
    isFixed: data.isFixed,
  }).returning();

  res.status(201).json({
    ...income,
    amount: parseFloat(income.amount),
    createdAt: income.createdAt.toISOString(),
  });
});

router.delete("/income/:id", requireAuth, async (req: any, res) => {
  const parseResult = DeleteIncomeParams.safeParse(req.params);
  if (!parseResult.success) {
    res.status(400).json({ error: "Invalid id" });
    return;
  }
  const { id } = parseResult.data;
  const userId = req.userId;
  await db.delete(incomeTable).where(and(eq(incomeTable.id, id), eq(incomeTable.userId, userId)));
  res.json({ success: true });
});

export default router;
