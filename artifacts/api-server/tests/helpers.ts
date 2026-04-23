import crypto from "crypto";
import { eq, inArray } from "drizzle-orm";
import {
  db,
  usersTable,
  sessionsTable,
  userProgressTable,
  userChallengesTable,
  conversationsTable,
  messagesTable,
  featureInterestTable,
  coachReportsTable,
} from "@workspace/db";

export interface TestUserOpts {
  name?: string;
  city?: string;
  isAdmin?: boolean;
  archetypeId?: number | null;
  onboardingComplete?: boolean;
  ageVerified?: boolean;
}

const createdUserIds = new Set<string>();
const createdSids = new Set<string>();

export async function createUser(opts: TestUserOpts = {}) {
  const id = `test-${crypto.randomBytes(8).toString("hex")}`;
  const [user] = await db
    .insert(usersTable)
    .values({
      id,
      email: `${id}@test.local`,
      name: opts.name ?? "Test User",
      city: opts.city ?? "Brooklyn",
      isAdmin: opts.isAdmin ?? false,
      archetypeId: opts.archetypeId ?? null,
      onboardingComplete: opts.onboardingComplete ?? true,
      ageVerified: opts.ageVerified ?? true,
    })
    .returning();
  createdUserIds.add(user.id);
  return user;
}

export async function createSessionFor(user: { id: string; email: string | null }) {
  const sid = crypto.randomBytes(16).toString("hex");
  await db.insert(sessionsTable).values({
    sid,
    sess: {
      user: {
        id: user.id,
        email: user.email,
        firstName: null,
        lastName: null,
        profileImageUrl: null,
      },
      access_token: "test-access",
      expires_at: Math.floor(Date.now() / 1000) + 60 * 60,
    },
    expire: new Date(Date.now() + 1000 * 60 * 60 * 24),
  });
  createdSids.add(sid);
  return sid;
}

export function authCookie(sid: string) {
  return `sid=${sid}`;
}

export async function authedUser(opts: TestUserOpts = {}) {
  const user = await createUser(opts);
  const sid = await createSessionFor(user);
  return { user, sid, cookie: authCookie(sid) };
}

export async function cleanupAll() {
  if (createdUserIds.size > 0) {
    const ids = Array.from(createdUserIds);
    // Conversations and messages cascade through messagesTable.references
    const convos = await db
      .select({ id: conversationsTable.id })
      .from(conversationsTable)
      .where(inArray(conversationsTable.userId, ids));
    if (convos.length > 0) {
      await db
        .delete(messagesTable)
        .where(inArray(messagesTable.conversationId, convos.map((c) => c.id)));
    }
    await db.delete(conversationsTable).where(inArray(conversationsTable.userId, ids));
    await db.delete(userChallengesTable).where(inArray(userChallengesTable.userId, ids));
    await db.delete(userProgressTable).where(inArray(userProgressTable.userId, ids));
    await db.delete(featureInterestTable).where(inArray(featureInterestTable.userId, ids));
    await db.delete(coachReportsTable).where(inArray(coachReportsTable.userId, ids));
    for (const id of ids) {
      await db.delete(usersTable).where(eq(usersTable.id, id));
    }
    createdUserIds.clear();
  }
  if (createdSids.size > 0) {
    await db
      .delete(sessionsTable)
      .where(inArray(sessionsTable.sid, Array.from(createdSids)));
    createdSids.clear();
  }
}

export function trackUserId(id: string) {
  createdUserIds.add(id);
}
