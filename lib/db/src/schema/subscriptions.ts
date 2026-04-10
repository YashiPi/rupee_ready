import { pgTable, text, serial, numeric, timestamp, date, boolean } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const subscriptionsTable = pgTable("subscriptions", {
  id: serial("id").primaryKey(),
  userId: text("user_id").notNull(),
  name: text("name").notNull(),
  amountInr: numeric("amount_inr", { precision: 10, scale: 2 }).notNull(),
  billingCycle: text("billing_cycle").notNull().default("monthly"),
  nextBillingDate: date("next_billing_date").notNull(),
  category: text("category").notNull().default("Other"),
  isTrial: boolean("is_trial").notNull().default(false),
  trialEndDate: date("trial_end_date"),
  usageFrequency: text("usage_frequency").notNull().default("weekly"),
  isShared: boolean("is_shared").notNull().default(false),
  sharedWith: text("shared_with"),
  myShare: numeric("my_share", { precision: 10, scale: 2 }),
  notes: text("notes"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  lastMarkedActive: timestamp("last_marked_active"),
});

export const insertSubscriptionSchema = createInsertSchema(subscriptionsTable).omit({
  id: true,
  userId: true,
  createdAt: true,
});

export type InsertSubscription = z.infer<typeof insertSubscriptionSchema>;
export type Subscription = typeof subscriptionsTable.$inferSelect;
