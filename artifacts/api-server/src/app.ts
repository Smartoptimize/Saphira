import express, { type Express } from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import { authMiddleware } from "./middlewares/authMiddleware";
import router from "./routes";
import { errorHandler, notFoundHandler, requestIdMiddleware } from "./middlewares/errorHandler";

const app: Express = express();

app.set("trust proxy", true);
app.use(requestIdMiddleware);
app.use(cors({ credentials: true, origin: true }));
app.use(cookieParser());
app.use(express.json({ limit: "50mb" }));
app.use(express.urlencoded({ extended: true }));
app.use(authMiddleware);

app.use("/api", router);
app.use("/api", notFoundHandler);
app.use(errorHandler);

export default app;
