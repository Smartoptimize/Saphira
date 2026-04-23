import { test, expect, type Route } from "@playwright/test";

interface MockUser {
  authId: string;
  name: string | null;
  email: string;
  city: string | null;
  archetypeId: number | null;
  onboardingComplete: boolean;
  ageVerified: boolean;
  isAdmin: boolean;
}

const ARCHETYPE = {
  id: 1,
  name: "The Siren",
  description: "Mysterious and magnetic",
  strengths: "Captivating presence",
  growthEdges: "Vulnerability",
  flirtingStyle: "Magnetic gaze",
};

test("happy path: onboarding -> assessment -> dashboard -> complete a challenge", async ({ page }) => {
  // Mutable mock state shared across all intercepted /api calls in this test.
  const user: MockUser = {
    authId: "e2e-user",
    name: null,
    email: "e2e@test.local",
    city: null,
    archetypeId: null,
    onboardingComplete: false,
    ageVerified: false,
    isAdmin: false,
  };

  const progress = { id: 1, userId: user.authId, datingEnergyScore: 0, streak: 0, level: 1, totalPoints: 0 };
  const challengeCompleted: { value: boolean } = { value: false };

  const json = (route: Route, body: unknown, status = 200) =>
    route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });

  await page.route("**/api/auth/user", (route) =>
    json(route, { user: { id: user.authId, email: user.email } }),
  );

  await page.route("**/api/users/me", (route) =>
    json(route, {
      authId: user.authId,
      name: user.name,
      email: user.email,
      city: user.city,
      archetypeId: user.archetypeId,
      onboardingComplete: user.onboardingComplete,
      isAdmin: user.isAdmin,
    }),
  );

  await page.route("**/api/users/onboarding", async (route) => {
    const body = JSON.parse(route.request().postData() ?? "{}");
    user.name = body.data?.name ?? body.name ?? user.name;
    user.city = body.data?.city ?? body.city ?? user.city;
    user.ageVerified = true;
    user.onboardingComplete = true;
    await json(route, { authId: user.authId, ...user });
  });

  await page.route("**/api/users/archetype-assessment", async (route) => {
    user.archetypeId = ARCHETYPE.id;
    await json(route, { archetype: ARCHETYPE, user: { ...user } });
  });

  await page.route("**/api/progress", (route) => json(route, progress));

  await page.route("**/api/challenges", (route) =>
    json(route, [
      {
        id: 1,
        title: "Compliment Three Strangers",
        description: "Practice warmth in everyday encounters.",
        category: "Confidence",
        difficulty: "easy",
        points: 10,
        active: true,
      },
    ]),
  );

  await page.route("**/api/user-challenges", (route) =>
    json(route, challengeCompleted.value
      ? [{ id: 1, userId: user.authId, challengeId: 1, status: "completed", notes: null }]
      : []),
  );

  await page.route("**/api/user-challenges/1/complete", async (route) => {
    challengeCompleted.value = true;
    progress.totalPoints = 10;
    progress.datingEnergyScore = 5;
    progress.streak = 1;
    await json(route, {
      id: 1,
      userId: user.authId,
      challengeId: 1,
      status: "completed",
      notes: null,
      challenge: {
        id: 1,
        title: "Compliment Three Strangers",
        description: "x",
        category: "Confidence",
        difficulty: "easy",
        points: 10,
        active: true,
      },
    });
  });

  await page.route(`**/api/archetypes/${ARCHETYPE.id}`, (route) => json(route, ARCHETYPE));
  await page.route("**/api/notifications", (route) => json(route, []));
  await page.route("**/api/events**", (route) => json(route, []));

  // ----- Coach (text chat) mocks -----
  const conversations: Array<{ id: number; userId: string; title: string; mode: string; messages: Array<{ role: string; content: string }>; createdAt: string; updatedAt: string }> = [];
  let nextConvId = 1;
  let coachMessageReceived: string | null = null;

  await page.route("**/api/openai/conversations", async (route) => {
    if (route.request().method() === "GET") return json(route, conversations);
    const body = JSON.parse(route.request().postData() ?? "{}");
    const conv = {
      id: nextConvId++,
      userId: user.authId,
      title: body.data?.title ?? body.title ?? "New Session",
      mode: body.data?.mode ?? body.mode ?? "text_help",
      messages: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    conversations.push(conv);
    await json(route, conv);
  });

  await page.route(/\/api\/openai\/conversations\/\d+$/, (route) => {
    const id = Number(route.request().url().split("/").pop());
    const conv = conversations.find((c) => c.id === id);
    return conv ? json(route, conv) : json(route, { error: "not found" }, 404);
  });

  // SSE stream mock for sending a message.
  await page.route(/\/api\/openai\/conversations\/\d+\/messages$/, async (route) => {
    const body = JSON.parse(route.request().postData() ?? "{}");
    coachMessageReceived = body.content ?? body.data?.content ?? null;
    const sse = [
      `data: ${JSON.stringify({ delta: "Hi " })}\n\n`,
      `data: ${JSON.stringify({ delta: "there!" })}\n\n`,
      `data: [DONE]\n\n`,
    ].join("");
    await route.fulfill({
      status: 200,
      headers: { "content-type": "text/event-stream", "cache-control": "no-cache" },
      body: sse,
    });
  });

  // ----- Sign in / first load -----
  await page.goto("/");

  // Onboarding step 1
  await expect(page.getByText(/Welcome to Saphira/i)).toBeVisible();
  await page.getByPlaceholder(/first name/i).fill("Aria");
  await page.getByPlaceholder(/city/i).fill("Brooklyn");
  await page.getByRole("button", { name: /continue/i }).click();

  // Step 2 - age
  await expect(page.getByText(/Age Verification/i)).toBeVisible();
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: /continue/i }).click();

  // Step 3 - goal + struggle
  await expect(page.getByText(/Your Journey/i)).toBeVisible();
  await page.getByRole("button", { name: /Build social confidence/i }).click();
  await page.locator("select").selectOption("flirting_naturally");
  await page.getByRole("button", { name: /continue/i }).click();

  // Step 4 - slider default
  await expect(page.getByText(/Your Energy/i)).toBeVisible();
  await page.getByRole("button", { name: /continue/i }).click();

  // Step 5 - voice
  await expect(page.getByText(/Meet Saphira/i)).toBeVisible();
  await page.getByRole("button", { name: /Warm & Encouraging/i }).click();
  await page.getByRole("button", { name: /Complete Setup/i }).click();

  // ----- Assessment -----
  const firstOptions = [
    "Hold the gaze for a second",
    "A mysterious speakeasy",
    "Light teasing and playful banter",
    "A clever, slightly sarcastic comeback",
    "I make people feel incredibly understood",
  ];
  for (const text of firstOptions) {
    const opt = page.getByRole("button", { name: new RegExp(text, "i") });
    await opt.waitFor({ state: "visible", timeout: 10_000 });
    await opt.click();
  }

  // After the final answer the user query refetches with archetypeId=1, AuthGuard
  // routes straight into AppLayout. Either the in-page archetype reveal or the
  // dashboard greeting should appear; click "Enter Your Dashboard" if it does.
  const enterBtn = page.getByRole("button", { name: /Enter Your Dashboard/i });
  await Promise.race([
    enterBtn.waitFor({ state: "visible", timeout: 10_000 }).catch(() => null),
    page.getByText(/Welcome back, Aria/i).waitFor({ state: "visible", timeout: 10_000 }).catch(() => null),
  ]);
  if (await enterBtn.isVisible().catch(() => false)) {
    await enterBtn.click();
  }

  // ----- Dashboard -----
  await expect(page.getByText(/Welcome back, Aria/i)).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText("Compliment Three Strangers")).toBeVisible();

  // ----- Coach: start a text session and send a message -----
  await page.goto("/coach");
  // Coach defaults to voice mode; switch to text first so handleNewChat opens
  // a text chat session (sendMessage path) instead of starting an Agora call.
  await page.getByRole("button", { name: "Text Mode", exact: true }).click();
  await page.getByRole("button", { name: /^Start .* Session$/ }).click();
  // After the conversation is created the active chat panel mounts an input.
  const messageInput = page.getByPlaceholder(/Type your message to Saphira/i);
  await messageInput.waitFor({ state: "visible", timeout: 15_000 });
  await messageInput.fill("How do I start a conversation at a coffee shop?");
  await messageInput.press("Enter");
  await expect.poll(() => coachMessageReceived, { timeout: 10_000 }).toContain("coffee shop");

  // ----- Challenges + complete -----
  await page.goto("/challenges");
  await expect(page.getByRole("button", { name: /Mark Complete/i })).toBeVisible({ timeout: 10_000 });
  await page.getByRole("button", { name: /Mark Complete/i }).click();
  await page.getByRole("button", { name: /Claim Reward/i }).click();

  // The mutation should have been hit; the dialog or page should reflect completion
  await expect.poll(() => challengeCompleted.value).toBe(true);
});
