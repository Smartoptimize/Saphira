import { pgTable, serial, text, varchar, integer, timestamp, boolean, uniqueIndex, index } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const postsTable = pgTable("posts", {
  id: serial("id").primaryKey(),
  userId: varchar("user_id").notNull(),
  category: varchar("category", { length: 32 }).notNull(),
  visibility: varchar("visibility", { length: 16 }).notNull().default("inner_circle"),
  content: text("content").notNull(),
  imageUrl: text("image_url"),
  hidden: boolean("hidden").notNull().default(false),
  hiddenReason: text("hidden_reason"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => ({
  userIdx: index("posts_user_idx").on(t.userId),
  createdIdx: index("posts_created_idx").on(t.createdAt),
}));

export const postCommentsTable = pgTable("post_comments", {
  id: serial("id").primaryKey(),
  postId: integer("post_id").notNull(),
  userId: varchar("user_id").notNull(),
  content: text("content").notNull(),
  hidden: boolean("hidden").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => ({
  postIdx: index("comments_post_idx").on(t.postId),
}));

export const postReactionsTable = pgTable("post_reactions", {
  id: serial("id").primaryKey(),
  postId: integer("post_id").notNull(),
  userId: varchar("user_id").notNull(),
  type: varchar("type", { length: 16 }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => ({
  unq: uniqueIndex("reactions_unique").on(t.postId, t.userId, t.type),
  postIdx: index("reactions_post_idx").on(t.postId),
}));

export const userBlocksTable = pgTable("user_blocks", {
  id: serial("id").primaryKey(),
  blockerId: varchar("blocker_id").notNull(),
  blockedId: varchar("blocked_id").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => ({
  unq: uniqueIndex("user_blocks_unique").on(t.blockerId, t.blockedId),
}));

export const moderationReportsTable = pgTable("moderation_reports", {
  id: serial("id").primaryKey(),
  reporterId: varchar("reporter_id").notNull(),
  targetType: varchar("target_type", { length: 16 }).notNull(),
  targetId: integer("target_id").notNull(),
  reason: text("reason").notNull(),
  status: varchar("status", { length: 16 }).notNull().default("open"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const notificationsTable = pgTable("notifications", {
  id: serial("id").primaryKey(),
  userId: varchar("user_id").notNull(),
  type: varchar("type", { length: 32 }).notNull(),
  postId: integer("post_id"),
  commentId: integer("comment_id"),
  actorId: varchar("actor_id"),
  read: boolean("read").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => ({
  userIdx: index("notifications_user_idx").on(t.userId, t.read),
}));

export const insertPostSchema = createInsertSchema(postsTable).omit({ id: true, createdAt: true, hidden: true, hiddenReason: true });
export type InsertPost = z.infer<typeof insertPostSchema>;
export type Post = typeof postsTable.$inferSelect;

export type PostComment = typeof postCommentsTable.$inferSelect;
export type PostReaction = typeof postReactionsTable.$inferSelect;
export type UserBlock = typeof userBlocksTable.$inferSelect;
export type ModerationReport = typeof moderationReportsTable.$inferSelect;
export type Notification = typeof notificationsTable.$inferSelect;
