import { sql } from "drizzle-orm";
import { db } from "../index";
import { eventsTable } from "../schema/events";

export const LAUNCH_CITIES = [
  "New York",
  "Los Angeles",
  "San Francisco",
  "Chicago",
  "Austin",
  "Miami",
  "London",
  "Toronto",
] as const;

const VENUES: Record<string, string[]> = {
  "New York": [
    "The Brooklyn Mirage, Bushwick",
    "House of Yes, Bushwick",
    "Pianos, Lower East Side",
    "Westlight, Williamsburg",
    "Beauty & Essex, LES",
    "Apothéke, Chinatown",
    "The Standard Biergarten, High Line",
    "Joe's Pub, NoHo",
    "The Brooklyn Museum",
    "Domino Park, Williamsburg",
  ],
  "Los Angeles": [
    "The Edison, Downtown LA",
    "Bar Lubitsch, West Hollywood",
    "No Vacancy, Hollywood",
    "El Carmen, Mid-City",
    "The Friend, Silver Lake",
    "Townhouse, Venice",
    "The Roof at The Wayfarer, Hollywood",
    "Grand Central Market, DTLA",
    "Smorgasburg LA, Arts District",
    "Griffith Observatory Lawn",
  ],
  "San Francisco": [
    "The Treasury, FiDi",
    "Bourbon & Branch, Tenderloin",
    "Trick Dog, Mission",
    "El Techo, Mission",
    "The Snug, Lower Haight",
    "Comstock Saloon, North Beach",
    "Beach Chalet, Outer Sunset",
    "Ferry Building Marketplace",
    "Dolores Park",
    "The Riddler, Hayes Valley",
  ],
  "Chicago": [
    "The Aviary, Fulton Market",
    "Sparrow, Gold Coast",
    "The Hampton Social, River North",
    "Three Dots and a Dash, River North",
    "Cindy's Rooftop, The Loop",
    "The Empty Bottle, Ukrainian Village",
    "Big Star, Wicker Park",
    "The 606 Trail, Bucktown",
    "Lincoln Park Zoo Lawn",
    "Maria's Packaged Goods, Bridgeport",
  ],
  "Austin": [
    "The Roosevelt Room, Downtown",
    "Garage Cocktail Bar, Downtown",
    "Better Half Coffee & Cocktails",
    "The White Horse, East Side",
    "Whisler's, East 6th",
    "Rainey Street Bar District",
    "Mozart's Coffee, Lake Austin",
    "Zilker Park",
    "Barton Springs Pool",
    "Hotel San José Patio, South Congress",
  ],
  "Miami": [
    "Sweet Liberty, Mid-Beach",
    "Broken Shaker, Mid-Beach",
    "Mama Tried, Downtown",
    "The Anderson, MiMo",
    "1-800-Lucky, Wynwood",
    "Wynwood Walls Plaza",
    "Bodega Taqueria, South Beach",
    "Lincoln Road Mall",
    "Vizcaya Gardens",
    "South Pointe Park",
  ],
  "London": [
    "Nightjar, Shoreditch",
    "Callooh Callay, Shoreditch",
    "The Connaught Bar, Mayfair",
    "Frank's Café, Peckham",
    "Netil 360, London Fields",
    "Borough Market",
    "Seabird Rooftop, Southwark",
    "The Princess Louise, Holborn",
    "Hampstead Heath",
    "Spitalfields Market",
  ],
  "Toronto": [
    "Bar Raval, Little Italy",
    "BarChef, Queen West",
    "The Cloak Bar, Queen West",
    "Track & Field, College West",
    "The Drake Hotel, Queen West",
    "Bellwoods Brewery, Ossington",
    "The Distillery District",
    "Trinity Bellwoods Park",
    "Kensington Market",
    "Harbourfront Centre",
  ],
};

type EventTemplate = {
  slug: string;
  titleTemplate: string;
  description: string;
  category: string;
  difficulty: "Easy" | "Medium" | "Hard";
  points: number;
  venueIndex: number;
  daysOffset: number;
  hour: number;
  imageQuery: string;
};

const TEMPLATES: EventTemplate[] = [
  {
    slug: "rooftop-mixer",
    titleTemplate: "Rooftop Sunset Mixer",
    description: "Easygoing mixer for singles and friends. Skyline views, light tunes, and prompts on the table to get conversations flowing without the pressure.",
    category: "Mixer",
    difficulty: "Easy",
    points: 25,
    venueIndex: 0,
    daysOffset: 3,
    hour: 19,
    imageQuery: "rooftop-sunset-cocktails",
  },
  {
    slug: "intro-flirting-class",
    titleTemplate: "Intro to Playful Flirting (Class)",
    description: "A 90-minute coached class on warm body language, micro-compliments, and reading green lights. Beginner-friendly, all genders welcome.",
    category: "Class",
    difficulty: "Easy",
    points: 35,
    venueIndex: 1,
    daysOffset: 6,
    hour: 18,
    imageQuery: "people-laughing-class",
  },
  {
    slug: "speed-friending",
    titleTemplate: "Speed Friending Night",
    description: "Six-minute rotating chats with a fresh prompt each round. Low-stakes, laugh-loud format that builds your conversational reps fast.",
    category: "Mixer",
    difficulty: "Easy",
    points: 30,
    venueIndex: 2,
    daysOffset: 9,
    hour: 19,
    imageQuery: "speed-dating-bar",
  },
  {
    slug: "improv-jam",
    titleTemplate: "Improv Jam for Beginners",
    description: "Drop-in improv games designed to kill the inner critic. Great for getting unstuck, present, and quick-witted in real conversations.",
    category: "Class",
    difficulty: "Medium",
    points: 35,
    venueIndex: 3,
    daysOffset: 11,
    hour: 19,
    imageQuery: "improv-stage-lights",
  },
  {
    slug: "trivia-singles",
    titleTemplate: "Singles Trivia Night",
    description: "Random teams of four. Easy excuse to high-five strangers between rounds. Categories rotate from 90s pop to weird history.",
    category: "Social",
    difficulty: "Easy",
    points: 25,
    venueIndex: 4,
    daysOffset: 5,
    hour: 19,
    imageQuery: "trivia-pub-night",
  },
  {
    slug: "salsa-bachata",
    titleTemplate: "Salsa & Bachata Beginner Social",
    description: "Free 45-minute lesson followed by an open dance floor. Built-in partner rotations make introductions effortless.",
    category: "Class",
    difficulty: "Medium",
    points: 40,
    venueIndex: 5,
    daysOffset: 7,
    hour: 20,
    imageQuery: "couples-dancing-salsa",
  },
  {
    slug: "run-club-social",
    titleTemplate: "Run Club & After-Drinks",
    description: "3-mile easy pace with multiple groups by speed, then drinks at the start point. The shared activity does the social heavy lifting.",
    category: "Social Hobby",
    difficulty: "Easy",
    points: 30,
    venueIndex: 6,
    daysOffset: 4,
    hour: 18,
    imageQuery: "run-club-friends",
  },
  {
    slug: "open-mic",
    titleTemplate: "Open Mic & Listening Lounge",
    description: "Cozy room, soft lights, surprisingly good amateurs. Perfect low-pressure spot to chat between sets without forcing it.",
    category: "Social",
    difficulty: "Easy",
    points: 20,
    venueIndex: 7,
    daysOffset: 8,
    hour: 19,
    imageQuery: "open-mic-cafe",
  },
  {
    slug: "art-walk",
    titleTemplate: "First Friday Art Walk",
    description: "Galleries open late with free pours and walkable crowds. Built-in conversation starters on every wall. Go solo or bring a wing.",
    category: "Social",
    difficulty: "Easy",
    points: 20,
    venueIndex: 8,
    daysOffset: 10,
    hour: 18,
    imageQuery: "art-gallery-crowd",
  },
  {
    slug: "outdoor-yoga",
    titleTemplate: "Sunset Outdoor Yoga + Picnic",
    description: "Donation-based flow for all levels followed by a casual picnic. Bring a mat, bring a friend, leave with new ones.",
    category: "Social Hobby",
    difficulty: "Easy",
    points: 25,
    venueIndex: 9,
    daysOffset: 12,
    hour: 18,
    imageQuery: "outdoor-yoga-park",
  },
  {
    slug: "group-dinner",
    titleTemplate: "Strangers-to-Friends Group Dinner",
    description: "A curated table of 8 strangers, one shared menu, three guided prompts. Sign up solo or in pairs.",
    category: "Group Date",
    difficulty: "Medium",
    points: 50,
    venueIndex: 0,
    daysOffset: 14,
    hour: 19,
    imageQuery: "group-dinner-warm",
  },
  {
    slug: "date-lab",
    titleTemplate: "Date Lab: Practice Mini-Dates",
    description: "Coached mini-dates in a friendly room with feedback prompts. The lowest-pressure way to actually rep the muscle.",
    category: "Practice",
    difficulty: "Medium",
    points: 50,
    venueIndex: 1,
    daysOffset: 16,
    hour: 19,
    imageQuery: "candlelit-cafe-table",
  },
  {
    slug: "pottery-night",
    titleTemplate: "Pottery & Pours Night",
    description: "Wheel-throwing intro with wine. Hands stay busy, conversation stays easy, and you leave with a wonky little bowl.",
    category: "Class",
    difficulty: "Easy",
    points: 30,
    venueIndex: 2,
    daysOffset: 18,
    hour: 19,
    imageQuery: "pottery-wheel-class",
  },
  {
    slug: "cook-together",
    titleTemplate: "Cook & Couple-Up Dinner Class",
    description: "Get paired with a stranger to cook a 3-course meal you eat together. Built-in teamwork, built-in cheers.",
    category: "Class",
    difficulty: "Medium",
    points: 45,
    venueIndex: 3,
    daysOffset: 20,
    hour: 18,
    imageQuery: "cooking-class-couples",
  },
  {
    slug: "board-game-cafe",
    titleTemplate: "Board Game Drop-In Night",
    description: "Walk in solo, get dealt into a table. The perfect low-stakes social hobby to talk a lot without thinking about it.",
    category: "Social Hobby",
    difficulty: "Easy",
    points: 20,
    venueIndex: 4,
    daysOffset: 13,
    hour: 19,
    imageQuery: "board-game-cafe",
  },
  {
    slug: "bookclub-mixer",
    titleTemplate: "Book Club Crossover Mixer",
    description: "Three local book clubs share a room and a theme. Bring opinions, leave with reading recs and new contacts.",
    category: "Social",
    difficulty: "Easy",
    points: 25,
    venueIndex: 5,
    daysOffset: 22,
    hour: 19,
    imageQuery: "book-club-warm",
  },
  {
    slug: "comedy-club",
    titleTemplate: "Stand-Up Showcase + Mingle",
    description: "Two hours of new comics followed by a mingle in the lounge. The laughs do the icebreaking for you.",
    category: "Social",
    difficulty: "Easy",
    points: 25,
    venueIndex: 6,
    daysOffset: 24,
    hour: 20,
    imageQuery: "comedy-club-stage",
  },
  {
    slug: "weekend-hike",
    titleTemplate: "Weekend Group Hike & Brunch",
    description: "Easy 4-mile route, group of ~15, brunch after. Walking side-by-side is hands-down the easiest way to talk to anyone.",
    category: "Social Hobby",
    difficulty: "Easy",
    points: 30,
    venueIndex: 7,
    daysOffset: 26,
    hour: 9,
    imageQuery: "group-hike-trail",
  },
  {
    slug: "sunday-market",
    titleTemplate: "Sunday Market Wander Crew",
    description: "Meet at the entrance, wander as a small group, end at a shared table. Perfect for the 'I just want to be around people' day.",
    category: "Practice",
    difficulty: "Easy",
    points: 20,
    venueIndex: 8,
    daysOffset: 28,
    hour: 11,
    imageQuery: "outdoor-farmers-market",
  },
  {
    slug: "wine-tasting",
    titleTemplate: "Beginner Wine Tasting Mixer",
    description: "Five pours, one sommelier, structured chat prompts between flights. Go in knowing nothing, leave knowing more than you did.",
    category: "Class",
    difficulty: "Easy",
    points: 35,
    venueIndex: 9,
    daysOffset: 30,
    hour: 19,
    imageQuery: "wine-tasting-counter",
  },
  {
    slug: "bouldering-meetup",
    titleTemplate: "Bouldering Beginner Meetup",
    description: "Total beginners welcome. Meet at the bouldering wall, share routes, cheer each other up the V0s.",
    category: "Social Hobby",
    difficulty: "Medium",
    points: 35,
    venueIndex: 0,
    daysOffset: 32,
    hour: 18,
    imageQuery: "bouldering-gym-friends",
  },
  {
    slug: "karaoke-night",
    titleTemplate: "Karaoke Confidence Night",
    description: "Group rooms only — no solo spotlight. Perfect way to crack the seal on being seen and heard in front of others.",
    category: "Social",
    difficulty: "Medium",
    points: 30,
    venueIndex: 1,
    daysOffset: 34,
    hour: 20,
    imageQuery: "karaoke-room-fun",
  },
];

const slug = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");

function placeholderImage(query: string, idx: number) {
  return `https://picsum.photos/seed/saphira-${slug(query)}-${idx}/800/500`;
}

function buildEventRow(city: string, template: EventTemplate, baseDate: Date) {
  const venues = VENUES[city];
  const venue = venues[template.venueIndex % venues.length];
  const date = new Date(baseDate);
  date.setUTCDate(date.getUTCDate() + template.daysOffset);
  date.setUTCHours(template.hour, 0, 0, 0);

  return {
    sourceKey: `${slug(city)}::${template.slug}`,
    title: template.titleTemplate,
    description: template.description,
    city,
    venue,
    date,
    category: template.category,
    difficulty: template.difficulty,
    imageUrl: placeholderImage(template.imageQuery, template.venueIndex),
    points: template.points,
    active: true,
  };
}

export async function seedEvents(opts: { now?: Date } = {}) {
  const now = opts.now ?? new Date();
  // anchor to today at 00:00 UTC for stable computed dates
  const base = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));

  const rows = LAUNCH_CITIES.flatMap((city) =>
    TEMPLATES.map((t) => buildEventRow(city, t, base)),
  );

  let inserted = 0;
  let updated = 0;

  for (const row of rows) {
    const result = await db
      .insert(eventsTable)
      .values(row)
      .onConflictDoUpdate({
        target: eventsTable.sourceKey,
        set: {
          title: row.title,
          description: row.description,
          city: row.city,
          venue: row.venue,
          date: row.date,
          category: row.category,
          difficulty: row.difficulty,
          imageUrl: row.imageUrl,
          points: row.points,
          updatedAt: sql`now()`,
        },
      })
      .returning({ id: eventsTable.id, createdAt: eventsTable.createdAt, updatedAt: eventsTable.updatedAt });

    const r = result[0];
    if (r && r.createdAt && r.updatedAt && r.createdAt.getTime() === r.updatedAt.getTime()) {
      inserted += 1;
    } else {
      updated += 1;
    }
  }

  return { inserted, updated, total: rows.length, cities: LAUNCH_CITIES.length };
}
