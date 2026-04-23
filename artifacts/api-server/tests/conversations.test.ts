import { afterEach, describe, expect, it } from "vitest";
import request from "supertest";
import { eq } from "drizzle-orm";
import app from "../src/app";
import { db, messagesTable } from "@workspace/db";
import { authedUser, cleanupAll } from "./helpers";

describe("conversations", () => {
  afterEach(async () => cleanupAll());

  it("creates a conversation and appends a streamed message", async () => {
    const { cookie } = await authedUser();

    const created = await request(app)
      .post("/api/openai/conversations")
      .set("Cookie", cookie)
      .send({ title: "First Date Prep", mode: "prep" });
    expect(created.status).toBe(201);
    const convoId = created.body.id;
    expect(typeof convoId).toBe("number");

    const send = await request(app)
      .post(`/api/openai/conversations/${convoId}/messages`)
      .set("Cookie", cookie)
      .send({ content: "I'm nervous about Friday." });
    expect(send.status).toBe(200);
    expect(send.text).toContain("data:");
    expect(send.text).toContain("Hi ");
    expect(send.text).toContain("there!");

    const stored = await db
      .select()
      .from(messagesTable)
      .where(eq(messagesTable.conversationId, convoId));
    // user message + assistant reply (concatenated stream)
    expect(stored.map((m) => m.role)).toEqual(["user", "assistant"]);
    expect(stored[0].content).toBe("I'm nervous about Friday.");
    expect(stored[1].content).toBe("Hi there!");
  });

  it("rejects access to another user's conversation", async () => {
    const owner = await authedUser();
    const intruder = await authedUser();

    const created = await request(app)
      .post("/api/openai/conversations")
      .set("Cookie", owner.cookie)
      .send({ title: "Mine", mode: "prep" });
    const convoId = created.body.id;

    const stolen = await request(app)
      .get(`/api/openai/conversations/${convoId}`)
      .set("Cookie", intruder.cookie);
    expect(stolen.status).toBe(403);
  });
});
