import { Router, type IRouter } from "express";
import healthRouter from "./health";
import authRouter from "./auth";
import usersRouter from "./users";
import archetypesRouter from "./archetypes";
import challengesRouter from "./challenges";
import eventsRouter from "./events";
import huntsRouter from "./hunts";
import progressRouter from "./progress";
import featureInterestRouter from "./featureInterest";
import openaiChatRouter from "./openaiChat";
import agoraRouter from "./agora";
import adminRouter from "./admin";
import accountRouter from "./account";
import reportsRouter from "./reports";
import leaderboardRouter from "./leaderboard";
import communityRouter from "./community";

const router: IRouter = Router();

router.use(healthRouter);
router.use(authRouter);
router.use(usersRouter);
router.use(archetypesRouter);
router.use(challengesRouter);
router.use(eventsRouter);
router.use(huntsRouter);
router.use(progressRouter);
router.use(featureInterestRouter);
router.use(openaiChatRouter);
router.use(agoraRouter);
router.use(adminRouter);
router.use(accountRouter);
router.use(reportsRouter);
router.use(leaderboardRouter);
router.use(communityRouter);

export default router;
