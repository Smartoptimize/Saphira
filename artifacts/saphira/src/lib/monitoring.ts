import * as Sentry from "@sentry/react";
import posthog from "posthog-js";

let initialized = false;

export function initMonitoring(): void {
  if (initialized) return;

  const sentryDsn = import.meta.env.VITE_SENTRY_DSN as string | undefined;
  if (sentryDsn) {
    Sentry.init({
      dsn: sentryDsn,
      environment: import.meta.env.MODE,
      tracesSampleRate: 0,
    });
    console.log("[Sentry] Initialized");
  }

  const phKey = import.meta.env.VITE_POSTHOG_KEY as string | undefined;
  if (phKey) {
    posthog.init(phKey, {
      api_host: (import.meta.env.VITE_POSTHOG_HOST as string) || "https://us.i.posthog.com",
      capture_pageview: true,
      autocapture: false,
      person_profiles: "identified_only",
    });
    console.log("[PostHog] Initialized");
  }

  initialized = true;
}

export function track(event: string, properties: Record<string, unknown> = {}): void {
  try {
    if (typeof posthog?.capture === "function") posthog.capture(event, properties);
  } catch {}
}

export function identify(userId: string, traits: Record<string, unknown> = {}): void {
  try {
    if (typeof posthog?.identify === "function") posthog.identify(userId, traits);
  } catch {}
}

export { Sentry };
