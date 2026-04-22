import { pgTable, serial, text, varchar, integer, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const coachReportsTable = pgTable("coach_reports", {
  id: serial("id").primaryKey(),
  userId: varchar("user_id").notNull(),
  conversationId: integer("conversation_id"),
  reason: text("reason").notNull(),
  details: text("details"),
  status: varchar("status", { length: 20 }).notNull().default("open"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertCoachReportSchema = createInsertSchema(coachReportsTable).omit({ id: true, createdAt: true });
export type InsertCoachReport = z.infer<typeof insertCoachReportSchema>;
export type CoachReport = typeof coachReportsTable.$inferSelect;
