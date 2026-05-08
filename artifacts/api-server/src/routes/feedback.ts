import { Router, type IRouter } from "express";
import { desc, eq } from "drizzle-orm";
import { db, feedbackTable, usersTable } from "@workspace/db";
import { SubmitFeedbackBody } from "@workspace/api-zod";

const router: IRouter = Router();

router.post("/feedback", async (req, res): Promise<void> => {
  const parsed = SubmitFeedbackBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const userId = req.isAuthenticated() ? req.user!.id : null;
  const [row] = await db.insert(feedbackTable).values({
    userId,
    rating: parsed.data.rating ?? null,
    message: parsed.data.message.trim(),
    wouldPay: parsed.data.wouldPay ?? null,
    page: parsed.data.page ?? null,
  }).returning();
  res.status(201).json({
    id: row.id,
    createdAt: row.createdAt instanceof Date ? row.createdAt.toISOString() : row.createdAt,
  });
});

router.get("/admin/feedback", async (req, res): Promise<void> => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  const [u] = await db.select({ isAdmin: usersTable.isAdmin }).from(usersTable).where(eq(usersTable.id, req.user!.id));
  if (!u?.isAdmin) {
    res.status(403).json({ error: "Forbidden" });
    return;
  }
  const rows = await db.select().from(feedbackTable).orderBy(desc(feedbackTable.createdAt)).limit(500);
  res.json(rows.map(r => ({
    id: r.id,
    userId: r.userId,
    rating: r.rating,
    message: r.message,
    wouldPay: r.wouldPay,
    page: r.page,
    createdAt: r.createdAt instanceof Date ? r.createdAt.toISOString() : r.createdAt,
  })));
});

export default router;
