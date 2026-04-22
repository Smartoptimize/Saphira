import { Router, type IRouter } from "express";
import { eq, and, ne, asc, count, sql } from "drizzle-orm";
import {
  db,
  huntsTable,
  huntStepsTable,
  userHuntProgressTable,
  userHuntStepCompletionsTable,
  badgesTable,
  userBadgesTable,
  userProgressTable,
  type Hunt,
  type HuntStep,
  type Badge,
  type UserHuntProgress,
  type UserHuntStepCompletion,
  type UserBadge,
} from "@workspace/db";
import { trackEvent } from "../lib/analytics";
import {
  ListHuntsQueryParams,
  ListHuntsResponse,
  GetHuntParams,
  GetHuntResponse,
  StartHuntParams,
  StartHuntResponse,
  CompleteHuntStepParams,
  CompleteHuntStepBody,
  CompleteHuntStepResponse,
  CompleteHuntParams,
  CompleteHuntResponse,
  ListUserBadgesResponse,
} from "@workspace/api-zod";

const router: IRouter = Router();

function serializeBadge(b: Badge | null | undefined) {
  if (!b) return null;
  return {
    id: b.id,
    key: b.key,
    name: b.name,
    description: b.description,
    imageUrl: b.imageUrl ?? null,
    createdAt: b.createdAt instanceof Date ? b.createdAt.toISOString() : b.createdAt,
  };
}

function serializeStep(s: HuntStep) {
  return {
    id: s.id,
    huntId: s.huntId,
    orderIndex: s.orderIndex,
    title: s.title,
    description: s.description,
    hint: s.hint ?? null,
  };
}

function serializeProgress(
  p: UserHuntProgress | null,
  completions: UserHuntStepCompletion[],
) {
  if (!p) return null;
  return {
    status: p.status,
    startedAt: p.startedAt instanceof Date ? p.startedAt.toISOString() : p.startedAt,
    completedAt: p.completedAt
      ? (p.completedAt instanceof Date ? p.completedAt.toISOString() : p.completedAt)
      : null,
    completions: completions.map((c) => ({
      huntStepId: c.huntStepId,
      notes: c.notes ?? null,
      photoUrl: c.photoUrl ?? null,
      completedAt: c.completedAt instanceof Date ? c.completedAt.toISOString() : c.completedAt,
    })),
  };
}

export async function loadHuntDetail(huntId: number, userId: string | null) {
  const [hunt] = await db.select().from(huntsTable).where(eq(huntsTable.id, huntId));
  if (!hunt) return null;

  const steps = await db
    .select()
    .from(huntStepsTable)
    .where(eq(huntStepsTable.huntId, huntId))
    .orderBy(asc(huntStepsTable.orderIndex));

  let badge: Badge | null = null;
  if (hunt.badgeId) {
    const [b] = await db.select().from(badgesTable).where(eq(badgesTable.id, hunt.badgeId));
    badge = b ?? null;
  }

  let progress: UserHuntProgress | null = null;
  let completions: UserHuntStepCompletion[] = [];
  if (userId) {
    const [p] = await db
      .select()
      .from(userHuntProgressTable)
      .where(and(eq(userHuntProgressTable.userId, userId), eq(userHuntProgressTable.huntId, huntId)));
    progress = p ?? null;
    completions = await db
      .select()
      .from(userHuntStepCompletionsTable)
      .where(
        and(
          eq(userHuntStepCompletionsTable.userId, userId),
          eq(userHuntStepCompletionsTable.huntId, huntId),
        ),
      );
  }

  return {
    id: hunt.id,
    title: hunt.title,
    description: hunt.description,
    city: hunt.city,
    theme: hunt.theme,
    difficulty: hunt.difficulty,
    estimatedMinutes: hunt.estimatedMinutes,
    points: hunt.points,
    active: hunt.active,
    saphiraVoiceLine: hunt.saphiraVoiceLine,
    steps: steps.map(serializeStep),
    badge: serializeBadge(badge),
    progress: serializeProgress(progress, completions),
  };
}

router.get("/hunts", async (req, res): Promise<void> => {
  const params = ListHuntsQueryParams.safeParse(req.query);
  const city = params.success ? params.data.city : undefined;
  const userId = req.isAuthenticated() ? req.user.id : null;

  const conditions = [eq(huntsTable.active, true)];
  if (city) conditions.push(eq(huntsTable.city, city));

  const hunts = await db
    .select()
    .from(huntsTable)
    .where(and(...conditions))
    .orderBy(asc(huntsTable.city), asc(huntsTable.title));

  const out = [];
  for (const h of hunts) {
    const [{ value: stepCount }] = await db
      .select({ value: count() })
      .from(huntStepsTable)
      .where(eq(huntStepsTable.huntId, h.id));

    let badge: Badge | null = null;
    if (h.badgeId) {
      const [b] = await db.select().from(badgesTable).where(eq(badgesTable.id, h.badgeId));
      badge = b ?? null;
    }

    let progress: UserHuntProgress | null = null;
    let completions: UserHuntStepCompletion[] = [];
    if (userId) {
      const [p] = await db
        .select()
        .from(userHuntProgressTable)
        .where(and(eq(userHuntProgressTable.userId, userId), eq(userHuntProgressTable.huntId, h.id)));
      progress = p ?? null;
      if (p) {
        completions = await db
          .select()
          .from(userHuntStepCompletionsTable)
          .where(
            and(
              eq(userHuntStepCompletionsTable.userId, userId),
              eq(userHuntStepCompletionsTable.huntId, h.id),
            ),
          );
      }
    }

    out.push({
      id: h.id,
      title: h.title,
      description: h.description,
      city: h.city,
      theme: h.theme,
      difficulty: h.difficulty,
      estimatedMinutes: h.estimatedMinutes,
      points: h.points,
      active: h.active,
      stepCount,
      badge: serializeBadge(badge),
      progress: serializeProgress(progress, completions),
    });
  }

  res.json(ListHuntsResponse.parse(out));
});

router.get("/hunts/:id", async (req, res): Promise<void> => {
  const params = GetHuntParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const userId = req.isAuthenticated() ? req.user.id : null;
  const detail = await loadHuntDetail(params.data.id, userId);
  if (!detail || !detail.active) {
    res.status(404).json({ error: "Hunt not found" });
    return;
  }
  res.json(GetHuntResponse.parse(detail));
});

router.post("/hunts/:id/start", async (req, res): Promise<void> => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  const params = StartHuntParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [hunt] = await db.select().from(huntsTable).where(eq(huntsTable.id, params.data.id));
  if (!hunt || !hunt.active) {
    res.status(404).json({ error: "Hunt not found" });
    return;
  }

  const [existing] = await db
    .select()
    .from(userHuntProgressTable)
    .where(
      and(
        eq(userHuntProgressTable.userId, req.user.id),
        eq(userHuntProgressTable.huntId, params.data.id),
      ),
    );

  if (!existing) {
    await db.insert(userHuntProgressTable).values({
      userId: req.user.id,
      huntId: params.data.id,
      status: "in_progress",
    });
    trackEvent(req.user.id, "hunt_started", { huntId: params.data.id, city: hunt.city });
  }

  const detail = await loadHuntDetail(params.data.id, req.user.id);
  res.json(StartHuntResponse.parse(detail));
});

router.post("/hunts/:id/steps/:stepId/complete", async (req, res): Promise<void> => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  const params = CompleteHuntStepParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const body = CompleteHuntStepBody.safeParse(req.body ?? {});

  const [step] = await db
    .select()
    .from(huntStepsTable)
    .where(and(eq(huntStepsTable.id, params.data.stepId), eq(huntStepsTable.huntId, params.data.id)));
  if (!step) {
    res.status(404).json({ error: "Step not found" });
    return;
  }

  // Auto-start the hunt if not started
  const [progress] = await db
    .select()
    .from(userHuntProgressTable)
    .where(
      and(
        eq(userHuntProgressTable.userId, req.user.id),
        eq(userHuntProgressTable.huntId, params.data.id),
      ),
    );
  if (!progress) {
    await db.insert(userHuntProgressTable).values({
      userId: req.user.id,
      huntId: params.data.id,
      status: "in_progress",
    });
  }

  const [existing] = await db
    .select()
    .from(userHuntStepCompletionsTable)
    .where(
      and(
        eq(userHuntStepCompletionsTable.userId, req.user.id),
        eq(userHuntStepCompletionsTable.huntStepId, params.data.stepId),
      ),
    );

  if (!existing) {
    await db.insert(userHuntStepCompletionsTable).values({
      userId: req.user.id,
      huntId: params.data.id,
      huntStepId: params.data.stepId,
      notes: body.success ? body.data.notes ?? null : null,
      photoUrl: body.success ? body.data.photoUrl ?? null : null,
    });
    trackEvent(req.user.id, "hunt_step_completed", {
      huntId: params.data.id,
      stepId: params.data.stepId,
    });
  }

  const detail = await loadHuntDetail(params.data.id, req.user.id);
  res.json(CompleteHuntStepResponse.parse(detail));
});

router.post("/hunts/:id/complete", async (req, res): Promise<void> => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  const params = CompleteHuntParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [hunt] = await db.select().from(huntsTable).where(eq(huntsTable.id, params.data.id));
  if (!hunt || !hunt.active) {
    res.status(404).json({ error: "Hunt not found" });
    return;
  }

  const steps = await db.select().from(huntStepsTable).where(eq(huntStepsTable.huntId, params.data.id));
  const completions = await db
    .select()
    .from(userHuntStepCompletionsTable)
    .where(
      and(
        eq(userHuntStepCompletionsTable.userId, req.user.id),
        eq(userHuntStepCompletionsTable.huntId, params.data.id),
      ),
    );

  if (completions.length < steps.length) {
    res.status(400).json({ error: "Complete every step before finishing the hunt." });
    return;
  }

  let alreadyCompleted = false;
  let pointsAwarded = 0;
  let badgeAwarded: Badge | null = null;
  const userId = req.user.id;

  await db.transaction(async (tx) => {
    // Atomic, idempotent transition: only flip a non-completed row to completed.
    // The unique (userId, huntId) constraint prevents duplicate inserts under races.
    const flipped = await tx
      .update(userHuntProgressTable)
      .set({ status: "completed", completedAt: new Date() })
      .where(
        and(
          eq(userHuntProgressTable.userId, userId),
          eq(userHuntProgressTable.huntId, params.data.id),
          ne(userHuntProgressTable.status, "completed"),
        ),
      )
      .returning({ id: userHuntProgressTable.id });

    let didCompleteNow = flipped.length > 0;

    if (!didCompleteNow) {
      // Either no progress row yet, or it was already completed.
      const [row] = await tx
        .select()
        .from(userHuntProgressTable)
        .where(
          and(
            eq(userHuntProgressTable.userId, userId),
            eq(userHuntProgressTable.huntId, params.data.id),
          ),
        );

      if (row?.status === "completed") {
        alreadyCompleted = true;
        return;
      }

      // No row exists — insert atomically; conflict means a parallel request beat us.
      const inserted = await tx
        .insert(userHuntProgressTable)
        .values({
          userId,
          huntId: params.data.id,
          status: "completed",
          completedAt: new Date(),
        })
        .onConflictDoNothing()
        .returning({ id: userHuntProgressTable.id });

      if (inserted.length === 0) {
        // Lost the race — treat as already completed.
        alreadyCompleted = true;
        return;
      }
      didCompleteNow = true;
    }

    pointsAwarded = hunt.points;

    // Award points + dating energy + level (atomic SQL update — no read-modify-write race)
    await tx
      .update(userProgressTable)
      .set({
        totalPoints: sql`${userProgressTable.totalPoints} + ${hunt.points}`,
        datingEnergyScore: sql`LEAST(100, ${userProgressTable.datingEnergyScore} + ${Math.floor(hunt.points / 4)})`,
        level: sql`((${userProgressTable.totalPoints} + ${hunt.points}) / 100) + 1`,
      })
      .where(eq(userProgressTable.userId, userId));

    // Award badge
    if (hunt.badgeId) {
      const [badge] = await tx.select().from(badgesTable).where(eq(badgesTable.id, hunt.badgeId));
      if (badge) {
        badgeAwarded = badge;
        await tx
          .insert(userBadgesTable)
          .values({ userId, badgeId: badge.id })
          .onConflictDoNothing();
      }
    }
  });

  if (!alreadyCompleted) {
    trackEvent(userId, "hunt_completed", {
      huntId: params.data.id,
      city: hunt.city,
      theme: hunt.theme,
      points: hunt.points,
    });
  }

  const detail = await loadHuntDetail(params.data.id, req.user.id);

  res.json(
    CompleteHuntResponse.parse({
      hunt: detail,
      pointsAwarded,
      voiceLine: hunt.saphiraVoiceLine,
      alreadyCompleted,
      badge: serializeBadge(badgeAwarded),
    }),
  );
});

router.get("/badges", async (req, res): Promise<void> => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  const rows = await db
    .select({ ub: userBadgesTable, badge: badgesTable })
    .from(userBadgesTable)
    .leftJoin(badgesTable, eq(badgesTable.id, userBadgesTable.badgeId))
    .where(eq(userBadgesTable.userId, req.user.id));

  const out = rows
    .filter((r) => r.badge)
    .map((r) => ({
      id: r.ub.id,
      badgeId: r.ub.badgeId,
      awardedAt: r.ub.awardedAt instanceof Date ? r.ub.awardedAt.toISOString() : r.ub.awardedAt,
      badge: serializeBadge(r.badge!),
    }));

  res.json(ListUserBadgesResponse.parse(out));
});

export default router;
