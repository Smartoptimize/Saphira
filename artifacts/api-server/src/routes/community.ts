import { Router, type IRouter } from "express";
import { and, desc, eq, inArray, ne, or, sql } from "drizzle-orm";
import {
  db,
  postsTable,
  postCommentsTable,
  postReactionsTable,
  userBlocksTable,
  moderationReportsTable,
  notificationsTable,
  usersTable,
  archetypesTable,
  userProgressTable,
} from "@workspace/db";
import { moderateText } from "../lib/moderation";
import { reportLimiter } from "../middlewares/rateLimits";
import {
  ListCommunityPostsQueryParams,
  CreateCommunityPostBody,
  CreateCommunityCommentBody,
  ToggleCommunityReactionBody,
  CreateCommunityReportBody,
  CreateUserBlockBody,
  MarkNotificationsReadBody,
} from "@workspace/api-zod";

const router: IRouter = Router();

const REACTION_TYPES = ["cheers", "feel_that", "go_on"] as const;
type ReactionType = typeof REACTION_TYPES[number];

function requireAuth(req: any, res: any): boolean {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return false;
  }
  return true;
}

async function isBanned(userId: string): Promise<boolean> {
  const [u] = await db.select({ bannedAt: usersTable.bannedAt }).from(usersTable).where(eq(usersTable.id, userId));
  return !!u?.bannedAt;
}

async function getBlockedSets(userId: string): Promise<{ blockedByMe: Set<string>; blockingMe: Set<string> }> {
  const blocks = await db.select().from(userBlocksTable).where(
    or(eq(userBlocksTable.blockerId, userId), eq(userBlocksTable.blockedId, userId))!
  );
  const blockedByMe = new Set<string>();
  const blockingMe = new Set<string>();
  for (const b of blocks) {
    if (b.blockerId === userId) blockedByMe.add(b.blockedId);
    if (b.blockedId === userId) blockingMe.add(b.blockerId);
  }
  return { blockedByMe, blockingMe };
}

async function buildAuthorMap(userIds: string[]) {
  if (userIds.length === 0) return new Map<string, any>();
  const users = await db.select({
    id: usersTable.id,
    name: usersTable.name,
    archetypeId: usersTable.archetypeId,
    city: usersTable.city,
  }).from(usersTable).where(inArray(usersTable.id, userIds));

  const archetypeIds = users.map(u => u.archetypeId).filter((v): v is number => typeof v === "number");
  const archetypes = archetypeIds.length
    ? await db.select().from(archetypesTable).where(inArray(archetypesTable.id, archetypeIds))
    : [];
  const archByIdMap = new Map(archetypes.map(a => [a.id, a.name]));

  const progress = await db.select().from(userProgressTable).where(inArray(userProgressTable.userId, userIds));
  const levelMap = new Map(progress.map(p => [p.userId, p.level]));

  const map = new Map<string, any>();
  for (const u of users) {
    map.set(u.id, {
      id: u.id,
      name: u.name,
      archetypeId: u.archetypeId ?? null,
      archetypeName: u.archetypeId ? (archByIdMap.get(u.archetypeId) ?? null) : null,
      city: u.city,
      level: levelMap.get(u.id) ?? 1,
    });
  }
  return map;
}

async function enrichPosts(rows: (typeof postsTable.$inferSelect)[], viewerId: string) {
  if (rows.length === 0) return [];
  const ids = rows.map(r => r.id);
  const userIds = Array.from(new Set(rows.map(r => r.userId)));

  const [reactionRows, commentCountRows, viewerReactionRows, authorMap] = await Promise.all([
    db.select({
      postId: postReactionsTable.postId,
      type: postReactionsTable.type,
      count: sql<number>`count(*)::int`,
    }).from(postReactionsTable).where(inArray(postReactionsTable.postId, ids)).groupBy(postReactionsTable.postId, postReactionsTable.type),
    db.select({
      postId: postCommentsTable.postId,
      count: sql<number>`count(*)::int`,
    }).from(postCommentsTable).where(and(inArray(postCommentsTable.postId, ids), eq(postCommentsTable.hidden, false))).groupBy(postCommentsTable.postId),
    db.select().from(postReactionsTable).where(and(inArray(postReactionsTable.postId, ids), eq(postReactionsTable.userId, viewerId))),
    buildAuthorMap(userIds),
  ]);

  const reactionMap = new Map<number, { cheers: number; feel_that: number; go_on: number }>();
  for (const id of ids) reactionMap.set(id, { cheers: 0, feel_that: 0, go_on: 0 });
  for (const r of reactionRows) {
    const m = reactionMap.get(r.postId)!;
    if (r.type === "cheers" || r.type === "feel_that" || r.type === "go_on") {
      m[r.type] = r.count;
    }
  }
  const commentMap = new Map(commentCountRows.map(c => [c.postId, c.count]));
  const viewerReactionMap = new Map<number, string[]>();
  for (const id of ids) viewerReactionMap.set(id, []);
  for (const r of viewerReactionRows) viewerReactionMap.get(r.postId)!.push(r.type);

  return rows.map(p => ({
    id: p.id,
    userId: p.userId,
    category: p.category,
    visibility: p.visibility,
    content: p.content,
    imageUrl: p.imageUrl,
    hidden: p.hidden,
    createdAt: p.createdAt instanceof Date ? p.createdAt.toISOString() : p.createdAt,
    author: authorMap.get(p.userId) ?? { id: p.userId, name: null, archetypeId: null, archetypeName: null, city: null, level: 1 },
    reactionCounts: reactionMap.get(p.id)!,
    userReactions: viewerReactionMap.get(p.id) ?? [],
    commentCount: commentMap.get(p.id) ?? 0,
  }));
}

router.get("/community/posts", async (req, res): Promise<void> => {
  if (!requireAuth(req, res)) return;

  const params = ListCommunityPostsQueryParams.safeParse(req.query);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const { blockedByMe, blockingMe } = await getBlockedSets(req.user!.id);
  const excludedUsers = new Set([...blockedByMe, ...blockingMe]);

  const conditions = [eq(postsTable.hidden, false)];
  if (params.data.userId) {
    // Profile view - show only posts from this user that are visible to me
    if (excludedUsers.has(params.data.userId)) {
      res.json([]);
      return;
    }
    conditions.push(eq(postsTable.userId, params.data.userId));
    // For another person's profile, only show inner_circle posts unless it's me
    if (params.data.userId !== req.user!.id) {
      conditions.push(eq(postsTable.visibility, "inner_circle"));
    }
  } else {
    // Feed: inner_circle posts OR my own private posts
    conditions.push(
      or(
        eq(postsTable.visibility, "inner_circle"),
        and(eq(postsTable.visibility, "just_saphira"), eq(postsTable.userId, req.user!.id))!,
      )!,
    );
  }
  if (params.data.category) {
    conditions.push(eq(postsTable.category, params.data.category));
  }

  let rows = await db.select().from(postsTable).where(and(...conditions)).orderBy(desc(postsTable.createdAt)).limit(100);
  if (excludedUsers.size > 0) {
    rows = rows.filter(p => !excludedUsers.has(p.userId));
  }

  const posts = await enrichPosts(rows, req.user!.id);
  res.json(posts);
});

router.post("/community/posts", async (req, res): Promise<void> => {
  if (!requireAuth(req, res)) return;
  if (await isBanned(req.user!.id)) {
    res.status(403).json({ error: "You are not allowed to post." });
    return;
  }

  const parsed = CreateCommunityPostBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const moderation = await moderateText(parsed.data.content);
  if (moderation.flagged) {
    res.status(400).json({ error: `Your post was flagged as inappropriate (${moderation.categories?.join(", ") || "policy"}).` });
    return;
  }

  const [post] = await db.insert(postsTable).values({
    userId: req.user!.id,
    category: parsed.data.category,
    visibility: parsed.data.visibility,
    content: parsed.data.content.trim(),
    imageUrl: parsed.data.imageUrl?.trim() || null,
  }).returning();

  const enriched = await enrichPosts([post], req.user!.id);
  res.status(201).json(enriched[0]);
});

router.get("/community/posts/:id", async (req, res): Promise<void> => {
  if (!requireAuth(req, res)) return;
  const id = Number(req.params.id);
  if (!Number.isFinite(id)) { res.status(400).json({ error: "Invalid id" }); return; }

  const [post] = await db.select().from(postsTable).where(eq(postsTable.id, id));
  if (!post || post.hidden) { res.status(404).json({ error: "Not found" }); return; }
  if (post.visibility === "just_saphira" && post.userId !== req.user!.id) {
    res.status(404).json({ error: "Not found" });
    return;
  }

  const { blockedByMe, blockingMe } = await getBlockedSets(req.user!.id);
  if (blockedByMe.has(post.userId) || blockingMe.has(post.userId)) {
    res.status(404).json({ error: "Not found" });
    return;
  }

  const enriched = await enrichPosts([post], req.user!.id);
  res.json(enriched[0]);
});

router.delete("/community/posts/:id", async (req, res): Promise<void> => {
  if (!requireAuth(req, res)) return;
  const id = Number(req.params.id);
  if (!Number.isFinite(id)) { res.status(400).json({ error: "Invalid id" }); return; }

  const [post] = await db.select().from(postsTable).where(eq(postsTable.id, id));
  if (!post) { res.status(404).json({ error: "Not found" }); return; }

  const [u] = await db.select({ isAdmin: usersTable.isAdmin }).from(usersTable).where(eq(usersTable.id, req.user!.id));
  if (post.userId !== req.user!.id && !u?.isAdmin) {
    res.status(403).json({ error: "Forbidden" });
    return;
  }

  await db.delete(postsTable).where(eq(postsTable.id, id));
  await db.delete(postCommentsTable).where(eq(postCommentsTable.postId, id));
  await db.delete(postReactionsTable).where(eq(postReactionsTable.postId, id));
  res.sendStatus(204);
});

router.get("/community/posts/:id/comments", async (req, res): Promise<void> => {
  if (!requireAuth(req, res)) return;
  const id = Number(req.params.id);
  if (!Number.isFinite(id)) { res.status(400).json({ error: "Invalid id" }); return; }

  const { blockedByMe, blockingMe } = await getBlockedSets(req.user!.id);
  const excluded = new Set([...blockedByMe, ...blockingMe]);

  const rows = await db.select().from(postCommentsTable).where(and(eq(postCommentsTable.postId, id), eq(postCommentsTable.hidden, false))).orderBy(postCommentsTable.createdAt);
  const filtered = rows.filter(r => !excluded.has(r.userId));
  const authors = await buildAuthorMap(Array.from(new Set(filtered.map(r => r.userId))));

  res.json(filtered.map(c => ({
    id: c.id,
    postId: c.postId,
    userId: c.userId,
    content: c.content,
    hidden: c.hidden,
    createdAt: c.createdAt instanceof Date ? c.createdAt.toISOString() : c.createdAt,
    author: authors.get(c.userId) ?? { id: c.userId, name: null, archetypeId: null, archetypeName: null, city: null, level: 1 },
  })));
});

router.post("/community/posts/:id/comments", async (req, res): Promise<void> => {
  if (!requireAuth(req, res)) return;
  if (await isBanned(req.user!.id)) {
    res.status(403).json({ error: "You are not allowed to comment." });
    return;
  }
  const id = Number(req.params.id);
  if (!Number.isFinite(id)) { res.status(400).json({ error: "Invalid id" }); return; }

  const parsed = CreateCommunityCommentBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }

  const [post] = await db.select().from(postsTable).where(eq(postsTable.id, id));
  if (!post || post.hidden) { res.status(404).json({ error: "Not found" }); return; }
  if (post.visibility === "just_saphira" && post.userId !== req.user!.id) {
    res.status(403).json({ error: "Cannot comment on a private post." });
    return;
  }

  const moderation = await moderateText(parsed.data.content);
  if (moderation.flagged) {
    res.status(400).json({ error: `Your comment was flagged as inappropriate.` });
    return;
  }

  const [comment] = await db.insert(postCommentsTable).values({
    postId: id,
    userId: req.user!.id,
    content: parsed.data.content.trim(),
  }).returning();

  if (post.userId !== req.user!.id) {
    await db.insert(notificationsTable).values({
      userId: post.userId,
      type: "comment",
      postId: post.id,
      commentId: comment.id,
      actorId: req.user!.id,
    });
  }

  const authors = await buildAuthorMap([req.user!.id]);
  res.status(201).json({
    id: comment.id,
    postId: comment.postId,
    userId: comment.userId,
    content: comment.content,
    hidden: comment.hidden,
    createdAt: comment.createdAt instanceof Date ? comment.createdAt.toISOString() : comment.createdAt,
    author: authors.get(req.user!.id),
  });
});

router.delete("/community/comments/:id", async (req, res): Promise<void> => {
  if (!requireAuth(req, res)) return;
  const id = Number(req.params.id);
  if (!Number.isFinite(id)) { res.status(400).json({ error: "Invalid id" }); return; }

  const [comment] = await db.select().from(postCommentsTable).where(eq(postCommentsTable.id, id));
  if (!comment) { res.status(404).json({ error: "Not found" }); return; }

  const [u] = await db.select({ isAdmin: usersTable.isAdmin }).from(usersTable).where(eq(usersTable.id, req.user!.id));
  if (comment.userId !== req.user!.id && !u?.isAdmin) {
    res.status(403).json({ error: "Forbidden" });
    return;
  }

  await db.delete(postCommentsTable).where(eq(postCommentsTable.id, id));
  res.sendStatus(204);
});

router.post("/community/posts/:id/reactions", async (req, res): Promise<void> => {
  if (!requireAuth(req, res)) return;
  if (await isBanned(req.user!.id)) {
    res.status(403).json({ error: "You are not allowed to react." });
    return;
  }
  const id = Number(req.params.id);
  if (!Number.isFinite(id)) { res.status(400).json({ error: "Invalid id" }); return; }

  const parsed = ToggleCommunityReactionBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }
  const type = parsed.data.type as ReactionType;

  const [post] = await db.select().from(postsTable).where(eq(postsTable.id, id));
  if (!post || post.hidden) { res.status(404).json({ error: "Not found" }); return; }
  if (post.visibility === "just_saphira" && post.userId !== req.user!.id) {
    res.status(403).json({ error: "Cannot react to a private post." });
    return;
  }

  const existing = await db.select().from(postReactionsTable).where(and(
    eq(postReactionsTable.postId, id),
    eq(postReactionsTable.userId, req.user!.id),
    eq(postReactionsTable.type, type),
  ));

  if (existing.length > 0) {
    await db.delete(postReactionsTable).where(eq(postReactionsTable.id, existing[0].id));
  } else {
    await db.insert(postReactionsTable).values({ postId: id, userId: req.user!.id, type });
    if (post.userId !== req.user!.id) {
      await db.insert(notificationsTable).values({
        userId: post.userId,
        type: "reaction",
        postId: post.id,
        actorId: req.user!.id,
      });
    }
  }

  const enriched = await enrichPosts([post], req.user!.id);
  res.json(enriched[0]);
});

router.post("/community/reports", reportLimiter, async (req, res): Promise<void> => {
  if (!requireAuth(req, res)) return;
  const parsed = CreateCommunityReportBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }

  await db.insert(moderationReportsTable).values({
    reporterId: req.user!.id,
    targetType: parsed.data.targetType,
    targetId: parsed.data.targetId,
    reason: parsed.data.reason.trim(),
  });
  res.status(201).json({ message: "Reported. Our team will review it shortly." });
});

router.get("/community/blocks", async (req, res): Promise<void> => {
  if (!requireAuth(req, res)) return;
  const rows = await db.select().from(userBlocksTable).where(eq(userBlocksTable.blockerId, req.user!.id));
  res.json(rows.map(r => r.blockedId));
});

router.post("/community/blocks", async (req, res): Promise<void> => {
  if (!requireAuth(req, res)) return;
  const parsed = CreateUserBlockBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }
  if (parsed.data.userId === req.user!.id) { res.status(400).json({ error: "Cannot block yourself." }); return; }

  await db.insert(userBlocksTable)
    .values({ blockerId: req.user!.id, blockedId: parsed.data.userId })
    .onConflictDoNothing();
  res.status(201).json({ message: "User blocked." });
});

router.delete("/community/blocks/:userId", async (req, res): Promise<void> => {
  if (!requireAuth(req, res)) return;
  await db.delete(userBlocksTable).where(and(
    eq(userBlocksTable.blockerId, req.user!.id),
    eq(userBlocksTable.blockedId, req.params.userId),
  ));
  res.sendStatus(204);
});

router.get("/community/users/:userId", async (req, res): Promise<void> => {
  if (!requireAuth(req, res)) return;
  const userId = req.params.userId;

  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, userId));
  if (!user) { res.status(404).json({ error: "Not found" }); return; }

  const { blockedByMe, blockingMe } = await getBlockedSets(req.user!.id);
  if (blockingMe.has(userId)) { res.status(404).json({ error: "Not found" }); return; }

  let archetypeName: string | null = null;
  if (user.archetypeId) {
    const [a] = await db.select().from(archetypesTable).where(eq(archetypesTable.id, user.archetypeId));
    archetypeName = a?.name ?? null;
  }
  const [progress] = await db.select().from(userProgressTable).where(eq(userProgressTable.userId, userId));

  let recent: any[] = [];
  // Suppress posts for banned users (and for users I've blocked)
  if (!blockedByMe.has(userId) && !user.bannedAt) {
    const visConditions = [eq(postsTable.userId, userId), eq(postsTable.hidden, false)];
    if (userId !== req.user!.id) visConditions.push(eq(postsTable.visibility, "inner_circle"));
    const rows = await db.select().from(postsTable).where(and(...visConditions)).orderBy(desc(postsTable.createdAt)).limit(5);
    recent = await enrichPosts(rows, req.user!.id);
  }

  res.json({
    id: user.id,
    name: user.name,
    archetypeId: user.archetypeId ?? null,
    archetypeName,
    city: user.city,
    level: progress?.level ?? 1,
    totalPoints: progress?.totalPoints ?? 0,
    recentPosts: recent,
    isBanned: !!user.bannedAt,
    hasWarning: !!user.warning,
  });
});

router.get("/notifications", async (req, res): Promise<void> => {
  if (!requireAuth(req, res)) return;
  const rows = await db.select().from(notificationsTable).where(eq(notificationsTable.userId, req.user!.id)).orderBy(desc(notificationsTable.createdAt)).limit(50);
  const actorIds = Array.from(new Set(rows.map(r => r.actorId).filter((v): v is string => !!v)));
  const actors = actorIds.length ? await db.select({ id: usersTable.id, name: usersTable.name }).from(usersTable).where(inArray(usersTable.id, actorIds)) : [];
  const nameMap = new Map(actors.map(a => [a.id, a.name]));

  res.json(rows.map(n => ({
    id: n.id,
    type: n.type,
    postId: n.postId ?? null,
    commentId: n.commentId ?? null,
    actorId: n.actorId ?? null,
    actorName: n.actorId ? (nameMap.get(n.actorId) ?? null) : null,
    read: n.read,
    createdAt: n.createdAt instanceof Date ? n.createdAt.toISOString() : n.createdAt,
  })));
});

router.post("/notifications/read", async (req, res): Promise<void> => {
  if (!requireAuth(req, res)) return;
  const parsed = MarkNotificationsReadBody.safeParse(req.body ?? {});
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }

  if (parsed.data.ids && parsed.data.ids.length > 0) {
    await db.update(notificationsTable).set({ read: true }).where(and(
      eq(notificationsTable.userId, req.user!.id),
      inArray(notificationsTable.id, parsed.data.ids),
    ));
  } else {
    await db.update(notificationsTable).set({ read: true }).where(and(
      eq(notificationsTable.userId, req.user!.id),
      eq(notificationsTable.read, false),
    ));
  }
  res.json({ message: "Marked as read." });
});

export default router;
