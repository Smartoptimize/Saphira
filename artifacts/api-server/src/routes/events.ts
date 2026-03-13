import { Router, type IRouter } from "express";
import { eq, and } from "drizzle-orm";
import { db, eventsTable, userProgressTable } from "@workspace/db";
import { eventAttendanceTable } from "@workspace/db";
import {
  ListEventsQueryParams,
  ListEventsResponse,
  GetEventParams,
  GetEventResponse,
  LogEventAttendanceParams,
  LogEventAttendanceResponse,
} from "@workspace/api-zod";

const router: IRouter = Router();

function serializeEvent(event: typeof eventsTable.$inferSelect) {
  return {
    ...event,
    date: event.date instanceof Date ? event.date.toISOString() : event.date,
  };
}

router.get("/events", async (req, res): Promise<void> => {
  const query = ListEventsQueryParams.safeParse(req.query);

  let events;
  if (query.success && query.data.city) {
    events = await db.select().from(eventsTable).where(eq(eventsTable.city, query.data.city));
  } else {
    events = await db.select().from(eventsTable).where(eq(eventsTable.active, true));
  }

  res.json(ListEventsResponse.parse(events.map(serializeEvent)));
});

router.get("/events/:id", async (req, res): Promise<void> => {
  const params = GetEventParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [event] = await db.select().from(eventsTable).where(eq(eventsTable.id, params.data.id));
  if (!event) {
    res.status(404).json({ error: "Event not found" });
    return;
  }

  res.json(GetEventResponse.parse(serializeEvent(event)));
});

router.post("/events/:id/log", async (req, res): Promise<void> => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  const params = LogEventAttendanceParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [event] = await db.select().from(eventsTable).where(eq(eventsTable.id, params.data.id));
  if (!event) {
    res.status(404).json({ error: "Event not found" });
    return;
  }

  const [existing] = await db.select().from(eventAttendanceTable).where(
    and(eq(eventAttendanceTable.userId, req.user.id), eq(eventAttendanceTable.eventId, params.data.id))
  );

  if (existing) {
    res.json(LogEventAttendanceResponse.parse({ message: "Already logged attendance for this event" }));
    return;
  }

  await db.insert(eventAttendanceTable).values({
    userId: req.user.id,
    eventId: params.data.id,
  });

  const [progress] = await db.select().from(userProgressTable).where(eq(userProgressTable.userId, req.user.id));
  if (progress) {
    await db.update(userProgressTable).set({
      totalPoints: progress.totalPoints + event.points,
      datingEnergyScore: Math.min(100, progress.datingEnergyScore + Math.floor(event.points / 2)),
    }).where(eq(userProgressTable.userId, req.user.id));
  }

  res.json(LogEventAttendanceResponse.parse({ message: "Attendance logged successfully" }));
});

export default router;
