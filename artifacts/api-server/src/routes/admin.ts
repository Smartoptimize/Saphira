import { Router, type IRouter } from "express";
import { eq, count } from "drizzle-orm";
import { db, usersTable, challengesTable, userChallengesTable, archetypesTable } from "@workspace/db";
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
} from "@workspace/api-zod";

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

  res.json(GetAdminStatsResponse.parse({
    totalUsers: userCount.value,
    totalChallengeCompletions: challengeCount.value,
    totalCoachSessions: convoCount.value,
    totalEvents: 0,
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
  const { desc } = await import("drizzle-orm");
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
  const { eq } = await import("drizzle-orm");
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
