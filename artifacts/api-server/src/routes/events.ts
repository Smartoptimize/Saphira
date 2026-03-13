import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, eventsTable, usersTable } from "@workspace/db";
import {
  ListEventsQueryParams,
  ListEventsResponse,
  GetEventParams,
  GetEventResponse,
  LogEventAttendanceParams,
  LogEventAttendanceResponse,
} from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/events", async (req, res): Promise<void> => {
  const query = ListEventsQueryParams.safeParse(req.query);

  let events;
  if (query.success && query.data.city) {
    events = await db.select().from(eventsTable).where(eq(eventsTable.city, query.data.city));
  } else {
    events = await db.select().from(eventsTable).where(eq(eventsTable.active, true));
  }

  res.json(ListEventsResponse.parse(events));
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

  res.json(GetEventResponse.parse(event));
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

  res.json(LogEventAttendanceResponse.parse({ message: "Attendance logged successfully" }));
});

export default router;
