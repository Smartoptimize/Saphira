import { afterEach, beforeEach, describe, expect, it } from "vitest";
import request from "supertest";
import { eq, inArray } from "drizzle-orm";
import app from "../src/app";
import { db, eventsTable } from "@workspace/db";

const TEST_KEY_PREFIX = "test-event-";
const seededIds: number[] = [];

async function seedEvent(values: {
  title: string;
  city: string;
  daysAhead?: number;
  active?: boolean;
}) {
  const date = new Date(Date.now() + (values.daysAhead ?? 7) * 24 * 60 * 60 * 1000);
  const [row] = await db
    .insert(eventsTable)
    .values({
      sourceKey: `${TEST_KEY_PREFIX}${Math.random().toString(36).slice(2)}`,
      title: values.title,
      description: "Integration test event",
      city: values.city,
      date,
      category: "Social",
      points: 10,
      active: values.active ?? true,
    })
    .returning();
  seededIds.push(row.id);
  return row;
}

afterEach(async () => {
  if (seededIds.length > 0) {
    await db.delete(eventsTable).where(inArray(eventsTable.id, seededIds));
    seededIds.length = 0;
  }
});

describe("GET /api/events", () => {
  it("returns active future events", async () => {
    const seeded = await seedEvent({ title: "Brooklyn Mixer", city: "Brooklyn" });
    const res = await request(app).get("/api/events");
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
    expect(res.body.find((e: { id: number }) => e.id === seeded.id)).toBeTruthy();
  });

  it("filters by city", async () => {
    const inCity = await seedEvent({ title: "LA Salsa Night", city: "Los Angeles" });
    const otherCity = await seedEvent({ title: "Berlin Pub Night", city: "Berlin" });

    const res = await request(app).get("/api/events?city=Los%20Angeles");
    expect(res.status).toBe(200);
    const ids = res.body.map((e: { id: number }) => e.id);
    expect(ids).toContain(inCity.id);
    expect(ids).not.toContain(otherCity.id);
  });

  it("excludes inactive events", async () => {
    const inactive = await seedEvent({ title: "Cancelled", city: "Brooklyn", active: false });
    const res = await request(app).get("/api/events");
    expect(res.status).toBe(200);
    const ids = res.body.map((e: { id: number }) => e.id);
    expect(ids).not.toContain(inactive.id);
  });

  it("excludes past events", async () => {
    // Insert directly so we can backdate; avoid Drizzle defaults
    const [past] = await db
      .insert(eventsTable)
      .values({
        sourceKey: `${TEST_KEY_PREFIX}past-${Math.random().toString(36).slice(2)}`,
        title: "Yesterday's Event",
        description: "in the past",
        city: "Brooklyn",
        date: new Date(Date.now() - 24 * 60 * 60 * 1000),
        category: "Social",
        points: 10,
        active: true,
      })
      .returning();
    seededIds.push(past.id);

    const res = await request(app).get("/api/events");
    expect(res.status).toBe(200);
    const ids = res.body.map((e: { id: number }) => e.id);
    expect(ids).not.toContain(past.id);
  });

  it("returns a single active event by id", async () => {
    const seeded = await seedEvent({ title: "Pickup Volleyball", city: "Brooklyn" });
    const res = await request(app).get(`/api/events/${seeded.id}`);
    expect(res.status).toBe(200);
    expect(res.body.id).toBe(seeded.id);
    expect(res.body.title).toBe("Pickup Volleyball");
    expect(typeof res.body.date).toBe("string");
  });

  it("returns 404 for an inactive event", async () => {
    const inactive = await seedEvent({ title: "Hidden", city: "Brooklyn", active: false });
    const res = await request(app).get(`/api/events/${inactive.id}`);
    expect(res.status).toBe(404);
  });
});
