import { Router } from "express";
import { db, budgetsTable, expensesTable } from "@workspace/db";
import { eq, and, like, sql } from "drizzle-orm";
import {
  CreateOrUpdateBudgetBody,
  DeleteBudgetParams,
  ListBudgetsQueryParams,
} from "@workspace/api-zod";
import { requireAuth } from "../middlewares/requireAuth";

const router = Router();

router.get("/budgets", requireAuth, async (req: any, res) => {
  const parseResult = ListBudgetsQueryParams.safeParse(req.query);
  if (!parseResult.success) {
    res.status(400).json({ error: "Invalid query params" });
    return;
  }
  const month = parseResult.data.month || new Date().toISOString().slice(0, 7);
  const userId = req.userId;

  const budgets = await db
    .select()
    .from(budgetsTable)
    .where(and(eq(budgetsTable.userId, userId), eq(budgetsTable.month, month)));

  const expenses = await db
    .select()
    .from(expensesTable)
    .where(and(eq(expensesTable.userId, userId), sql`to_char(${expensesTable.date}, 'YYYY-MM') = ${month}`));

  const spentByCategory: Record<string, number> = {};
  for (const e of expenses) {
    spentByCategory[e.category] = (spentByCategory[e.category] || 0) + parseFloat(e.amount);
  }

  res.json(budgets.map((b) => ({
    ...b,
    limit: parseFloat(b.limit),
    spent: spentByCategory[b.category] || 0,
    createdAt: b.createdAt.toISOString(),
  })));
});

router.post("/budgets", requireAuth, async (req: any, res) => {
  const parseResult = CreateOrUpdateBudgetBody.safeParse(req.body);
  if (!parseResult.success) {
    res.status(400).json({ error: "Invalid body", issues: parseResult.error.issues });
    return;
  }
  const data = parseResult.data;
  const userId = req.userId;

  const existing = await db
    .select()
    .from(budgetsTable)
    .where(and(eq(budgetsTable.userId, userId), eq(budgetsTable.category, data.category), eq(budgetsTable.month, data.month)));

  let budget;
  if (existing.length > 0) {
    const [updated] = await db
      .update(budgetsTable)
      .set({ limit: String(data.limit) })
      .where(eq(budgetsTable.id, existing[0].id))
      .returning();
    budget = updated;
  } else {
    const [created] = await db.insert(budgetsTable).values({
      userId,
      category: data.category,
      limit: String(data.limit),
      month: data.month,
    }).returning();
    budget = created;
  }

  // Calculate spent
  const expenses = await db
    .select()
    .from(expensesTable)
    .where(and(eq(expensesTable.userId, userId), sql`to_char(${expensesTable.date}, 'YYYY-MM') = ${data.month}`, eq(expensesTable.category, data.category)));

  const spent = expenses.reduce((sum, e) => sum + parseFloat(e.amount), 0);

  res.json({
    ...budget,
    limit: parseFloat(budget.limit),
    spent,
    createdAt: budget.createdAt.toISOString(),
  });
});

router.delete("/budgets/:id", requireAuth, async (req: any, res) => {
  const parseResult = DeleteBudgetParams.safeParse(req.params);
  if (!parseResult.success) {
    res.status(400).json({ error: "Invalid id" });
    return;
  }
  const { id } = parseResult.data;
  const userId = req.userId;
  await db.delete(budgetsTable).where(and(eq(budgetsTable.id, id), eq(budgetsTable.userId, userId)));
  res.json({ success: true });
});

export default router;
