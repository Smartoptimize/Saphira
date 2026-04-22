import { sql } from "drizzle-orm";
import { pgTable, text, varchar, timestamp, boolean, integer, index } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const usersTable = pgTable("users", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  email: varchar("email").unique(),
  firstName: varchar("first_name"),
  lastName: varchar("last_name"),
  profileImageUrl: varchar("profile_image_url"),
  name: text("name"),
  city: text("city"),
  ageVerified: boolean("age_verified").notNull().default(false),
  preferredVoice: text("preferred_voice"),
  goal: text("goal"),
  confidenceLevel: integer("confidence_level"),
  primaryStruggle: text("primary_struggle"),
  archetypeId: integer("archetype_id"),
  onboardingComplete: boolean("onboarding_complete").notNull().default(false),
  isAdmin: boolean("is_admin").notNull().default(false),
  leaderboardOptOut: boolean("leaderboard_opt_out").notNull().default(false),
  bannedAt: timestamp("banned_at", { withTimezone: true }),
  warning: text("warning"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
}, (table) => [
  index("users_city_idx").on(table.city),
  index("users_archetype_idx").on(table.archetypeId),
]);

export const insertUserSchema = createInsertSchema(usersTable).omit({ createdAt: true, updatedAt: true });
export type InsertUser = z.infer<typeof insertUserSchema>;
export type User = typeof usersTable.$inferSelect;
