import { db, archetypesTable, challengesTable, eventsTable } from "@workspace/db";

export async function seedDatabase() {
  const existingArchetypes = await db.select().from(archetypesTable);
  if (existingArchetypes.length === 0) {
    await db.insert(archetypesTable).values([
      {
        name: "Playful Tease",
        description: "You light up rooms with humor and wit. Your flirting style is fun, spontaneous, and infectious.",
        strengths: "Humor, quick wit, making people laugh, breaking the ice effortlessly",
        growthEdges: "Sometimes hides vulnerability behind jokes; learning to be sincere when it counts",
        flirtingStyle: "Light banter, playful teasing, humor-driven connection",
      },
      {
        name: "Magnetic Listener",
        description: "You draw people in by truly seeing them. Your presence makes others feel special and understood.",
        strengths: "Deep eye contact, asking great questions, emotional intelligence, making people feel heard",
        growthEdges: "Can be too passive; learning to express desire and take initiative",
        flirtingStyle: "Deep presence, attentive listening, soulful connection",
      },
      {
        name: "Bold Initiator",
        description: "You go after what you want with confidence. Your directness is refreshing and magnetic.",
        strengths: "Confidence, decisiveness, clear communication, taking action",
        growthEdges: "Can come on too strong; learning to read signals and pace interactions",
        flirtingStyle: "Direct approach, confident energy, decisive action",
      },
      {
        name: "Romantic Adventurer",
        description: "You create unforgettable experiences. Your dating energy is creative, thoughtful, and exciting.",
        strengths: "Creativity, thoughtfulness, planning amazing dates, making moments memorable",
        growthEdges: "Can overthink or over-plan; learning to be present and spontaneous",
        flirtingStyle: "Creative experiences, thoughtful gestures, adventure-driven romance",
      },
      {
        name: "Charismatic Storyteller",
        description: "You captivate through stories and experiences. Your energy is warm, engaging, and unforgettable.",
        strengths: "Storytelling, charisma, holding attention, creating emotional connection through narrative",
        growthEdges: "Can dominate conversations; learning to share the stage and listen deeply",
        flirtingStyle: "Engaging storytelling, warm charisma, narrative connection",
      },
    ]);
    console.log("Seeded archetypes");
  }

  const existingChallenges = await db.select().from(challengesTable);
  if (existingChallenges.length === 0) {
    await db.insert(challengesTable).values([
      {
        title: "The 3-Second Smile",
        description: "Make eye contact with someone and hold a genuine smile for 3 seconds. Notice how it feels.",
        category: "confidence",
        difficulty: "beginner",
        points: 10,
        active: true,
      },
      {
        title: "Compliment a Stranger",
        description: "Give one genuine compliment to someone you don't know today. Keep it natural and specific.",
        category: "approach",
        difficulty: "beginner",
        points: 15,
        active: true,
      },
      {
        title: "The Conversation Starter",
        description: "Start a conversation with someone new using an observation about your surroundings. No pickup lines!",
        category: "approach",
        difficulty: "intermediate",
        points: 20,
        active: true,
      },
      {
        title: "Body Language Reset",
        description: "Practice open body language for an entire outing: shoulders back, uncrossed arms, relaxed smile.",
        category: "confidence",
        difficulty: "beginner",
        points: 10,
        active: true,
      },
      {
        title: "The Storyteller Challenge",
        description: "Tell someone a captivating 2-minute story from your life. Focus on emotion and delivery.",
        category: "charisma",
        difficulty: "intermediate",
        points: 25,
        active: true,
      },
      {
        title: "Ask the Bold Question",
        description: "Ask someone a genuinely interesting question that goes beyond small talk.",
        category: "depth",
        difficulty: "intermediate",
        points: 20,
        active: true,
      },
      {
        title: "Mirror Match Energy",
        description: "In your next conversation, practice matching the other person's energy level and see how it shifts the dynamic.",
        category: "calibration",
        difficulty: "advanced",
        points: 30,
        active: true,
      },
      {
        title: "The Venue Solo",
        description: "Go to a social venue alone and start at least one conversation. You've got this!",
        category: "confidence",
        difficulty: "advanced",
        points: 35,
        active: true,
      },
    ]);
    console.log("Seeded challenges");
  }

  const existingEvents = await db.select().from(eventsTable);
  if (existingEvents.length === 0) {
    await db.insert(eventsTable).values([
      {
        title: "Speed Vibes: Flirting Practice Night",
        description: "A fun, safe space to practice your flirting skills with other Saphira users. Low pressure, high energy.",
        city: "New York",
        date: new Date("2026-04-15T19:00:00Z"),
        category: "practice",
        points: 50,
        active: true,
      },
      {
        title: "Confidence & Cocktails Mixer",
        description: "An intimate mixer designed to help you practice conversation skills while enjoying great drinks.",
        city: "Los Angeles",
        date: new Date("2026-04-20T20:00:00Z"),
        category: "social",
        points: 40,
        active: true,
      },
      {
        title: "The Art of Conversation Workshop",
        description: "A guided workshop on becoming a more engaging conversationalist. Interactive exercises included.",
        city: "Chicago",
        date: new Date("2026-04-25T18:30:00Z"),
        category: "workshop",
        points: 60,
        active: true,
      },
    ]);
    console.log("Seeded events");
  }
}
