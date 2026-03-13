import { pgTable, text, serial } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const archetypesTable = pgTable("archetypes", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  description: text("description").notNull(),
  strengths: text("strengths").notNull(),
  growthEdges: text("growth_edges").notNull(),
  flirtingStyle: text("flirting_style").notNull(),
});

export const insertArchetypeSchema = createInsertSchema(archetypesTable).omit({ id: true });
export type InsertArchetype = z.infer<typeof insertArchetypeSchema>;
export type Archetype = typeof archetypesTable.$inferSelect;
