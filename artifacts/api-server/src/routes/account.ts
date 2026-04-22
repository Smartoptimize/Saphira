import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import {
  db,
  usersTable,
  userProgressTable,
  userChallengesTable,
  conversationsTable,
  messagesTable,
  featureInterestTable,
  coachReportsTable,
} from "@workspace/db";
import { accountLimiter } from "../middlewares/rateLimits";
import { trackEvent } from "../lib/analytics";
import { deleteSession, SESSION_COOKIE, getSessionId } from "../lib/auth";

const router: IRouter = Router();

router.get("/account/export", accountLimiter, async (req, res): Promise<void> => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  const userId = req.user.id;

  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, userId));
  const progress = await db.select().from(userProgressTable).where(eq(userProgressTable.userId, userId));
  const challenges = await db.select().from(userChallengesTable).where(eq(userChallengesTable.userId, userId));
  const conversations = await db.select().from(conversationsTable).where(eq(conversationsTable.userId, userId));
  const conversationIds = conversations.map((c) => c.id);
  let messages: unknown[] = [];
  if (conversationIds.length > 0) {
    const all = await db.select().from(messagesTable);
    messages = all.filter((m) => conversationIds.includes(m.conversationId));
  }
  const featureInterest = await db.select().from(featureInterestTable).where(eq(featureInterestTable.userId, userId));
  const reports = await db.select().from(coachReportsTable).where(eq(coachReportsTable.userId, userId));

  const payload = {
    exportedAt: new Date().toISOString(),
    user,
    progress,
    challenges,
    conversations,
    messages,
    featureInterest,
    reports,
  };

  res.setHeader("Content-Type", "application/json");
  res.setHeader("Content-Disposition", `attachment; filename="saphira-export-${userId}.json"`);
  res.send(JSON.stringify(payload, null, 2));
});

router.post("/account/delete", accountLimiter, async (req, res): Promise<void> => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  const userId = req.user.id;
  const confirmation = (req.body?.confirmation as string | undefined) || "";
  if (confirmation.trim().toUpperCase() !== "DELETE") {
    res.status(400).json({ error: "Type DELETE to confirm account removal." });
    return;
  }

  // Cascade delete user-owned data.
  const conversations = await db.select().from(conversationsTable).where(eq(conversationsTable.userId, userId));
  for (const conv of conversations) {
    await db.delete(messagesTable).where(eq(messagesTable.conversationId, conv.id));
  }
  await db.delete(conversationsTable).where(eq(conversationsTable.userId, userId));
  await db.delete(userChallengesTable).where(eq(userChallengesTable.userId, userId));
  await db.delete(userProgressTable).where(eq(userProgressTable.userId, userId));
  await db.delete(featureInterestTable).where(eq(featureInterestTable.userId, userId));
  await db.delete(coachReportsTable).where(eq(coachReportsTable.userId, userId));

  // IMPORTANT: only delete THIS user's session, never all sessions globally.
  const sid = getSessionId(req);
  if (sid) {
    await deleteSession(sid);
  }
  await db.delete(usersTable).where(eq(usersTable.id, userId));

  trackEvent(userId, "account_deleted", {});

  res.clearCookie(SESSION_COOKIE, { path: "/" });
  res.json({ deleted: true });
});

export default router;
