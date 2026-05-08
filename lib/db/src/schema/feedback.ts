import { pgTable, serial, text, varchar, integer, boolean, timestamp, index } from "drizzle-orm/pg-core";

export const feedbackTable = pgTable("feedback", {
  id: serial("id").primaryKey(),
  userId: varchar("user_id"),
  rating: integer("rating"),
  message: text("message").notNull(),
  wouldPay: boolean("would_pay"),
  page: text("page"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => ({
  createdIdx: index("feedback_created_idx").on(t.createdAt),
}));

export type Feedback = typeof feedbackTable.$inferSelect;
