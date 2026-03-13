import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, usersTable, userProgressTable, archetypesTable } from "@workspace/db";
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

  res.json(GetCurrentUserResponse.parse({
    id: 0,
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
    createdAt: user.createdAt,
  }));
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

  res.json(UpdateCurrentUserResponse.parse({
    id: 0,
    authId: updated.id,
    name: updated.name,
    email: updated.email,
    city: updated.city,
    ageVerified: updated.ageVerified,
    preferredVoice: updated.preferredVoice,
    goal: updated.goal,
    confidenceLevel: updated.confidenceLevel,
    primaryStruggle: updated.primaryStruggle,
    archetypeId: updated.archetypeId ?? null,
    onboardingComplete: updated.onboardingComplete,
    isAdmin: updated.isAdmin,
    profileImageUrl: updated.profileImageUrl,
    createdAt: updated.createdAt,
  }));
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

  res.json(CompleteOnboardingResponse.parse({
    id: 0,
    authId: updated.id,
    name: updated.name,
    email: updated.email,
    city: updated.city,
    ageVerified: updated.ageVerified,
    preferredVoice: updated.preferredVoice,
    goal: updated.goal,
    confidenceLevel: updated.confidenceLevel,
    primaryStruggle: updated.primaryStruggle,
    archetypeId: updated.archetypeId ?? null,
    onboardingComplete: updated.onboardingComplete,
    isAdmin: updated.isAdmin,
    profileImageUrl: updated.profileImageUrl,
    createdAt: updated.createdAt,
  }));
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

  res.json(SubmitArchetypeAssessmentResponse.parse({
    archetype,
    user: {
      id: 0,
      authId: updated.id,
      name: updated.name,
      email: updated.email,
      city: updated.city,
      ageVerified: updated.ageVerified,
      preferredVoice: updated.preferredVoice,
      goal: updated.goal,
      confidenceLevel: updated.confidenceLevel,
      primaryStruggle: updated.primaryStruggle,
      archetypeId: updated.archetypeId ?? null,
      onboardingComplete: updated.onboardingComplete,
      isAdmin: updated.isAdmin,
      profileImageUrl: updated.profileImageUrl,
      createdAt: updated.createdAt,
    },
  }));
});

export default router;
