import { Router } from "express";
import { db, expensesTable, incomeTable, budgetsTable, goalsTable } from "@workspace/db";
import { eq, and, desc, sql as drizzleSql } from "drizzle-orm";
import { requireAuth } from "../middlewares/requireAuth";

const router = Router();

const AI_NUDGES = [
  "Start an emergency fund — aim for 3 months of expenses saved.",
  "The 50/30/20 rule: 50% needs, 30% wants, 20% savings. How do you compare?",
  "SIP of ₹500/month in index fund for 10 years = ₹1.2 lakh at 12% returns.",
  "Under 80C? Invest in ELSS to save up to ₹46,800 in tax.",
  "Your UPI transactions are trackable. Use them to spot patterns.",
  "Credit score below 700? Pay bills on time for 6 months to see improvement.",
  "Index funds beat most fund managers over 10+ years. Start early.",
];

router.get("/dashboard/summary", requireAuth, async (req: any, res) => {
  const userId: string = req.userId;
  const currentMonth = new Date().toISOString().slice(0, 7);

  // Build last-6-months labels
  const last6Months: string[] = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date();
    d.setDate(1);
    d.setMonth(d.getMonth() - i);
    last6Months.push(d.toISOString().slice(0, 7));
  }

  const [expenses, incomeRows, budgets, goals, allExpenses6m, allIncome6m, anyExpense, anyIncome] = await Promise.all([
    db.select().from(expensesTable).where(
      and(
        eq(expensesTable.userId, userId),
        drizzleSql`to_char(${expensesTable.date}, 'YYYY-MM') = ${currentMonth}`
      )
    ),
    db.select().from(incomeTable).where(
      and(
        eq(incomeTable.userId, userId),
        drizzleSql`to_char(${incomeTable.date}, 'YYYY-MM') = ${currentMonth}`
      )
    ),
    db.select().from(budgetsTable).where(eq(budgetsTable.userId, userId)),
    db.select().from(goalsTable).where(eq(goalsTable.userId, userId)),
    db.select().from(expensesTable).where(
      and(
        eq(expensesTable.userId, userId),
        drizzleSql`to_char(${expensesTable.date}, 'YYYY-MM') >= ${last6Months[0]}`
      )
    ),
    db.select().from(incomeTable).where(
      and(
        eq(incomeTable.userId, userId),
        drizzleSql`to_char(${incomeTable.date}, 'YYYY-MM') >= ${last6Months[0]}`
      )
    ),
    // Check if user has ANY expense ever (for empty-state gating)
    db.select({ id: expensesTable.id }).from(expensesTable).where(eq(expensesTable.userId, userId)).limit(1),
    // Check if user has ANY income ever (for empty-state gating)
    db.select({ id: incomeTable.id }).from(incomeTable).where(eq(incomeTable.userId, userId)).limit(1),
  ]);

  const totalExpenses = expenses.reduce((sum, e) => sum + parseFloat(e.amount), 0);
  const totalIncome = incomeRows.reduce((sum, r) => sum + parseFloat(r.amount), 0);
  const savings = totalIncome - totalExpenses;
  const savingsRate = totalIncome > 0 ? (savings / totalIncome) * 100 : 0;
  // hasData: true if user has entered ANY expense or income ever (not just this month)
  const hasData = anyExpense.length > 0 || anyIncome.length > 0;

  // Budget adherence: % of budgets not overspent
  const spentByCategory: Record<string, number> = {};
  for (const e of expenses) {
    spentByCategory[e.category] = (spentByCategory[e.category] || 0) + parseFloat(e.amount);
  }
  const currentBudgets = budgets.filter((b) => b.month === currentMonth);
  let adherentBudgets = 0;
  for (const b of currentBudgets) {
    const spent = spentByCategory[b.category] || 0;
    if (spent <= parseFloat(b.limit)) adherentBudgets++;
  }
  const budgetAdherence = currentBudgets.length > 0
    ? (adherentBudgets / currentBudgets.length) * 100
    : 100;

  const activeGoals = goals.filter((g) => !g.isCompleted).length;

  // Health score: 0 if no data, else computed score
  let healthScore = 0;
  let healthGrade = "—";
  if (hasData) {
    healthScore = 50;
    if (savingsRate >= 20) healthScore += 20;
    else if (savingsRate >= 10) healthScore += 10;
    if (currentBudgets.length > 0) {
      if (budgetAdherence >= 80) healthScore += 15;
      else if (budgetAdherence >= 50) healthScore += 7;
    }
    if (activeGoals >= 1) healthScore += 10;
    if (totalIncome > 0) healthScore += 5;
    healthScore = Math.min(100, Math.max(0, healthScore));

    if (healthScore >= 90) healthGrade = "A+";
    else if (healthScore >= 80) healthGrade = "A";
    else if (healthScore >= 70) healthGrade = "B";
    else if (healthScore >= 60) healthGrade = "C";
    else if (healthScore >= 50) healthGrade = "D";
    else healthGrade = "F";
  }

  // Expenses by category for donut chart
  const categoryMap: Record<string, number> = {};
  for (const e of expenses) {
    categoryMap[e.category] = (categoryMap[e.category] || 0) + parseFloat(e.amount);
  }
  const expensesByCategory = totalExpenses > 0
    ? Object.entries(categoryMap)
        .map(([category, total]) => ({
          category,
          total,
          percentage: Math.round((total / totalExpenses) * 100),
        }))
        .sort((a, b) => b.total - a.total)
    : [];

  // Monthly flow (last 6 months)
  const expenseByMonth: Record<string, number> = {};
  const incomeByMonth: Record<string, number> = {};
  for (const e of allExpenses6m) {
    const m = String(e.date).slice(0, 7);
    expenseByMonth[m] = (expenseByMonth[m] || 0) + parseFloat(e.amount);
  }
  for (const r of allIncome6m) {
    const m = String(r.date).slice(0, 7);
    incomeByMonth[m] = (incomeByMonth[m] || 0) + parseFloat(r.amount);
  }
  const monthlyFlow = last6Months.map((m) => {
    const inc = incomeByMonth[m] || 0;
    const exp = expenseByMonth[m] || 0;
    const label = new Date(m + "-01").toLocaleString("en-IN", { month: "short" });
    return { month: label, income: inc, expenses: exp, savings: inc - exp };
  });

  // Top 3 active goals — sorted by highest progress percentage first
  const topGoals = goals
    .filter((g) => !g.isCompleted)
    .map((g) => ({
      id: g.id,
      name: g.name,
      targetAmount: parseFloat(g.targetAmount),
      savedAmount: parseFloat(g.savedAmount),
      pct: parseFloat(g.targetAmount) > 0
        ? Math.min(100, Math.round((parseFloat(g.savedAmount) / parseFloat(g.targetAmount)) * 100))
        : 0,
      icon: g.icon ?? null,
    }))
    .sort((a, b) => b.pct - a.pct)
    .slice(0, 3);

  const aiNudge = AI_NUDGES[Math.floor(Date.now() / (1000 * 60 * 60 * 6)) % AI_NUDGES.length];

  res.json({
    healthScore,
    healthGrade,
    hasData,
    currentMonth: {
      income: totalIncome,
      expenses: totalExpenses,
      savings,
      savingsRate,
    },
    goalsCount: goals.length,
    activeGoals,
    budgetAdherence,
    aiNudge,
    upcomingBills: [],
    expensesByCategory,
    monthlyFlow,
    topGoals,
  });
});

router.get("/dashboard/spending-trend", requireAuth, async (req: any, res) => {
  const userId: string = req.userId;
  const trend: { date: string; amount: number }[] = [];
  const today = new Date();

  for (let i = 29; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(d.getDate() - i);
    const dateStr = d.toISOString().slice(0, 10);
    trend.push({ date: dateStr, amount: 0 });
  }

  const expenses = await db
    .select()
    .from(expensesTable)
    .where(eq(expensesTable.userId, userId))
    .orderBy(desc(expensesTable.date));

  for (const e of expenses) {
    const dateStr = String(e.date).slice(0, 10);
    const point = trend.find((t) => t.date === dateStr);
    if (point) {
      point.amount += parseFloat(e.amount);
    }
  }

  res.json(trend);
});

export default router;
