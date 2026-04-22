import { PostHog } from "posthog-node";

let client: PostHog | null = null;

function getClient(): PostHog | null {
  if (client) return client;
  const key = process.env.POSTHOG_API_KEY;
  if (!key) return null;
  client = new PostHog(key, {
    host: process.env.POSTHOG_HOST || "https://us.i.posthog.com",
    flushAt: 1,
    flushInterval: 1000,
  });
  return client;
}

export function trackEvent(distinctId: string, event: string, properties: Record<string, unknown> = {}): void {
  try {
    const c = getClient();
    if (!c) return;
    c.capture({ distinctId, event, properties });
  } catch (err) {
    console.warn("[Analytics] capture failed", err);
  }
}

export async function shutdownAnalytics(): Promise<void> {
  if (client) {
    try {
      await client.shutdown();
    } catch {}
    client = null;
  }
}
