import { openai } from "@workspace/integrations-openai-ai-server";

export interface ModerationResult {
  flagged: boolean;
  categories?: string[];
}

export async function moderateText(input: string): Promise<ModerationResult> {
  if (!input || !input.trim()) return { flagged: false };
  try {
    const res = await openai.moderations.create({
      model: "omni-moderation-latest",
      input,
    });
    const r = res.results?.[0];
    if (!r) return { flagged: false };
    const cats: string[] = [];
    if (r.categories) {
      for (const [name, val] of Object.entries(r.categories)) {
        if (val) cats.push(name);
      }
    }
    return { flagged: !!r.flagged, categories: cats };
  } catch (err) {
    console.warn("[Moderation] check failed, allowing content:", err);
    return { flagged: false };
  }
}
