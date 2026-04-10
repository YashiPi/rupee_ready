import { Router } from "express";
import { db, subscriptionsTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";
import { requireAuth } from "../middlewares/requireAuth";
import { z } from "zod";

const router = Router();

const SAMPLE_DATA_DAYS_FROM_NOW = (n: number) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return d.toISOString().split("T")[0];
};

const subscriptionBodySchema = z.object({
  name: z.string().min(1),
  amountInr: z.number().positive(),
  billingCycle: z.enum(["monthly", "quarterly", "annually"]),
  nextBillingDate: z.string().min(1),
  category: z.string().min(1),
  isTrial: z.boolean().default(false),
  trialEndDate: z.string().nullable().optional(),
  usageFrequency: z.enum(["daily", "weekly", "rarely", "never"]),
  isShared: z.boolean().default(false),
  sharedWith: z.string().nullable().optional(),
  myShare: z.number().nullable().optional(),
  notes: z.string().nullable().optional(),
});

const patchBodySchema = subscriptionBodySchema.partial();

function serializeSub(s: any) {
  return {
    ...s,
    amountInr: parseFloat(s.amountInr),
    myShare: s.myShare != null ? parseFloat(s.myShare) : null,
    createdAt: s.createdAt instanceof Date ? s.createdAt.toISOString() : s.createdAt,
    lastMarkedActive:
      s.lastMarkedActive instanceof Date ? s.lastMarkedActive.toISOString() : s.lastMarkedActive,
  };
}

async function seedSampleData(userId: string) {
  const today = SAMPLE_DATA_DAYS_FROM_NOW;
  const samples = [
    {
      userId,
      name: "Netflix",
      amountInr: "649",
      billingCycle: "monthly",
      nextBillingDate: today(5),
      category: "Entertainment",
      isTrial: false,
      trialEndDate: null,
      usageFrequency: "weekly",
      isShared: false,
      sharedWith: null,
      myShare: null,
      notes: null,
    },
    {
      userId,
      name: "Spotify",
      amountInr: "119",
      billingCycle: "monthly",
      nextBillingDate: today(12),
      category: "Entertainment",
      isTrial: false,
      trialEndDate: null,
      usageFrequency: "daily",
      isShared: false,
      sharedWith: null,
      myShare: null,
      notes: null,
    },
    {
      userId,
      name: "Adobe Creative Cloud",
      amountInr: "1675",
      billingCycle: "monthly",
      nextBillingDate: today(20),
      category: "Productivity",
      isTrial: false,
      trialEndDate: null,
      usageFrequency: "never",
      isShared: false,
      sharedWith: null,
      myShare: null,
      notes: null,
    },
    {
      userId,
      name: "Cult.fit",
      amountInr: "899",
      billingCycle: "monthly",
      nextBillingDate: today(28),
      category: "Health & Fitness",
      isTrial: false,
      trialEndDate: null,
      usageFrequency: "rarely",
      isShared: false,
      sharedWith: null,
      myShare: null,
      notes: null,
    },
    {
      userId,
      name: "Amazon Prime",
      amountInr: "299",
      billingCycle: "annually",
      nextBillingDate: today(45),
      category: "Entertainment",
      isTrial: false,
      trialEndDate: null,
      usageFrequency: "weekly",
      isShared: false,
      sharedWith: null,
      myShare: null,
      notes: null,
    },
    {
      userId,
      name: "Notion Pro",
      amountInr: "240",
      billingCycle: "monthly",
      nextBillingDate: today(8),
      category: "Productivity",
      isTrial: true,
      trialEndDate: today(4),
      usageFrequency: "daily",
      isShared: false,
      sharedWith: null,
      myShare: null,
      notes: "Free trial, converts in 4 days",
    },
  ];

  await db.insert(subscriptionsTable).values(samples);
}

router.get("/subscriptions", requireAuth, async (req: any, res) => {
  const userId = req.userId;
  let subs = await db
    .select()
    .from(subscriptionsTable)
    .where(eq(subscriptionsTable.userId, userId))
    .orderBy(subscriptionsTable.createdAt);

  if (subs.length === 0) {
    await seedSampleData(userId);
    subs = await db
      .select()
      .from(subscriptionsTable)
      .where(eq(subscriptionsTable.userId, userId))
      .orderBy(subscriptionsTable.createdAt);
  }

  res.json(subs.map(serializeSub));
});

router.post("/subscriptions", requireAuth, async (req: any, res) => {
  const parse = subscriptionBodySchema.safeParse(req.body);
  if (!parse.success) {
    res.status(400).json({ error: "Invalid body", issues: parse.error.issues });
    return;
  }
  const d = parse.data;
  const userId = req.userId;

  const [sub] = await db
    .insert(subscriptionsTable)
    .values({
      userId,
      name: d.name,
      amountInr: String(d.amountInr),
      billingCycle: d.billingCycle,
      nextBillingDate: d.nextBillingDate,
      category: d.category,
      isTrial: d.isTrial,
      trialEndDate: d.trialEndDate ?? null,
      usageFrequency: d.usageFrequency,
      isShared: d.isShared,
      sharedWith: d.sharedWith ?? null,
      myShare: d.myShare != null ? String(d.myShare) : null,
      notes: d.notes ?? null,
    })
    .returning();

  res.status(201).json(serializeSub(sub));
});

router.patch("/subscriptions/:id", requireAuth, async (req: any, res) => {
  const id = parseInt(req.params.id, 10);
  if (isNaN(id)) {
    res.status(400).json({ error: "Invalid id" });
    return;
  }
  const parse = patchBodySchema.safeParse(req.body);
  if (!parse.success) {
    res.status(400).json({ error: "Invalid body", issues: parse.error.issues });
    return;
  }
  const d = parse.data;
  const userId = req.userId;

  const updateData: Record<string, unknown> = {};
  if (d.name !== undefined) updateData.name = d.name;
  if (d.amountInr !== undefined) updateData.amountInr = String(d.amountInr);
  if (d.billingCycle !== undefined) updateData.billingCycle = d.billingCycle;
  if (d.nextBillingDate !== undefined) updateData.nextBillingDate = d.nextBillingDate;
  if (d.category !== undefined) updateData.category = d.category;
  if (d.isTrial !== undefined) updateData.isTrial = d.isTrial;
  if (d.trialEndDate !== undefined) updateData.trialEndDate = d.trialEndDate;
  if (d.usageFrequency !== undefined) updateData.usageFrequency = d.usageFrequency;
  if (d.isShared !== undefined) updateData.isShared = d.isShared;
  if (d.sharedWith !== undefined) updateData.sharedWith = d.sharedWith;
  if (d.myShare !== undefined) updateData.myShare = d.myShare != null ? String(d.myShare) : null;
  if (d.notes !== undefined) updateData.notes = d.notes;

  const [sub] = await db
    .update(subscriptionsTable)
    .set(updateData)
    .where(and(eq(subscriptionsTable.id, id), eq(subscriptionsTable.userId, userId)))
    .returning();

  if (!sub) {
    res.status(404).json({ error: "Subscription not found" });
    return;
  }

  res.json(serializeSub(sub));
});

router.delete("/subscriptions/:id", requireAuth, async (req: any, res) => {
  const id = parseInt(req.params.id, 10);
  if (isNaN(id)) {
    res.status(400).json({ error: "Invalid id" });
    return;
  }
  const userId = req.userId;
  await db
    .delete(subscriptionsTable)
    .where(and(eq(subscriptionsTable.id, id), eq(subscriptionsTable.userId, userId)));
  res.json({ success: true });
});

export default router;
