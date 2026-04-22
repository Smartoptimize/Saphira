import { validateRequiredEnv } from "./lib/env";
import { initSentry } from "./lib/sentry";

// Validate required env vars before doing anything else.
validateRequiredEnv();
initSentry();

import app from "./app";
import { seedDatabase } from "./seed";

const rawPort = process.env["PORT"];

if (!rawPort) {
  throw new Error(
    "PORT environment variable is required but was not provided.",
  );
}

const port = Number(rawPort);

if (Number.isNaN(port) || port <= 0) {
  throw new Error(`Invalid PORT value: "${rawPort}"`);
}

app.listen(port, async () => {
  console.log(`Server listening on port ${port}`);
  try {
    await seedDatabase();
    console.log("Database seeded successfully");
  } catch (error) {
    console.error("Seed error:", error);
  }
});
