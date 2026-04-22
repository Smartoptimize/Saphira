import { Router, type IRouter } from "express";
import { eq, count, desc } from "drizzle-orm";
import {
  db,
  usersTable,
  challengesTable,
  userChallengesTable,
  archetypesTable,
  userProgressTable,
  eventsTable,
  eventSuggestionsTable,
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
} from "@workspace/api-zod";
import { serializeEvent, serializeSuggestion } from "./events";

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

export default router;
