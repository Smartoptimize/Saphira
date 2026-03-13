import { Router, type IRouter } from "express";
import { eq, count } from "drizzle-orm";
import { db, usersTable, challengesTable, userChallengesTable, eventsTable, archetypesTable } from "@workspace/db";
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
  AdminListEventsResponse,
  AdminCreateEventBody,
  AdminUpdateEventParams,
  AdminUpdateEventBody,
  AdminUpdateEventResponse,
  AdminDeleteEventParams,
  AdminListUsersResponse,
} from "@workspace/api-zod";

const router: IRouter = Router();

function serializeEvent(event: Record<string, unknown>) {
  return {
    ...event,
    date: event.date instanceof Date ? event.date.toISOString() : event.date,
    createdAt: event.createdAt instanceof Date ? event.createdAt.toISOString() : event.createdAt,
  };
}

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
  const [eventCount] = await db.select({ value: count() }).from(eventsTable);
  const [activeCount] = await db.select({ value: count() }).from(usersTable).where(eq(usersTable.onboardingComplete, true));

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

router.get("/admin/events", requireAdmin, async (_req, res): Promise<void> => {
  const events = await db.select().from(eventsTable);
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
    date: new Date(parsed.data.date),
    category: parsed.data.category,
    points: parsed.data.points,
    active: parsed.data.active,
  }).returning();
  res.status(201).json(event);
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

  const updateFields: Record<string, unknown> = {};
  if (body.data.title !== undefined) updateFields.title = body.data.title;
  if (body.data.description !== undefined) updateFields.description = body.data.description;
  if (body.data.city !== undefined) updateFields.city = body.data.city;
  if (body.data.date !== undefined) updateFields.date = new Date(body.data.date);
  if (body.data.category !== undefined) updateFields.category = body.data.category;
  if (body.data.points !== undefined) updateFields.points = body.data.points;
  if (body.data.active !== undefined) updateFields.active = body.data.active;

  const [event] = await db.update(eventsTable).set(updateFields).where(eq(eventsTable.id, params.data.id)).returning();
  if (!event) {
    res.status(404).json({ error: "Event not found" });
    return;
  }

  res.json(AdminUpdateEventResponse.parse(serializeEvent(event)));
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

export default router;
