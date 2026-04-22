import { Router, type IRouter } from "express";
import { db, coachReportsTable } from "@workspace/db";
import { reportLimiter } from "../middlewares/rateLimits";

const router: IRouter = Router();

router.post("/reports/coach", reportLimiter, async (req, res): Promise<void> => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  const reason = String(req.body?.reason || "").trim();
  const details = req.body?.details ? String(req.body.details).slice(0, 2000) : null;
  const conversationIdRaw = req.body?.conversationId;
  const conversationId = typeof conversationIdRaw === "number" ? conversationIdRaw : null;

  if (!reason) {
    res.status(400).json({ error: "A reason is required." });
    return;
  }
  if (reason.length > 200) {
    res.status(400).json({ error: "Reason is too long." });
    return;
  }

  const [row] = await db.insert(coachReportsTable).values({
    userId: req.user.id,
    conversationId,
    reason,
    details,
  }).returning();

  console.log(`[Report] new coach report id=${row.id} user=${req.user.id} convo=${conversationId} reason="${reason}"`);

  res.status(201).json({ id: row.id, status: row.status });
});

export default router;
