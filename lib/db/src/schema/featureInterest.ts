import { pgTable, serial, varchar, text, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const featureInterestTable = pgTable("feature_interest", {
  id: serial("id").primaryKey(),
  userId: varchar("user_id").notNull(),
  featureName: text("feature_name").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertFeatureInterestSchema = createInsertSchema(featureInterestTable).omit({ id: true, createdAt: true });
export type InsertFeatureInterest = z.infer<typeof insertFeatureInterestSchema>;
export type FeatureInterest = typeof featureInterestTable.$inferSelect;
