import { beforeAll, vi } from "vitest";

// Tests share the dev DATABASE_URL but every helper isolates rows by user id.
// Set TEST_DATABASE_URL to point at a dedicated test DB if you prefer.
if (process.env.TEST_DATABASE_URL) {
  process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
}

if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL (or TEST_DATABASE_URL) must be set to run tests");
}
if (!process.env.REPL_ID) {
  process.env.REPL_ID = "test-repl-id";
}
process.env.NODE_ENV = process.env.NODE_ENV || "test";

// Silence Sentry/PostHog in tests; they no-op without env vars but log noisy lines.
delete process.env.SENTRY_DSN;
delete process.env.POSTHOG_API_KEY;

// Default mock for the OpenAI integration. Individual tests can override.
vi.mock("@workspace/integrations-openai-ai-server", () => ({
  openai: {
    chat: {
      completions: {
        create: vi.fn(async () => {
          async function* gen() {
            yield { choices: [{ delta: { content: "Hi " } }] };
            yield { choices: [{ delta: { content: "there!" } }] };
          }
          return gen();
        }),
      },
    },
    moderations: {
      create: vi.fn(async () => ({
        results: [{ flagged: false, categories: {} }],
      })),
    },
  },
}));

vi.mock("@workspace/integrations-openai-ai-server/audio", () => ({
  ensureCompatibleFormat: vi.fn(async (buf: Buffer) => ({ buffer: buf, format: "wav" })),
  speechToText: vi.fn(async () => "transcribed user text"),
  voiceChatStream: vi.fn(async function* () {
    yield { type: "transcript", data: "Hi back" } as const;
  }),
}));

beforeAll(async () => {
  const { seedDatabase } = await import("../src/seed");
  await seedDatabase();
});
