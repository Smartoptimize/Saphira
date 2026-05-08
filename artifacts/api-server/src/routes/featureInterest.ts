import { Router, type IRouter } from "express";
import { sql } from "drizzle-orm";
import { db, featureInterestTable } from "@workspace/db";
import { RegisterFeatureInterestBody } from "@workspace/api-zod";
import { featureInterestLimiter } from "../middlewares/rateLimits";

const router: IRouter = Router();

router.get("/feature-interest/summary", async (_req, res): Promise<void> => {
  const rows = await db.select({
    featureName: featureInterestTable.featureName,
    count: sql<number>`count(*)::int`,
  }).from(featureInterestTable).groupBy(featureInterestTable.featureName);
  res.json(rows.map(r => ({ featureName: r.featureName, count: r.count })));
});

router.post("/feature-interest", featureInterestLimiter, async (req, res): Promise<void> => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  const parsed = RegisterFeatureInterestBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  await db.insert(featureInterestTable).values({
    userId: req.user.id,
    featureName: parsed.data.featureName,
  }).onConflictDoNothing();

  res.status(201).json({ message: "Interest registered" });
});

export default router;
