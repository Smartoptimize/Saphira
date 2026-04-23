import { afterEach, describe, expect, it } from "vitest";
import request from "supertest";
import app from "../src/app";
import { authedUser, cleanupAll } from "./helpers";

describe("auth /users/me", () => {
  afterEach(async () => {
    await cleanupAll();
  });

  it("returns 401 when unauthenticated", async () => {
    const res = await request(app).get("/api/users/me");
    expect(res.status).toBe(401);
  });

  it("returns the current user when authenticated", async () => {
    const { user, cookie } = await authedUser({ name: "Aria" });
    const res = await request(app).get("/api/users/me").set("Cookie", cookie);
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      authId: user.id,
      name: "Aria",
      onboardingComplete: true,
    });
  });
});
