import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, usersTable, userProgressTable, archetypesTable } from "@workspace/db";
import { trackEvent } from "../lib/analytics";
import {
  GetCurrentUserResponse,
  UpdateCurrentUserBody,
  UpdateCurrentUserResponse,
  CompleteOnboardingBody,
  CompleteOnboardingResponse,
  SubmitArchetypeAssessmentBody,
  SubmitArchetypeAssessmentResponse,
} from "@workspace/api-zod";

const router: IRouter = Router();

function userToProfile(user: typeof usersTable.$inferSelect) {
  return {
    authId: user.id,
    name: user.name,
    email: user.email,
    city: user.city,
    ageVerified: user.ageVerified,
    preferredVoice: user.preferredVoice,
    goal: user.goal,
    confidenceLevel: user.confidenceLevel,
    primaryStruggle: user.primaryStruggle,
    archetypeId: user.archetypeId ?? null,
    onboardingComplete: user.onboardingComplete,
    isAdmin: user.isAdmin,
    profileImageUrl: user.profileImageUrl,
    leaderboardOptOut: user.leaderboardOptOut,
    createdAt: user.createdAt instanceof Date ? user.createdAt.toISOString() : user.createdAt,
  };
}

router.get("/users/me", async (req, res): Promise<void> => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, req.user.id));
  if (!user) {
    res.status(404).json({ error: "User not found" });
    return;
  }

  res.json(GetCurrentUserResponse.parse(userToProfile(user)));
});

router.patch("/users/me", async (req, res): Promise<void> => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  const parsed = UpdateCurrentUserBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [updated] = await db.update(usersTable).set(parsed.data).where(eq(usersTable.id, req.user.id)).returning();
  if (!updated) {
    res.status(404).json({ error: "User not found" });
    return;
  }

  res.json(UpdateCurrentUserResponse.parse(userToProfile(updated)));
});

router.post("/users/onboarding", async (req, res): Promise<void> => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  const parsed = CompleteOnboardingBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  if (!parsed.data.ageVerified) {
    res.status(400).json({ error: "You must be 18 or older to use Saphira." });
    return;
  }

  const [updated] = await db.update(usersTable).set({
    name: parsed.data.name,
    ageVerified: parsed.data.ageVerified,
    city: parsed.data.city,
    goal: parsed.data.goal,
    preferredVoice: parsed.data.preferredVoice,
    confidenceLevel: parsed.data.confidenceLevel,
    primaryStruggle: parsed.data.primaryStruggle,
    onboardingComplete: true,
  }).where(eq(usersTable.id, req.user.id)).returning();

  if (!updated) {
    res.status(404).json({ error: "User not found" });
    return;
  }

  const [progress] = await db.select().from(userProgressTable).where(eq(userProgressTable.userId, req.user.id));
  if (!progress) {
    await db.insert(userProgressTable).values({
      userId: req.user.id,
      datingEnergyScore: 0,
      streak: 0,
      level: 1,
      totalPoints: 0,
    });
  }

  trackEvent(req.user.id, "onboarding_completed", { city: parsed.data.city, goal: parsed.data.goal });

  res.json(CompleteOnboardingResponse.parse(userToProfile(updated)));
});

router.post("/users/archetype-assessment", async (req, res): Promise<void> => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  const parsed = SubmitArchetypeAssessmentBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const answers = parsed.data.answers;
  const counts = [0, 0, 0, 0, 0];
  for (const a of answers) {
    if (a >= 1 && a <= 5) counts[a - 1]++;
  }
  const archetypeId = counts.indexOf(Math.max(...counts)) + 1;

  const [updated] = await db.update(usersTable).set({ archetypeId }).where(eq(usersTable.id, req.user.id)).returning();

  const [archetype] = await db.select().from(archetypesTable).where(eq(archetypesTable.id, archetypeId));

  trackEvent(req.user.id, "archetype_assigned", { archetypeId, archetypeName: archetype?.name });

  res.json(SubmitArchetypeAssessmentResponse.parse({
    archetype,
    user: userToProfile(updated),
  }));
});

export default router;
