import { Router } from "express";
import { db, goalsTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";
import { requireAuth } from "../middlewares/requireAuth";
import {
  CreateGoalBody,
  UpdateGoalBody,
  UpdateGoalParams,
  DeleteGoalParams,
} from "@workspace/api-zod";

const router = Router();

router.get("/goals", requireAuth, async (req: any, res) => {
  const userId = req.userId;
  const goals = await db.select().from(goalsTable).where(eq(goalsTable.userId, userId)).orderBy(goalsTable.createdAt);
  res.json(goals.map((g) => ({
    ...g,
    targetAmount: parseFloat(g.targetAmount),
    savedAmount: parseFloat(g.savedAmount),
    createdAt: g.createdAt.toISOString(),
  })));
});

router.post("/goals", requireAuth, async (req: any, res) => {
  const parseResult = CreateGoalBody.safeParse(req.body);
  if (!parseResult.success) {
    res.status(400).json({ error: "Invalid body", issues: parseResult.error.issues });
    return;
  }
  const data = parseResult.data;
  const userId = req.userId;
  const [goal] = await db.insert(goalsTable).values({
    userId,
    name: data.name,
    targetAmount: String(data.targetAmount),
    savedAmount: String(data.savedAmount || 0),
    deadline: data.deadline,
    category: data.category,
    icon: data.icon,
    isCompleted: false,
  }).returning();

  res.status(201).json({
    ...goal,
    targetAmount: parseFloat(goal.targetAmount),
    savedAmount: parseFloat(goal.savedAmount),
    createdAt: goal.createdAt.toISOString(),
  });
});

router.put("/goals/:id", requireAuth, async (req: any, res) => {
  const paramResult = UpdateGoalParams.safeParse(req.params);
  if (!paramResult.success) {
    res.status(400).json({ error: "Invalid id" });
    return;
  }
  const bodyResult = UpdateGoalBody.safeParse(req.body);
  if (!bodyResult.success) {
    res.status(400).json({ error: "Invalid body", issues: bodyResult.error.issues });
    return;
  }

  const { id } = paramResult.data;
  const data = bodyResult.data;

  const updateData: Record<string, unknown> = {};
  if (data.name !== undefined) updateData.name = data.name;
  if (data.targetAmount !== undefined) updateData.targetAmount = String(data.targetAmount);
  if (data.savedAmount !== undefined) updateData.savedAmount = String(data.savedAmount);
  if (data.deadline !== undefined) updateData.deadline = data.deadline;
  if (data.isCompleted !== undefined) updateData.isCompleted = data.isCompleted;

  const [goal] = await db
    .update(goalsTable)
    .set(updateData)
    .where(eq(goalsTable.id, id))
    .returning();

  if (!goal) {
    res.status(404).json({ error: "Goal not found" });
    return;
  }

  res.json({
    ...goal,
    targetAmount: parseFloat(goal.targetAmount),
    savedAmount: parseFloat(goal.savedAmount),
    createdAt: goal.createdAt.toISOString(),
  });
});

router.delete("/goals/:id", requireAuth, async (req: any, res) => {
  const parseResult = DeleteGoalParams.safeParse(req.params);
  if (!parseResult.success) {
    res.status(400).json({ error: "Invalid id" });
    return;
  }
  const { id } = parseResult.data;
  const userId = req.userId;
  await db.delete(goalsTable).where(and(eq(goalsTable.id, id), eq(goalsTable.userId, userId)));
  res.json({ success: true });
});

export default router;
