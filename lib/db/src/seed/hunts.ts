import { sql, eq } from "drizzle-orm";
import { db } from "../index";
import { huntsTable, huntStepsTable, badgesTable } from "../schema/hunts";
import { LAUNCH_CITIES } from "./events";

type StepTemplate = {
  title: string;
  description: string;
  hint?: string;
};

type HuntTemplate = {
  slug: string;
  title: string;
  description: string;
  theme: string;
  difficulty: "Easy" | "Medium" | "Hard";
  estimatedMinutes: number;
  points: number;
  badgeKey: string;
  saphiraVoiceLine: string;
  steps: StepTemplate[];
};

type BadgeSeed = {
  key: string;
  name: string;
  description: string;
  imageUrl?: string;
};

const BADGES: BadgeSeed[] = [
  {
    key: "coffee-shop-confidence",
    name: "Coffee Shop Confidence",
    description: "You turned a coffee run into a connection lab.",
    imageUrl: "https://picsum.photos/seed/saphira-badge-coffee/300/300",
  },
  {
    key: "bookstore-banter",
    name: "Bookstore Banter",
    description: "Sparked a real conversation between the shelves.",
    imageUrl: "https://picsum.photos/seed/saphira-badge-bookstore/300/300",
  },
  {
    key: "park-presence",
    name: "Park Presence",
    description: "Practiced calm, open energy out in the wild.",
    imageUrl: "https://picsum.photos/seed/saphira-badge-park/300/300",
  },
  {
    key: "market-mingler",
    name: "Market Mingler",
    description: "Made small talk feel like an art at the local market.",
    imageUrl: "https://picsum.photos/seed/saphira-badge-market/300/300",
  },
];

const HUNT_TEMPLATES: HuntTemplate[] = [
  {
    slug: "coffee-shop-confidence",
    title: "Coffee Shop Confidence",
    description: "A 4-step micro-mission at your favorite local coffee shop. Build the muscle of being warm, present, and effortlessly noticeable.",
    theme: "Coffee",
    difficulty: "Easy",
    estimatedMinutes: 45,
    points: 80,
    badgeKey: "coffee-shop-confidence",
    saphiraVoiceLine: "Look at you. You walked into a coffee shop and walked out a little more yourself. That is what real confidence looks like — soft, slow, and undeniable. Proud of you.",
    steps: [
      {
        title: "Order with eye contact and a smile",
        description: "Order your drink. Hold gentle eye contact with the barista the whole time. Add one warm comment — about their day, the weather, anything genuine.",
        hint: "Confidence is a body, not a script. Lower your shoulders, soften your jaw, breathe slow.",
      },
      {
        title: "Compliment one specific thing",
        description: "Notice something specific about another customer or the barista (an outfit detail, a book they're carrying, the playlist) and give a short, sincere compliment.",
        hint: "Specific beats generic. 'I love that bag' beats 'You look nice.'",
      },
      {
        title: "Sit, sip, and stay open",
        description: "Find a seat in the main room (not the corner). Put your phone down for at least 10 minutes. Make easy eye contact when someone glances over.",
        hint: "Open energy is a posture: chest forward, screen down, gaze available.",
      },
      {
        title: "Leave a small ripple",
        description: "Before leaving, say one warm goodbye to the staff by name. Optional: leave an extra tip with a sticky note that says 'thank you'.",
      },
    ],
  },
  {
    slug: "bookstore-banter",
    title: "Bookstore Banter",
    description: "Treat the bookstore like a slow-motion mixer. Three light, low-stakes ways to spark a real conversation between the shelves.",
    theme: "Bookstore",
    difficulty: "Easy",
    estimatedMinutes: 40,
    points: 80,
    badgeKey: "bookstore-banter",
    saphiraVoiceLine: "Bookstores are basically the cheat code for natural connection — and you just used it. That is the energy. Take this win with you everywhere.",
    steps: [
      {
        title: "Pick the section you secretly love",
        description: "Go to the section you actually love (not the one you'd flex). Spend at least 5 minutes browsing slowly, like you have nowhere else to be.",
        hint: "The vibe shift is real when you're genuinely interested.",
      },
      {
        title: "Ask one human for a recommendation",
        description: "Spot another browser in your section. Ask: 'I'm trying something new — what's one book in this section you'd put in my hands?'",
        hint: "People love being asked for their taste. It's the easiest opener that exists.",
      },
      {
        title: "Trade a recommendation back",
        description: "After they answer, give one back. Even if you only have one book to your name — share it. That's the trade that makes it a conversation, not a poll.",
      },
      {
        title: "Optional: walk and talk",
        description: "If it's flowing, suggest walking to the next section together. If not, smile, thank them by name (read their staff badge if they have one), and float on.",
      },
    ],
  },
  {
    slug: "park-presence",
    title: "Park Presence",
    description: "An outdoor reset for your nervous system and your social muscle. Five small reps to feel grounded, present, and people-magnetic.",
    theme: "Outdoors",
    difficulty: "Easy",
    estimatedMinutes: 60,
    points: 90,
    badgeKey: "park-presence",
    saphiraVoiceLine: "There is something different about you right now. Slower. Steadier. That park presence — bring that into every room from now on.",
    steps: [
      {
        title: "Walk with no podcast",
        description: "Walk for 10 minutes through the park with no audio in your ears. Notice five different sounds while you walk.",
        hint: "Confidence starts in the body, not the head.",
      },
      {
        title: "Sit and watch (5 minutes, no phone)",
        description: "Find a bench. Put your phone face down. Just watch people for five real minutes. Notice how others move, gesture, laugh.",
      },
      {
        title: "Say hi to a dog (and the human)",
        description: "Spot a dog. Ask the owner if you can say hi to them. Ask the dog's name. Ask one follow-up about the dog. That's it.",
        hint: "Dogs are the world's best icebreaker. This is allowed.",
      },
      {
        title: "Offer help once",
        description: "Find one tiny way to help a stranger. Take a couple's photo, give directions, hand back a dropped item. Quick, warm, no agenda.",
      },
      {
        title: "Sit with a stranger nearby",
        description: "Choose a bench that already has someone on the other end. Sit, settle, and let the moment exist. If it flows, comment on the obvious (the weather, the dog, the music).",
      },
    ],
  },
  {
    slug: "weekend-market-mingle",
    title: "Weekend Market Mingle",
    description: "Three friendly micro-interactions at your local farmers market. Easy practice for warm small talk in the wild.",
    theme: "Market",
    difficulty: "Easy",
    estimatedMinutes: 50,
    points: 80,
    badgeKey: "market-mingler",
    saphiraVoiceLine: "Easy, warm, real. You just turned grocery shopping into a confidence rep. That energy is going to follow you everywhere.",
    steps: [
      {
        title: "Ask a vendor for their favorite",
        description: "At the first stall that catches your eye, skip the menu. Ask the vendor: 'What's your personal favorite here, and why?' Listen like you mean it.",
        hint: "Curiosity is the most attractive thing you can wear.",
      },
      {
        title: "Strike up one stranger chat",
        description: "Find someone in line near you. Comment on what they're buying or holding. Ask one follow-up question about it.",
      },
      {
        title: "Try one new thing in front of strangers",
        description: "Buy or sample one thing you've never tried. React out loud — 'oh that's good' / 'whoa that's strong'. Let yourself be seen having a small reaction.",
      },
    ],
  },
];

async function ensureBadges(): Promise<Map<string, number>> {
  const map = new Map<string, number>();
  for (const b of BADGES) {
    const [existing] = await db.select().from(badgesTable).where(eq(badgesTable.key, b.key));
    if (existing) {
      await db.update(badgesTable).set({
        name: b.name,
        description: b.description,
        imageUrl: b.imageUrl ?? null,
      }).where(eq(badgesTable.id, existing.id));
      map.set(b.key, existing.id);
    } else {
      const [inserted] = await db.insert(badgesTable).values({
        key: b.key,
        name: b.name,
        description: b.description,
        imageUrl: b.imageUrl ?? null,
      }).returning();
      map.set(b.key, inserted.id);
    }
  }
  return map;
}

const slug = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");

export async function seedHunts() {
  const badgeMap = await ensureBadges();
  let inserted = 0;
  let updated = 0;

  for (const city of LAUNCH_CITIES) {
    for (const t of HUNT_TEMPLATES) {
      const sourceKey = `${slug(city)}::${t.slug}`;
      const badgeId = badgeMap.get(t.badgeKey) ?? null;
      const cityTitle = `${t.title} — ${city}`;

      const [existing] = await db.select().from(huntsTable).where(eq(huntsTable.sourceKey, sourceKey));
      if (existing) {
        await db.update(huntsTable).set({
          title: cityTitle,
          description: t.description,
          city,
          theme: t.theme,
          difficulty: t.difficulty,
          estimatedMinutes: t.estimatedMinutes,
          points: t.points,
          badgeId,
          saphiraVoiceLine: t.saphiraVoiceLine,
          active: true,
          updatedAt: sql`now()`,
        }).where(eq(huntsTable.id, existing.id));

        // Replace steps so edits propagate
        await db.delete(huntStepsTable).where(eq(huntStepsTable.huntId, existing.id));
        await db.insert(huntStepsTable).values(t.steps.map((s, idx) => ({
          huntId: existing.id,
          orderIndex: idx + 1,
          title: s.title,
          description: s.description,
          hint: s.hint ?? null,
        })));
        updated += 1;
      } else {
        const [hunt] = await db.insert(huntsTable).values({
          sourceKey,
          title: cityTitle,
          description: t.description,
          city,
          theme: t.theme,
          difficulty: t.difficulty,
          estimatedMinutes: t.estimatedMinutes,
          points: t.points,
          badgeId,
          saphiraVoiceLine: t.saphiraVoiceLine,
          active: true,
        }).returning();
        await db.insert(huntStepsTable).values(t.steps.map((s, idx) => ({
          huntId: hunt.id,
          orderIndex: idx + 1,
          title: s.title,
          description: s.description,
          hint: s.hint ?? null,
        })));
        inserted += 1;
      }
    }
  }

  return {
    inserted,
    updated,
    cities: LAUNCH_CITIES.length,
    huntsPerCity: HUNT_TEMPLATES.length,
    badges: BADGES.length,
  };
}
