import { Router, type IRouter } from "express";
import { db, featureInterestTable } from "@workspace/db";
import { RegisterFeatureInterestBody } from "@workspace/api-zod";
import { featureInterestLimiter } from "../middlewares/rateLimits";

const router: IRouter = Router();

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
  });

  res.status(201).json({ message: "Interest registered" });
});

export default router;
