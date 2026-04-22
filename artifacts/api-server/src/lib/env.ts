/**
 * Centralized env loading with fail-fast validation.
 *
 * Required at boot (server refuses to start without these):
 *   DATABASE_URL  - Postgres connection string
 *   REPL_ID       - Replit Auth OIDC client ID
 *
 * Required in production (set via Deployment Secrets, NEVER commit to .replit):
 *   LLM_PROXY_SECRET  - Shared secret for Agora -> our LLM proxy callbacks
 *
 * In non-production environments, LLM_PROXY_SECRET is auto-generated per-process
 * if missing (with a loud warning) so local dev still works.
 *
 * Required for voice features (server starts but those endpoints will 500):
 *   AGORA_APP_ID, AGORA_APP_CERTIFICATE, AGORA_API_KEY, AGORA_API_SECRET
 *   AI_INTEGRATIONS_OPENAI_BASE_URL, AI_INTEGRATIONS_OPENAI_API_KEY
 *   ELEVENLABS_API_KEY
 *
 * Optional:
 *   SENTRY_DSN, POSTHOG_API_KEY, POSTHOG_HOST
 *   ISSUER_URL (defaults to https://replit.com/oidc)
 */

import { randomBytes } from "crypto";

const REQUIRED_AT_BOOT = ["DATABASE_URL", "REPL_ID"] as const;
const REQUIRED_IN_PRODUCTION = ["LLM_PROXY_SECRET"] as const;

let cachedLlmProxySecret: string | null = null;

export function validateRequiredEnv(): void {
  const missing = REQUIRED_AT_BOOT.filter((k) => !process.env[k] || !process.env[k]!.trim());
  if (missing.length > 0) {
    console.error(`[env] Missing required secrets: ${missing.join(", ")}`);
    console.error("[env] Set these via the Replit Secrets pane or your environment, then restart the server.");
    throw new Error(`Missing required environment variables: ${missing.join(", ")}`);
  }

  if (process.env.NODE_ENV === "production") {
    const missingProd = REQUIRED_IN_PRODUCTION.filter((k) => !process.env[k] || !process.env[k]!.trim());
    if (missingProd.length > 0) {
      console.error(`[env] Missing required production secrets: ${missingProd.join(", ")}`);
      console.error("[env] Configure these under the Deployments → Secrets pane.");
      throw new Error(`Missing required production secrets: ${missingProd.join(", ")}`);
    }
  }
}

export function getLlmProxySecret(): string {
  if (cachedLlmProxySecret) return cachedLlmProxySecret;
  const fromEnv = process.env.LLM_PROXY_SECRET;
  if (fromEnv && fromEnv.trim()) {
    cachedLlmProxySecret = fromEnv.trim();
    return cachedLlmProxySecret;
  }
  if (process.env.NODE_ENV === "production") {
    throw new Error("LLM_PROXY_SECRET is not set in production");
  }
  cachedLlmProxySecret = randomBytes(32).toString("hex");
  console.warn(
    "[env] LLM_PROXY_SECRET not set — generated an ephemeral dev secret. " +
      "Set this in Deployment Secrets before publishing.",
  );
  return cachedLlmProxySecret;
}
