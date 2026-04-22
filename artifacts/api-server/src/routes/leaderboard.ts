import { Router, type IRouter } from "express";
import { and, desc, eq, gte, sql, sum } from "drizzle-orm";
import {
  db,
  usersTable,
  userProgressTable,
  userChallengesTable,
  challengesTable,
  archetypesTable,
} from "@workspace/db";
import { GetLeaderboardQueryParams, GetLeaderboardResponse } from "@workspace/api-zod";

const router: IRouter = Router();

function startOfWeekUtc(): Date {
  const now = new Date();
  const day = now.getUTCDay();
  const daysSinceMonday = (day + 6) % 7;
  const monday = new Date(Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate() - daysSinceMonday,
    0, 0, 0, 0,
  ));
  return monday;
}

router.get("/leaderboard", async (req, res): Promise<void> => {
  const parsed = GetLeaderboardQueryParams.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const { scope, city, archetypeId, global, limit, offset } = parsed.data;
  const cap = Math.min(Math.max(limit, 1), 200);

  const currentUserId = req.isAuthenticated() ? req.user.id : null;

  const userFilters = [eq(usersTable.leaderboardOptOut, false), eq(usersTable.onboardingComplete, true)];
  if (!global && city) userFilters.push(eq(usersTable.city, city));
  if (archetypeId !== undefined) userFilters.push(eq(usersTable.archetypeId, archetypeId));

  if (scope === "weekly") {
    const since = startOfWeekUtc();
    const weeklyRows = await db
      .select({
        userId: userChallengesTable.userId,
        weeklyPoints: sum(challengesTable.points).as("weekly_points"),
      })
      .from(userChallengesTable)
      .innerJoin(challengesTable, eq(userChallengesTable.challengeId, challengesTable.id))
      .where(and(eq(userChallengesTable.status, "completed"), gte(userChallengesTable.completedAt, since)))
      .groupBy(userChallengesTable.userId);

    const weeklyMap = new Map<string, number>();
    for (const r of weeklyRows) weeklyMap.set(r.userId, Number(r.weeklyPoints ?? 0));

    if (weeklyMap.size === 0) {
      res.json(GetLeaderboardResponse.parse({ scope, entries: [], total: 0, self: undefined }));
      return;
    }

    const eligibleUsers = await db
      .select({
        id: usersTable.id,
        name: usersTable.name,
        city: usersTable.city,
        archetypeId: usersTable.archetypeId,
        profileImageUrl: usersTable.profileImageUrl,
      })
      .from(usersTable)
      .where(and(...userFilters));

    const progressRows = await db
      .select({ userId: userProgressTable.userId, streak: userProgressTable.streak, flagged: userProgressTable.flagged })
      .from(userProgressTable);
    const progressMap = new Map(progressRows.map((p) => [p.userId, p]));

    const archRows = await db.select({ id: archetypesTable.id, name: archetypesTable.name }).from(archetypesTable);
    const archMap = new Map(archRows.map((a) => [a.id, a.name]));

    const ranked = eligibleUsers
      .map((u) => {
        const prog = progressMap.get(u.id);
        return {
          userId: u.id,
          name: u.name,
          city: u.city,
          archetypeId: u.archetypeId,
          archetypeName: u.archetypeId ? archMap.get(u.archetypeId) ?? null : null,
          profileImageUrl: u.profileImageUrl,
          totalPoints: weeklyMap.get(u.id) ?? 0,
          streak: prog?.streak ?? 0,
          flagged: prog?.flagged ?? false,
        };
      })
      .filter((e) => e.totalPoints > 0 && !e.flagged)
      .sort((a, b) => b.totalPoints - a.totalPoints || a.userId.localeCompare(b.userId))
      .map((e, i) => ({ ...e, rank: i + 1 }));

    const total = ranked.length;
    const page = ranked.slice(offset, offset + cap).map((e) => ({
      ...e,
      isSelf: e.userId === currentUserId,
    }));

    let self: typeof page[number] | undefined;
    if (currentUserId) {
      const found = ranked.find((e) => e.userId === currentUserId);
      if (found && !page.some((p) => p.userId === currentUserId)) {
        self = { ...found, isSelf: true };
      }
    }

    res.json(GetLeaderboardResponse.parse({ scope, entries: page, total, self }));
    return;
  }

  // All-time scope
  const baseRows = await db
    .select({
      userId: usersTable.id,
      name: usersTable.name,
      city: usersTable.city,
      archetypeId: usersTable.archetypeId,
      profileImageUrl: usersTable.profileImageUrl,
      totalPoints: userProgressTable.totalPoints,
      streak: userProgressTable.streak,
      flagged: userProgressTable.flagged,
    })
    .from(userProgressTable)
    .innerJoin(usersTable, eq(usersTable.id, userProgressTable.userId))
    .where(and(...userFilters, eq(userProgressTable.flagged, false), sql`${userProgressTable.totalPoints} > 0`))
    .orderBy(desc(userProgressTable.totalPoints), usersTable.id);

  const archRows = await db.select({ id: archetypesTable.id, name: archetypesTable.name }).from(archetypesTable);
  const archMap = new Map(archRows.map((a) => [a.id, a.name]));

  const ranked = baseRows.map((r, i) => ({
    rank: i + 1,
    userId: r.userId,
    name: r.name,
    city: r.city,
    archetypeId: r.archetypeId,
    archetypeName: r.archetypeId ? archMap.get(r.archetypeId) ?? null : null,
    profileImageUrl: r.profileImageUrl,
    totalPoints: r.totalPoints,
    streak: r.streak,
    flagged: r.flagged,
  }));

  const total = ranked.length;
  const page = ranked.slice(offset, offset + cap).map((e) => ({ ...e, isSelf: e.userId === currentUserId }));

  let self: typeof page[number] | undefined;
  if (currentUserId) {
    const found = ranked.find((e) => e.userId === currentUserId);
    if (found && !page.some((p) => p.userId === currentUserId)) {
      self = { ...found, isSelf: true };
    }
  }

  res.json(GetLeaderboardResponse.parse({ scope, entries: page, total, self }));
});

export default router;
