import { pgTable, text, serial, integer, boolean, timestamp, varchar } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const eventsTable = pgTable("events", {
  id: serial("id").primaryKey(),
  sourceKey: text("source_key").unique(),
  title: text("title").notNull(),
  description: text("description").notNull(),
  city: text("city").notNull(),
  venue: text("venue"),
  date: timestamp("date", { withTimezone: true }).notNull(),
  category: text("category").notNull(),
  difficulty: text("difficulty").notNull().default("Easy"),
  imageUrl: text("image_url"),
  points: integer("points").notNull().default(0),
  active: boolean("active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertEventSchema = createInsertSchema(eventsTable).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertEvent = z.infer<typeof insertEventSchema>;
export type Event = typeof eventsTable.$inferSelect;

export const eventSuggestionsTable = pgTable("event_suggestions", {
  id: serial("id").primaryKey(),
  userId: varchar("user_id").notNull(),
  title: text("title").notNull(),
  description: text("description").notNull(),
  city: text("city").notNull(),
  venue: text("venue"),
  date: timestamp("date", { withTimezone: true }),
  category: text("category"),
  status: text("status").notNull().default("pending"),
  reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertEventSuggestionSchema = createInsertSchema(eventSuggestionsTable).omit({
  id: true,
  status: true,
  reviewedAt: true,
  createdAt: true,
});
export type InsertEventSuggestion = z.infer<typeof insertEventSuggestionSchema>;
export type EventSuggestion = typeof eventSuggestionsTable.$inferSelect;
