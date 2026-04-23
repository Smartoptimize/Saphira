import { afterEach, describe, expect, it } from "vitest";
import request from "supertest";
import { eq } from "drizzle-orm";
import app from "../src/app";
import {
  db,
  usersTable,
  userProgressTable,
  conversationsTable,
  messagesTable,
} from "@workspace/db";
import { authedUser, cleanupAll } from "./helpers";

describe("account deletion cascade", () => {
  afterEach(async () => cleanupAll());

  it("requires DELETE confirmation text", async () => {
    const { cookie } = await authedUser();
    const res = await request(app)
      .post("/api/account/delete")
      .set("Cookie", cookie)
      .send({ confirmation: "nope" });
    expect(res.status).toBe(400);
  });

  it("removes the user, progress, conversations and messages", async () => {
    const { user, cookie } = await authedUser();

    // Seed some related data
    await request(app).get("/api/progress").set("Cookie", cookie);
    const convo = await request(app)
      .post("/api/openai/conversations")
      .set("Cookie", cookie)
      .send({ title: "to-delete", mode: "prep" });
    const convoId = convo.body.id;

    const del = await request(app)
      .post("/api/account/delete")
      .set("Cookie", cookie)
      .send({ confirmation: "DELETE" });
    expect(del.status).toBe(200);
    expect(del.body).toEqual({ deleted: true });

    const u = await db.select().from(usersTable).where(eq(usersTable.id, user.id));
    const p = await db
      .select()
      .from(userProgressTable)
      .where(eq(userProgressTable.userId, user.id));
    const c = await db
      .select()
      .from(conversationsTable)
      .where(eq(conversationsTable.userId, user.id));
    const m = await db
      .select()
      .from(messagesTable)
      .where(eq(messagesTable.conversationId, convoId));
    expect(u).toHaveLength(0);
    expect(p).toHaveLength(0);
    expect(c).toHaveLength(0);
    expect(m).toHaveLength(0);
  });
});
