import { pgTable, text, serial, varchar, integer, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const userChallengesTable = pgTable("user_challenges", {
  id: serial("id").primaryKey(),
  userId: varchar("user_id").notNull(),
  challengeId: integer("challenge_id").notNull(),
  status: text("status").notNull().default("completed"),
  notes: text("notes"),
  completedAt: timestamp("completed_at", { withTimezone: true }).defaultNow(),
});

export const insertUserChallengeSchema = createInsertSchema(userChallengesTable).omit({ id: true, completedAt: true });
export type InsertUserChallenge = z.infer<typeof insertUserChallengeSchema>;
export type UserChallenge = typeof userChallengesTable.$inferSelect;
