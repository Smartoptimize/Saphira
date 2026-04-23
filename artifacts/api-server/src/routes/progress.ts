import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, userProgressTable } from "@workspace/db";
import { GetUserProgressResponse } from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/progress", async (req, res): Promise<void> => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  let [progress] = await db.select().from(userProgressTable).where(eq(userProgressTable.userId, req.user.id));
  if (!progress) {
    [progress] = await db.insert(userProgressTable).values({
      userId: req.user.id,
      datingEnergyScore: 0,
      streak: 0,
      level: 1,
      totalPoints: 0,
    }).returning();
  }

  res.json(
    GetUserProgressResponse.parse({
      ...progress,
      updatedAt: progress.updatedAt instanceof Date ? progress.updatedAt.toISOString() : progress.updatedAt,
    }),
  );
});

export default router;
