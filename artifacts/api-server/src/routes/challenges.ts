import { Router, type IRouter } from "express";
import { eq, and } from "drizzle-orm";
import { db, challengesTable, userChallengesTable, userProgressTable } from "@workspace/db";
import { trackEvent } from "../lib/analytics";
import {
  ListChallengesResponse,
  GetChallengeParams,
  GetChallengeResponse,
  ListUserChallengesResponse,
  CompleteChallengeParams,
  CompleteChallengeBody,
  CompleteChallengeResponse,
} from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/challenges", async (_req, res): Promise<void> => {
  const challenges = await db.select().from(challengesTable).where(eq(challengesTable.active, true));
  res.json(ListChallengesResponse.parse(challenges));
});

router.get("/challenges/:id", async (req, res): Promise<void> => {
  const params = GetChallengeParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [challenge] = await db.select().from(challengesTable).where(eq(challengesTable.id, params.data.id));
  if (!challenge) {
    res.status(404).json({ error: "Challenge not found" });
    return;
  }

  res.json(GetChallengeResponse.parse(challenge));
});

router.get("/user-challenges", async (req, res): Promise<void> => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  const userChallenges = await db.select().from(userChallengesTable).where(eq(userChallengesTable.userId, req.user.id));

  const result = [];
  for (const uc of userChallenges) {
    const [challenge] = await db.select().from(challengesTable).where(eq(challengesTable.id, uc.challengeId));
    result.push({ ...uc, challenge });
  }

  res.json(ListUserChallengesResponse.parse(result));
});

router.post("/user-challenges/:challengeId/complete", async (req, res): Promise<void> => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  const params = CompleteChallengeParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const body = CompleteChallengeBody.safeParse(req.body ?? {});

  const [challenge] = await db.select().from(challengesTable).where(eq(challengesTable.id, params.data.challengeId));
  if (!challenge) {
    res.status(404).json({ error: "Challenge not found" });
    return;
  }

  const [existing] = await db.select().from(userChallengesTable).where(
    and(eq(userChallengesTable.userId, req.user.id), eq(userChallengesTable.challengeId, params.data.challengeId))
  );

  if (existing) {
    res.json(
      CompleteChallengeResponse.parse({
        ...existing,
        completedAt: existing.completedAt instanceof Date ? existing.completedAt.toISOString() : existing.completedAt,
        challenge,
      }),
    );
    return;
  }

  const [userChallenge] = await db.insert(userChallengesTable).values({
    userId: req.user.id,
    challengeId: params.data.challengeId,
    status: "completed",
    notes: body.success ? body.data.notes : null,
  }).returning();

  trackEvent(req.user.id, "challenge_completed", {
    challengeId: params.data.challengeId,
    points: challenge.points,
    category: challenge.category,
  });

  const [progress] = await db.select().from(userProgressTable).where(eq(userProgressTable.userId, req.user.id));
  if (progress) {
    await db.update(userProgressTable).set({
      totalPoints: progress.totalPoints + challenge.points,
      datingEnergyScore: Math.min(100, progress.datingEnergyScore + Math.floor(challenge.points / 2)),
      streak: progress.streak + 1,
      level: Math.floor((progress.totalPoints + challenge.points) / 100) + 1,
    }).where(eq(userProgressTable.userId, req.user.id));
  }

  res.json(
    CompleteChallengeResponse.parse({
      ...userChallenge,
      completedAt: userChallenge.completedAt instanceof Date ? userChallenge.completedAt.toISOString() : userChallenge.completedAt,
      challenge,
    }),
  );
});

export default router;
