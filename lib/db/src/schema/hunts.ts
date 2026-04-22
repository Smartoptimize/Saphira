import { pgTable, text, serial, integer, boolean, timestamp, varchar, unique } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const badgesTable = pgTable("badges", {
  id: serial("id").primaryKey(),
  key: text("key").notNull().unique(),
  name: text("name").notNull(),
  description: text("description").notNull(),
  imageUrl: text("image_url"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertBadgeSchema = createInsertSchema(badgesTable).omit({ id: true, createdAt: true });
export type InsertBadge = z.infer<typeof insertBadgeSchema>;
export type Badge = typeof badgesTable.$inferSelect;

export const huntsTable = pgTable("hunts", {
  id: serial("id").primaryKey(),
  sourceKey: text("source_key").unique(),
  title: text("title").notNull(),
  description: text("description").notNull(),
  city: text("city").notNull(),
  theme: text("theme").notNull(),
  difficulty: text("difficulty").notNull().default("Easy"),
  estimatedMinutes: integer("estimated_minutes").notNull().default(45),
  points: integer("points").notNull().default(50),
  badgeId: integer("badge_id"),
  saphiraVoiceLine: text("saphira_voice_line").notNull(),
  active: boolean("active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertHuntSchema = createInsertSchema(huntsTable).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertHunt = z.infer<typeof insertHuntSchema>;
export type Hunt = typeof huntsTable.$inferSelect;

export const huntStepsTable = pgTable("hunt_steps", {
  id: serial("id").primaryKey(),
  huntId: integer("hunt_id").notNull(),
  orderIndex: integer("order_index").notNull(),
  title: text("title").notNull(),
  description: text("description").notNull(),
  hint: text("hint"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertHuntStepSchema = createInsertSchema(huntStepsTable).omit({ id: true, createdAt: true });
export type InsertHuntStep = z.infer<typeof insertHuntStepSchema>;
export type HuntStep = typeof huntStepsTable.$inferSelect;

export const userHuntProgressTable = pgTable("user_hunt_progress", {
  id: serial("id").primaryKey(),
  userId: varchar("user_id").notNull(),
  huntId: integer("hunt_id").notNull(),
  status: text("status").notNull().default("in_progress"),
  startedAt: timestamp("started_at", { withTimezone: true }).notNull().defaultNow(),
  completedAt: timestamp("completed_at", { withTimezone: true }),
}, (t) => [unique("user_hunt_progress_user_hunt_unique").on(t.userId, t.huntId)]);

export type UserHuntProgress = typeof userHuntProgressTable.$inferSelect;

export const userHuntStepCompletionsTable = pgTable("user_hunt_step_completions", {
  id: serial("id").primaryKey(),
  userId: varchar("user_id").notNull(),
  huntId: integer("hunt_id").notNull(),
  huntStepId: integer("hunt_step_id").notNull(),
  notes: text("notes"),
  photoUrl: text("photo_url"),
  completedAt: timestamp("completed_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [unique("user_hunt_step_completion_user_step_unique").on(t.userId, t.huntStepId)]);

export type UserHuntStepCompletion = typeof userHuntStepCompletionsTable.$inferSelect;

export const userBadgesTable = pgTable("user_badges", {
  id: serial("id").primaryKey(),
  userId: varchar("user_id").notNull(),
  badgeId: integer("badge_id").notNull(),
  awardedAt: timestamp("awarded_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [unique("user_badges_user_badge_unique").on(t.userId, t.badgeId)]);

export type UserBadge = typeof userBadgesTable.$inferSelect;
