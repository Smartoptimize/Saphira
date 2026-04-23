import { afterEach, describe, expect, it } from "vitest";
import request from "supertest";
import app from "../src/app";
import { authedUser, cleanupAll } from "./helpers";

describe("admin guard", () => {
  afterEach(async () => cleanupAll());

  it("rejects unauthenticated callers with 401", async () => {
    const res = await request(app).get("/api/admin/stats");
    expect(res.status).toBe(401);
  });

  it("rejects non-admin users with 403", async () => {
    const { cookie } = await authedUser({ isAdmin: false });
    const res = await request(app).get("/api/admin/stats").set("Cookie", cookie);
    expect(res.status).toBe(403);
  });

  it("allows admins through", async () => {
    const { cookie } = await authedUser({ isAdmin: true });
    const res = await request(app).get("/api/admin/stats").set("Cookie", cookie);
    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty("totalUsers");
  });
});
