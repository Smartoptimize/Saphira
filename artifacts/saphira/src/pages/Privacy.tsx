export default function Privacy() {
  return (
    <div className="max-w-3xl mx-auto px-6 py-12 prose prose-invert">
      <h1 className="text-3xl font-display font-bold mb-6">Privacy Policy</h1>
      <p className="text-sm text-muted-foreground mb-8">Last updated: April 22, 2026</p>

      <h2 className="text-xl font-semibold mt-8 mb-3">What we collect</h2>
      <p>
        We collect the information you give us during sign‑up and onboarding (email, display name,
        archetype answers, age confirmation), the messages and voice transcripts you exchange with
        Saphira, and basic product analytics (page views, feature usage). We do not sell personal data.
      </p>

      <h2 className="text-xl font-semibold mt-8 mb-3">How we use it</h2>
      <p>
        We use this information to deliver the coaching experience, improve the product, and keep the
        service safe (e.g. content moderation and abuse prevention).
      </p>

      <h2 className="text-xl font-semibold mt-8 mb-3">Service providers</h2>
      <p>
        We rely on a small set of trusted infrastructure providers — including OpenAI (LLM &amp;
        moderation), ElevenLabs (voice), Agora (real‑time voice transport), Replit (hosting and auth),
        Sentry (error monitoring), and PostHog (analytics). They process data on our behalf under their
        own security and privacy commitments.
      </p>

      <h2 className="text-xl font-semibold mt-8 mb-3">Your rights</h2>
      <p>
        You can export all of your data or delete your account at any time from{" "}
        <a className="underline" href="/settings">Settings</a>. Deletion is permanent and cascades
        across conversations, progress, challenges, feature interest, and reports.
      </p>

      <h2 className="text-xl font-semibold mt-8 mb-3">Age requirement</h2>
      <p>Saphira is intended for users 18 years of age or older.</p>

      <h2 className="text-xl font-semibold mt-8 mb-3">Contact</h2>
      <p>Questions? Reach us at <a className="underline" href="mailto:hello@saphira.app">hello@saphira.app</a>.</p>
    </div>
  );
}
