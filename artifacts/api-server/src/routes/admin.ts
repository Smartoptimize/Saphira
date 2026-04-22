import { Router, type IRouter } from "express";
import { eq, count, desc, inArray } from "drizzle-orm";
import {
  db,
  usersTable,
  challengesTable,
  userChallengesTable,
  archetypesTable,
  userProgressTable,
  eventsTable,
  eventSuggestionsTable,
  postsTable,
  postCommentsTable,
  moderationReportsTable,
  huntsTable,
  huntStepsTable,
  badgesTable,
} from "@workspace/db";
import { conversationsTable } from "@workspace/db";
import { requireAdmin } from "../middlewares/requireAdmin";
import {
  GetAdminStatsResponse,
  AdminListChallengesResponse,
  AdminCreateChallengeBody,
  AdminUpdateChallengeParams,
  AdminUpdateChallengeBody,
  AdminUpdateChallengeResponse,
  AdminDeleteChallengeParams,
  AdminListUsersResponse,
  AdminListEventsResponse,
  AdminCreateEventBody,
  AdminUpdateEventParams,
  AdminUpdateEventBody,
  AdminDeleteEventParams,
  AdminListEventSuggestionsResponse,
  AdminDecideEventSuggestionParams,
  AdminDecideEventSuggestionBody,
  AdminFlagLeaderboardEntryParams,
  AdminFlagLeaderboardEntryBody,
  AdminFlagLeaderboardEntryResponse,
  AdminUpdateCommunityReportBody,
  AdminSetPostHiddenBody,
  AdminSetCommentHiddenBody,
  AdminSetUserBannedBody,
  AdminWarnUserBody,
  AdminListHuntsResponse,
  AdminCreateHuntBody,
  AdminUpdateHuntParams,
  AdminUpdateHuntBody,
  AdminDeleteHuntParams,
  AdminListBadgesResponse,
  AdminCreateBadgeBody,
} from "@workspace/api-zod";
import { serializeEvent, serializeSuggestion } from "./events";
import { loadHuntDetail } from "./hunts";

const router: IRouter = Router();

function serializeUser(user: Record<string, unknown>) {
  return {
    ...user,
    createdAt: user.createdAt instanceof Date ? user.createdAt.toISOString() : user.createdAt,
  };
}

router.get("/admin/stats", requireAdmin, async (_req, res): Promise<void> => {
  const [userCount] = await db.select({ value: count() }).from(usersTable);
  const [challengeCount] = await db.select({ value: count() }).from(userChallengesTable);
  const [convoCount] = await db.select({ value: count() }).from(conversationsTable);
  const [activeCount] = await db.select({ value: count() }).from(usersTable).where(eq(usersTable.onboardingComplete, true));
  const [eventCount] = await db.select({ value: count() }).from(eventsTable);

  res.json(GetAdminStatsResponse.parse({
    totalUsers: userCount.value,
    totalChallengeCompletions: challengeCount.value,
    totalCoachSessions: convoCount.value,
    totalEvents: eventCount.value,
    activeUsers: activeCount.value,
  }));
});

router.get("/admin/challenges", requireAdmin, async (_req, res): Promise<void> => {
  const challenges = await db.select().from(challengesTable);
  res.json(AdminListChallengesResponse.parse(challenges));
});

router.post("/admin/challenges", requireAdmin, async (req, res): Promise<void> => {
  const parsed = AdminCreateChallengeBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [challenge] = await db.insert(challengesTable).values(parsed.data).returning();
  res.status(201).json(challenge);
});

router.patch("/admin/challenges/:id", requireAdmin, async (req, res): Promise<void> => {
  const params = AdminUpdateChallengeParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const body = AdminUpdateChallengeBody.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: body.error.message });
    return;
  }

  const [challenge] = await db.update(challengesTable).set(body.data).where(eq(challengesTable.id, params.data.id)).returning();
  if (!challenge) {
    res.status(404).json({ error: "Challenge not found" });
    return;
  }

  res.json(AdminUpdateChallengeResponse.parse(challenge));
});

router.delete("/admin/challenges/:id", requireAdmin, async (req, res): Promise<void> => {
  const params = AdminDeleteChallengeParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  await db.delete(challengesTable).where(eq(challengesTable.id, params.data.id));
  res.sendStatus(204);
});

router.get("/admin/reports", requireAdmin, async (_req, res): Promise<void> => {
  const { coachReportsTable } = await import("@workspace/db");
  const rows = await db.select().from(coachReportsTable).orderBy(desc(coachReportsTable.createdAt)).limit(200);
  res.json(rows.map((r) => ({
    id: r.id,
    userId: r.userId,
    conversationId: r.conversationId,
    reason: r.reason,
    details: r.details,
    status: r.status,
    createdAt: r.createdAt instanceof Date ? r.createdAt.toISOString() : r.createdAt,
  })));
});

router.patch("/admin/reports/:id", requireAdmin, async (req, res): Promise<void> => {
  const { coachReportsTable } = await import("@workspace/db");
  const id = parseInt(String(req.params.id), 10);
  if (Number.isNaN(id)) {
    res.status(400).json({ error: "Invalid report id" });
    return;
  }
  const status = String(req.body?.status || "").trim();
  if (!["open", "reviewed", "resolved", "dismissed"].includes(status)) {
    res.status(400).json({ error: "Invalid status" });
    return;
  }
  await db.update(coachReportsTable).set({ status }).where(eq(coachReportsTable.id, id));
  res.json({ id, status });
});

router.get("/admin/events", requireAdmin, async (_req, res): Promise<void> => {
  const events = await db.select().from(eventsTable).orderBy(desc(eventsTable.date));
  res.json(AdminListEventsResponse.parse(events.map(serializeEvent)));
});

router.post("/admin/events", requireAdmin, async (req, res): Promise<void> => {
  const parsed = AdminCreateEventBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [event] = await db.insert(eventsTable).values({
    title: parsed.data.title,
    description: parsed.data.description,
    city: parsed.data.city,
    venue: parsed.data.venue ?? null,
    date: new Date(parsed.data.date),
    category: parsed.data.category,
    difficulty: parsed.data.difficulty ?? "Easy",
    imageUrl: parsed.data.imageUrl ?? null,
    points: parsed.data.points,
    active: parsed.data.active ?? true,
  }).returning();
  res.status(201).json(serializeEvent(event));
});

router.patch("/admin/events/:id", requireAdmin, async (req, res): Promise<void> => {
  const params = AdminUpdateEventParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const body = AdminUpdateEventBody.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: body.error.message });
    return;
  }

  const updates: Record<string, unknown> = { ...body.data, updatedAt: new Date() };
  if (body.data.date) updates.date = new Date(body.data.date);

  const [event] = await db.update(eventsTable).set(updates).where(eq(eventsTable.id, params.data.id)).returning();
  if (!event) {
    res.status(404).json({ error: "Event not found" });
    return;
  }

  res.json(serializeEvent(event));
});

router.delete("/admin/events/:id", requireAdmin, async (req, res): Promise<void> => {
  const params = AdminDeleteEventParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  await db.delete(eventsTable).where(eq(eventsTable.id, params.data.id));
  res.sendStatus(204);
});

router.get("/admin/event-suggestions", requireAdmin, async (_req, res): Promise<void> => {
  const rows = await db
    .select({
      suggestion: eventSuggestionsTable,
      userName: usersTable.name,
    })
    .from(eventSuggestionsTable)
    .leftJoin(usersTable, eq(usersTable.id, eventSuggestionsTable.userId))
    .orderBy(desc(eventSuggestionsTable.createdAt));

  const list = rows.map((r) => serializeSuggestion({ ...r.suggestion, userName: r.userName ?? null }));
  res.json(AdminListEventSuggestionsResponse.parse(list));
});

router.post("/admin/event-suggestions/:id/decision", requireAdmin, async (req, res): Promise<void> => {
  const params = AdminDecideEventSuggestionParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const body = AdminDecideEventSuggestionBody.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: body.error.message });
    return;
  }

  const [updated] = await db
    .update(eventSuggestionsTable)
    .set({ status: body.data.decision, reviewedAt: new Date() })
    .where(eq(eventSuggestionsTable.id, params.data.id))
    .returning();

  if (!updated) {
    res.status(404).json({ error: "Suggestion not found" });
    return;
  }

  res.json(serializeSuggestion(updated));
});

router.get("/admin/users", requireAdmin, async (_req, res): Promise<void> => {
  const users = await db.select().from(usersTable);

  const usersWithArchetype = await Promise.all(users.map(async (u) => {
    let archetypeName = null;
    if (u.archetypeId) {
      const [arch] = await db.select().from(archetypesTable).where(eq(archetypesTable.id, u.archetypeId));
      archetypeName = arch?.name ?? null;
    }
    return {
      authId: u.id,
      name: u.name,
      email: u.email,
      city: u.city,
      archetypeId: u.archetypeId ?? null,
      archetypeName,
      onboardingComplete: u.onboardingComplete,
      isAdmin: u.isAdmin,
      createdAt: u.createdAt,
    };
  }));

  res.json(AdminListUsersResponse.parse(usersWithArchetype.map(serializeUser)));
});

router.patch("/admin/leaderboard/:userId/flag", requireAdmin, async (req, res): Promise<void> => {
  const params = AdminFlagLeaderboardEntryParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const body = AdminFlagLeaderboardEntryBody.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: body.error.message });
    return;
  }

  const [existing] = await db.select().from(userProgressTable).where(eq(userProgressTable.userId, params.data.userId));
  if (!existing) {
    res.status(404).json({ error: "Leaderboard entry not found" });
    return;
  }

  await db.update(userProgressTable).set({ flagged: body.data.flagged }).where(eq(userProgressTable.userId, params.data.userId));

  res.json(AdminFlagLeaderboardEntryResponse.parse({
    message: body.data.flagged ? "Entry flagged" : "Entry unflagged",
  }));
});

router.get("/admin/community/reports", requireAdmin, async (_req, res): Promise<void> => {
  const rows = await db.select().from(moderationReportsTable).orderBy(desc(moderationReportsTable.createdAt)).limit(200);

  const postIds = rows.filter(r => r.targetType === "post").map(r => r.targetId);
  const commentIds = rows.filter(r => r.targetType === "comment").map(r => r.targetId);

  const posts = postIds.length ? await db.select().from(postsTable).where(inArray(postsTable.id, postIds)) : [];
  const comments = commentIds.length ? await db.select().from(postCommentsTable).where(inArray(postCommentsTable.id, commentIds)) : [];
  const postMap = new Map(posts.map(p => [p.id, p]));
  const commentMap = new Map(comments.map(c => [c.id, c]));

  const allUserIds = Array.from(new Set([
    ...posts.map(p => p.userId),
    ...comments.map(c => c.userId),
  ]));
  const users = allUserIds.length ? await db.select({ id: usersTable.id, name: usersTable.name }).from(usersTable).where(inArray(usersTable.id, allUserIds)) : [];
  const userMap = new Map(users.map(u => [u.id, u.name]));

  res.json(rows.map(r => {
    let snippet: string | null = null;
    let authorId: string | null = null;
    let hidden = false;
    if (r.targetType === "post") {
      const p = postMap.get(r.targetId);
      if (p) { snippet = p.content.slice(0, 280); authorId = p.userId; hidden = p.hidden; }
    } else if (r.targetType === "comment") {
      const c = commentMap.get(r.targetId);
      if (c) { snippet = c.content.slice(0, 280); authorId = c.userId; hidden = c.hidden; }
    }
    return {
      id: r.id,
      reporterId: r.reporterId,
      targetType: r.targetType,
      targetId: r.targetId,
      reason: r.reason,
      status: r.status,
      createdAt: r.createdAt instanceof Date ? r.createdAt.toISOString() : r.createdAt,
      targetSnippet: snippet,
      targetAuthorId: authorId,
      targetAuthorName: authorId ? (userMap.get(authorId) ?? null) : null,
      targetHidden: hidden,
    };
  }));
});

router.patch("/admin/community/reports/:id", requireAdmin, async (req, res): Promise<void> => {
  const id = Number(req.params.id);
  if (!Number.isFinite(id)) { res.status(400).json({ error: "Invalid id" }); return; }
  const parsed = AdminUpdateCommunityReportBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }

  const [updated] = await db.update(moderationReportsTable).set({ status: parsed.data.status }).where(eq(moderationReportsTable.id, id)).returning();
  if (!updated) { res.status(404).json({ error: "Not found" }); return; }
  res.json({
    id: updated.id,
    reporterId: updated.reporterId,
    targetType: updated.targetType,
    targetId: updated.targetId,
    reason: updated.reason,
    status: updated.status,
    createdAt: updated.createdAt instanceof Date ? updated.createdAt.toISOString() : updated.createdAt,
    targetSnippet: null,
    targetAuthorId: null,
    targetAuthorName: null,
    targetHidden: false,
  });
});

router.post("/admin/community/posts/:id/hidden", requireAdmin, async (req, res): Promise<void> => {
  const id = Number(req.params.id);
  if (!Number.isFinite(id)) { res.status(400).json({ error: "Invalid id" }); return; }
  const parsed = AdminSetPostHiddenBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }

  await db.update(postsTable).set({
    hidden: parsed.data.hidden,
    hiddenReason: parsed.data.hidden ? (parsed.data.reason ?? "Hidden by admin") : null,
  }).where(eq(postsTable.id, id));
  res.json({ message: parsed.data.hidden ? "Post hidden." : "Post restored." });
});

router.post("/admin/community/comments/:id/hidden", requireAdmin, async (req, res): Promise<void> => {
  const id = Number(req.params.id);
  if (!Number.isFinite(id)) { res.status(400).json({ error: "Invalid id" }); return; }
  const parsed = AdminSetCommentHiddenBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }

  await db.update(postCommentsTable).set({ hidden: parsed.data.hidden }).where(eq(postCommentsTable.id, id));
  res.json({ message: parsed.data.hidden ? "Comment hidden." : "Comment restored." });
});

router.post("/admin/community/users/:userId/ban", requireAdmin, async (req, res): Promise<void> => {
  const parsed = AdminSetUserBannedBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }
  await db.update(usersTable).set({ bannedAt: parsed.data.banned ? new Date() : null }).where(eq(usersTable.id, String(req.params.userId)));
  res.json({ message: parsed.data.banned ? "User banned." : "User unbanned." });
});

router.post("/admin/community/users/:userId/warn", requireAdmin, async (req, res): Promise<void> => {
  const parsed = AdminWarnUserBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }
  await db.update(usersTable).set({ warning: parsed.data.warning }).where(eq(usersTable.id, String(req.params.userId)));
  res.json({ message: "Warning recorded." });
});

// ===== Hunts =====

router.get("/admin/hunts", requireAdmin, async (_req, res): Promise<void> => {
  const hunts = await db.select().from(huntsTable).orderBy(desc(huntsTable.createdAt));
  const details = await Promise.all(hunts.map((h) => loadHuntDetail(h.id, null)));
  res.json(AdminListHuntsResponse.parse(details.filter(Boolean)));
});

router.post("/admin/hunts", requireAdmin, async (req, res): Promise<void> => {
  const parsed = AdminCreateHuntBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [hunt] = await db.insert(huntsTable).values({
    title: parsed.data.title,
    description: parsed.data.description,
    city: parsed.data.city,
    theme: parsed.data.theme,
    difficulty: parsed.data.difficulty ?? "Easy",
    estimatedMinutes: parsed.data.estimatedMinutes ?? 45,
    points: parsed.data.points ?? 50,
    badgeId: parsed.data.badgeId ?? null,
    saphiraVoiceLine: parsed.data.saphiraVoiceLine,
    active: parsed.data.active ?? true,
  }).returning();

  if (parsed.data.steps?.length) {
    await db.insert(huntStepsTable).values(parsed.data.steps.map((s) => ({
      huntId: hunt.id,
      orderIndex: s.orderIndex,
      title: s.title,
      description: s.description,
      hint: s.hint ?? null,
    })));
  }

  const detail = await loadHuntDetail(hunt.id, null);
  res.status(201).json(detail);
});

router.patch("/admin/hunts/:id", requireAdmin, async (req, res): Promise<void> => {
  const params = AdminUpdateHuntParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const body = AdminUpdateHuntBody.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: body.error.message });
    return;
  }

  const { steps, ...fields } = body.data;
  const updates: Record<string, unknown> = { ...fields, updatedAt: new Date() };
  const [hunt] = await db.update(huntsTable).set(updates).where(eq(huntsTable.id, params.data.id)).returning();
  if (!hunt) {
    res.status(404).json({ error: "Hunt not found" });
    return;
  }

  if (steps) {
    await db.delete(huntStepsTable).where(eq(huntStepsTable.huntId, hunt.id));
    if (steps.length) {
      await db.insert(huntStepsTable).values(steps.map((s) => ({
        huntId: hunt.id,
        orderIndex: s.orderIndex,
        title: s.title,
        description: s.description,
        hint: s.hint ?? null,
      })));
    }
  }

  const detail = await loadHuntDetail(hunt.id, null);
  res.json(detail);
});

router.delete("/admin/hunts/:id", requireAdmin, async (req, res): Promise<void> => {
  const params = AdminDeleteHuntParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  await db.delete(huntStepsTable).where(eq(huntStepsTable.huntId, params.data.id));
  await db.delete(huntsTable).where(eq(huntsTable.id, params.data.id));
  res.sendStatus(204);
});

router.get("/admin/badges", requireAdmin, async (_req, res): Promise<void> => {
  const badges = await db.select().from(badgesTable).orderBy(desc(badgesTable.createdAt));
  res.json(AdminListBadgesResponse.parse(badges.map((b) => ({
    id: b.id,
    key: b.key,
    name: b.name,
    description: b.description,
    imageUrl: b.imageUrl ?? null,
    createdAt: b.createdAt instanceof Date ? b.createdAt.toISOString() : b.createdAt,
  }))));
});

router.post("/admin/badges", requireAdmin, async (req, res): Promise<void> => {
  const parsed = AdminCreateBadgeBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const [badge] = await db.insert(badgesTable).values({
    key: parsed.data.key,
    name: parsed.data.name,
    description: parsed.data.description,
    imageUrl: parsed.data.imageUrl ?? null,
  }).returning();
  res.status(201).json({
    id: badge.id,
    key: badge.key,
    name: badge.name,
    description: badge.description,
    imageUrl: badge.imageUrl ?? null,
    createdAt: badge.createdAt instanceof Date ? badge.createdAt.toISOString() : badge.createdAt,
  });
});
export default router;
