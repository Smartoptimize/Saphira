import { afterEach, beforeAll, describe, expect, it } from "vitest";
import request from "supertest";
import { eq } from "drizzle-orm";
import app from "../src/app";
import {
  db,
  challengesTable,
  userProgressTable,
} from "@workspace/db";
import { authedUser, cleanupAll } from "./helpers";

let challengeId: number;
let challengePoints: number;

beforeAll(async () => {
  const all = await db.select().from(challengesTable).where(eq(challengesTable.active, true));
  if (all.length === 0) throw new Error("No seeded challenges available");
  challengeId = all[0].id;
  challengePoints = all[0].points;
});

describe("challenge completion math", () => {
  afterEach(async () => cleanupAll());

  it("lists active challenges (public)", async () => {
    const res = await request(app).get("/api/challenges");
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
    expect(res.body.length).toBeGreaterThan(0);
  });

  it("awards points, score, streak, and recomputes level", async () => {
    const { user, cookie } = await authedUser();

    // Trigger /progress so the user_progress row exists.
    await request(app).get("/api/progress").set("Cookie", cookie);

    // Seed initial state we can reason about.
    await db
      .update(userProgressTable)
      .set({ totalPoints: 50, datingEnergyScore: 10, streak: 2, level: 1 })
      .where(eq(userProgressTable.userId, user.id));

    const res = await request(app)
      .post(`/api/user-challenges/${challengeId}/complete`)
      .set("Cookie", cookie)
      .send({ notes: "felt great" });

    expect(res.status).toBe(200);
    expect(res.body.challenge.id).toBe(challengeId);
    expect(res.body.notes).toBe("felt great");

    const [progress] = await db
      .select()
      .from(userProgressTable)
      .where(eq(userProgressTable.userId, user.id));

    expect(progress.totalPoints).toBe(50 + challengePoints);
    expect(progress.streak).toBe(3);
    expect(progress.datingEnergyScore).toBe(Math.min(100, 10 + Math.floor(challengePoints / 2)));
    expect(progress.level).toBe(Math.floor((50 + challengePoints) / 100) + 1);
  });

  it("is idempotent: completing twice does not double-count", async () => {
    const { user, cookie } = await authedUser();

    await request(app).get("/api/progress").set("Cookie", cookie);
    await db
      .update(userProgressTable)
      .set({ totalPoints: 0, datingEnergyScore: 0, streak: 0, level: 1 })
      .where(eq(userProgressTable.userId, user.id));

    const first = await request(app)
      .post(`/api/user-challenges/${challengeId}/complete`)
      .set("Cookie", cookie)
      .send({});
    expect(first.status).toBe(200);

    const second = await request(app)
      .post(`/api/user-challenges/${challengeId}/complete`)
      .set("Cookie", cookie)
      .send({});
    expect(second.status).toBe(200);

    const [progress] = await db
      .select()
      .from(userProgressTable)
      .where(eq(userProgressTable.userId, user.id));
    expect(progress.totalPoints).toBe(challengePoints);
    expect(progress.streak).toBe(1);
  });
});
