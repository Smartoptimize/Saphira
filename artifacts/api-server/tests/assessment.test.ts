import { afterEach, describe, expect, it } from "vitest";
import request from "supertest";
import { eq } from "drizzle-orm";
import app from "../src/app";
import { db, usersTable } from "@workspace/db";
import { authedUser, cleanupAll } from "./helpers";

describe("POST /users/archetype-assessment", () => {
  afterEach(async () => cleanupAll());

  it("requires authentication", async () => {
    const res = await request(app)
      .post("/api/users/archetype-assessment")
      .send({ answers: [1, 1, 1, 1, 1] });
    expect(res.status).toBe(401);
  });

  it("assigns the archetype matching the most-frequent answer", async () => {
    const { user, cookie } = await authedUser();

    // 3 votes for archetype 3, 1 each for 1 and 2
    const res = await request(app)
      .post("/api/users/archetype-assessment")
      .set("Cookie", cookie)
      .send({ answers: [3, 3, 3, 1, 2] });

    expect(res.status).toBe(200);
    expect(res.body.archetype.id).toBe(3);
    expect(res.body.user.archetypeId).toBe(3);

    const [stored] = await db
      .select()
      .from(usersTable)
      .where(eq(usersTable.id, user.id));
    expect(stored.archetypeId).toBe(3);
  });

  it("rejects malformed payloads", async () => {
    const { cookie } = await authedUser();
    const res = await request(app)
      .post("/api/users/archetype-assessment")
      .set("Cookie", cookie)
      .send({ answers: "nope" });
    expect(res.status).toBe(400);
  });
});
