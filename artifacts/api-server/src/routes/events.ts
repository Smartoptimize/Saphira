import { Router, type IRouter } from "express";
import { eq, and, gte, asc } from "drizzle-orm";
import { db, eventsTable, eventSuggestionsTable } from "@workspace/db";
import {
  ListEventsQueryParams,
  ListEventsResponse,
  GetEventParams,
  GetEventResponse,
  LogEventAttendanceParams,
  LogEventAttendanceResponse,
  CreateEventSuggestionBody,
} from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/events", async (req, res): Promise<void> => {
  const params = ListEventsQueryParams.safeParse(req.query);
  const city = params.success ? params.data.city : undefined;

  const now = new Date();
  const conditions = [eq(eventsTable.active, true), gte(eventsTable.date, now)];
  if (city) {
    conditions.push(eq(eventsTable.city, city));
  }

  const events = await db
    .select()
    .from(eventsTable)
    .where(and(...conditions))
    .orderBy(asc(eventsTable.date));

  res.json(ListEventsResponse.parse(events.map(serializeEvent)));
});

router.get("/events/:id", async (req, res): Promise<void> => {
  const params = GetEventParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [event] = await db.select().from(eventsTable).where(eq(eventsTable.id, params.data.id));
  if (!event || !event.active) {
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

  res.json(LogEventAttendanceResponse.parse({ message: "Attendance logged" }));
});

router.post("/event-suggestions", async (req, res): Promise<void> => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  const parsed = CreateEventSuggestionBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [suggestion] = await db
    .insert(eventSuggestionsTable)
    .values({
      userId: req.user.id,
      title: parsed.data.title,
      description: parsed.data.description,
      city: parsed.data.city,
      venue: parsed.data.venue ?? null,
      date: parsed.data.date ? new Date(parsed.data.date) : null,
      category: parsed.data.category ?? null,
    })
    .returning();

  res.status(201).json(serializeSuggestion(suggestion));
});

export function serializeEvent(event: typeof eventsTable.$inferSelect) {
  return {
    ...event,
    date: event.date instanceof Date ? event.date.toISOString() : event.date,
  };
}

export function serializeSuggestion(s: typeof eventSuggestionsTable.$inferSelect & { userName?: string | null }) {
  return {
    id: s.id,
    userId: s.userId,
    userName: s.userName ?? null,
    title: s.title,
    description: s.description,
    city: s.city,
    venue: s.venue ?? null,
    date: s.date instanceof Date ? s.date.toISOString() : (s.date ?? null),
    category: s.category ?? null,
    status: s.status,
    reviewedAt: s.reviewedAt instanceof Date ? s.reviewedAt.toISOString() : (s.reviewedAt ?? null),
    createdAt: s.createdAt instanceof Date ? s.createdAt.toISOString() : s.createdAt,
  };
}

export default router;
