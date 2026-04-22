import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, usersTable, archetypesTable, conversationsTable, messagesTable } from "@workspace/db";
import agoraToken from "agora-token";
const { RtcTokenBuilder, RtcRole } = agoraToken;
import { SAPHIRA_SYSTEM_PROMPT, getSaphiraModePrompt } from "../lib/saphiraPrompt";
import { getLlmProxySecret } from "../lib/env";
import { agoraLimiter } from "../middlewares/rateLimits";
import { startAgoraSweeper } from "../lib/agoraSweeper";
import { trackEvent } from "../lib/analytics";
import { HttpError } from "../middlewares/errorHandler";

const router: IRouter = Router();

const AGORA_APP_ID = process.env.AGORA_APP_ID || "";
const AGORA_APP_CERTIFICATE = process.env.AGORA_APP_CERTIFICATE || "";
const AGORA_API_KEY = process.env.AGORA_API_KEY || "";
const AGORA_API_SECRET = process.env.AGORA_API_SECRET || "";
const OPENAI_BASE_URL = process.env.AI_INTEGRATIONS_OPENAI_BASE_URL || "";
const OPENAI_API_KEY = process.env.AI_INTEGRATIONS_OPENAI_API_KEY || "";
function getPublicDomain(): string {
  if (process.env.REPLIT_DOMAINS) {
    const domains = process.env.REPLIT_DOMAINS.split(",");
    return domains[0].trim();
  }
  return process.env.REPLIT_DEV_DOMAIN || "";
}
const PUBLIC_DOMAIN = getPublicDomain();

const LLM_PROXY_SECRET = getLlmProxySecret();

interface ActiveSession {
  agentId: string;
  channelName: string;
  userId: string;
  lastActivity: number;
}
const activeAgents = new Map<number, ActiveSession>();

function requireAuth(req: Express.Request, res: import("express").Response): boolean {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return false;
  }
  return true;
}

function validateAgoraTokenConfig(): void {
  if (!AGORA_APP_ID || !AGORA_APP_CERTIFICATE) {
    throw new HttpError(500, "Agora credentials not configured");
  }
}

function validateAgoraAgentConfig(): void {
  if (!AGORA_APP_ID || !AGORA_APP_CERTIFICATE || !AGORA_API_KEY || !AGORA_API_SECRET) {
    throw new HttpError(500, "Agora credentials not configured");
  }
  if (!OPENAI_BASE_URL || !OPENAI_API_KEY) {
    throw new HttpError(500, "LLM credentials not configured");
  }
  if (!PUBLIC_DOMAIN) {
    throw new HttpError(500, "Public domain not configured");
  }
}

function generateChannelName(conversationId: number, userId: string): string {
  const hash = Buffer.from(`${userId}-${conversationId}`).toString("base64url").slice(0, 12);
  return `saphira-${conversationId}-${hash}`;
}

function getAgoraCredentials(): string {
  return Buffer.from(`${AGORA_API_KEY}:${AGORA_API_SECRET}`).toString("base64");
}

async function stopAgoraAgent(agentId: string): Promise<void> {
  const credentials = getAgoraCredentials();
  await fetch(
    `https://api.agora.io/api/conversational-ai-agent/v2/projects/${AGORA_APP_ID}/agents/${agentId}/leave`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Basic ${credentials}`,
      },
    }
  );
}

// Start the background sweeper that stops idle agents.
startAgoraSweeper(activeAgents, stopAgoraAgent);

router.post("/agora/llm-proxy/chat/completions", async (req, res): Promise<void> => {
  console.log("[LLM Proxy] Received request, stream:", req.body?.stream, "messages count:", req.body?.messages?.length);
  const authHeader = req.headers.authorization;
  if (!authHeader || authHeader !== `Bearer ${LLM_PROXY_SECRET}`) {
    console.log("[LLM Proxy] Auth failed: missing or invalid Authorization header");
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  console.log("[LLM Proxy] Auth OK, forwarding to upstream...");

  // Touch the active session so the sweeper sees genuine activity, not just session age.
  const convoIdRaw = req.query?.conversationId;
  if (convoIdRaw) {
    const convoId = parseInt(String(convoIdRaw), 10);
    if (!Number.isNaN(convoId)) {
      const session = activeAgents.get(convoId);
      if (session) session.lastActivity = Date.now();
    }
  }

  try {
    const upstreamUrl = OPENAI_BASE_URL.replace(/\/$/, "") + "/chat/completions";
    console.log("[LLM Proxy] Upstream URL:", upstreamUrl);
    const upstreamRes = await fetch(upstreamUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${OPENAI_API_KEY}`,
      },
      body: JSON.stringify(req.body),
    });

    console.log("[LLM Proxy] Upstream response status:", upstreamRes.status);
    res.status(upstreamRes.status);
    for (const [key, value] of upstreamRes.headers.entries()) {
      if (key.toLowerCase() !== "transfer-encoding" && key.toLowerCase() !== "content-encoding") {
        res.setHeader(key, value);
      }
    }

    if (req.body.stream) {
      const reader = upstreamRes.body?.getReader();
      if (reader) {
        const pump = async (): Promise<void> => {
          const { done, value } = await reader.read();
          if (done) {
            res.end();
            return;
          }
          res.write(value);
          return pump();
        };
        await pump();
      } else {
        const text = await upstreamRes.text();
        res.send(text);
      }
    } else {
      const text = await upstreamRes.text();
      res.send(text);
    }
  } catch (error) {
    console.error("LLM proxy error:", error);
    res.status(502).json({ error: "LLM proxy request failed" });
  }
});

router.post("/agora/token", agoraLimiter, async (req, res): Promise<void> => {
  if (!requireAuth(req, res)) return;
  validateAgoraTokenConfig();

  const { conversationId, uid } = req.body;
  if (!conversationId || uid === undefined) {
    res.status(400).json({ error: "conversationId and uid are required" });
    return;
  }

  const [conversation] = await db.select().from(conversationsTable)
    .where(eq(conversationsTable.id, conversationId));
  if (!conversation) {
    res.status(404).json({ error: "Conversation not found" });
    return;
  }
  if (conversation.userId !== req.user!.id) {
    res.status(403).json({ error: "Forbidden" });
    return;
  }

  const channelName = generateChannelName(conversationId, req.user!.id);
  const privilegeExpireTime = Math.floor(Date.now() / 1000) + 3600;

  const token = RtcTokenBuilder.buildTokenWithUid(
    AGORA_APP_ID,
    AGORA_APP_CERTIFICATE,
    channelName,
    uid,
    RtcRole.PUBLISHER,
    privilegeExpireTime,
    privilegeExpireTime
  );

  res.json({ token, appId: AGORA_APP_ID, uid, channelName });
});

router.post("/agora/agent/start", agoraLimiter, async (req, res): Promise<void> => {
  if (!requireAuth(req, res)) return;
  validateAgoraAgentConfig();

  const { conversationId } = req.body;
  if (!conversationId) {
    res.status(400).json({ error: "conversationId is required" });
    return;
  }

  const [conversation] = await db.select().from(conversationsTable)
    .where(eq(conversationsTable.id, conversationId));
  if (!conversation) {
    res.status(404).json({ error: "Conversation not found" });
    return;
  }
  if (conversation.userId !== req.user!.id) {
    res.status(403).json({ error: "Forbidden" });
    return;
  }

  const existingSession = activeAgents.get(conversationId);
  if (existingSession) {
    try {
      await stopAgoraAgent(existingSession.agentId);
    } catch (err) {
      console.error("Failed to clean up stale agent:", err);
    }
    activeAgents.delete(conversationId);
  }

  const channelName = generateChannelName(conversationId, req.user!.id);
  const mode = conversation.mode || "general";

  let archetypeContext = "";
  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, req.user!.id));
  if (user?.archetypeId) {
    const [archetype] = await db.select().from(archetypesTable).where(eq(archetypesTable.id, user.archetypeId));
    if (archetype) {
      archetypeContext = `\n\nThe user's flirting archetype is: ${archetype.name}. ${archetype.description}. Their strengths: ${archetype.strengths}. Growth edges: ${archetype.growthEdges}.`;
    }
  }

  const systemPrompt = SAPHIRA_SYSTEM_PROMPT + archetypeContext + "\n\n" + getSaphiraModePrompt(mode)
    + "\n\nIMPORTANT: You are speaking in a live voice conversation. Keep responses concise (2-4 sentences). Be conversational, warm, and natural. Do not use markdown, bullet points, or long paragraphs. Speak as if talking to a friend.";

  const greetingMap: Record<string, string> = {
    prep: "Hey gorgeous! Ready to prepare for your next encounter? Tell me about the person you're interested in, and let's get you feeling confident and irresistible.",
    roleplay: "Ooh, practice time! I love this. Tell me the scenario — who are you about to talk to? I'll play the part, and we'll make sure you're smooth, charming, and totally yourself.",
    reflect: "Hey you! How did things go? I want to hear everything — the good, the awkward, the butterflies. Let's celebrate your wins and figure out what to try next time.",
    date_idea: "Date planning mode activated! Tell me a bit about your date — what are they into? What city are you in? Let's come up with something unforgettable.",
    text_help: "Texting can be tricky, but that's why you've got me! Show me what you're working with, and let's make your messages sparkle with personality.",
  };
  const greeting = greetingMap[mode] || "Hey there! I'm Saphira, your dating energy coach. What would you like to work on today?";

  const privilegeExpireTime = Math.floor(Date.now() / 1000) + 3600;
  const uniqueSuffix = Date.now().toString(36);

  try {
    const agentToken = RtcTokenBuilder.buildTokenWithUid(
      AGORA_APP_ID,
      AGORA_APP_CERTIFICATE,
      channelName,
      0,
      RtcRole.PUBLISHER,
      privilegeExpireTime,
      privilegeExpireTime
    );

    const llmProxyUrl = `https://${PUBLIC_DOMAIN}/api/agora/llm-proxy/chat/completions?conversationId=${conversationId}`;
    const elevenLabsKey = process.env.ELEVENLABS_API_KEY || "";
    console.log("[Agent Start] LLM proxy URL host:", new URL(llmProxyUrl).host);
    console.log("[Agent Start] ElevenLabs key present:", !!elevenLabsKey);
    console.log("[Agent Start] LLM proxy secret present:", !!LLM_PROXY_SECRET);

    const agentConfig = {
      name: `saphira-${conversationId}-${uniqueSuffix}`,
      properties: {
        channel: channelName,
        token: agentToken,
        agent_rtc_uid: "0",
        remote_rtc_uids: ["*"],
        enable_aivad: true,
        advanced_features: {
          enable_aivad: true,
        },
        asr: {
          language: "en-US",
          vendor: "ares",
        },
        llm: {
          url: llmProxyUrl,
          api_key: LLM_PROXY_SECRET,
          model: "gpt-4o-mini",
          max_tokens: 1024,
          system_messages: [
            {
              role: "system",
              content: systemPrompt,
            },
          ],
          greeting_message: greeting,
          failure_message: "Hmm, I didn't quite catch that. Could you say it again?",
          max_history: 10,
          params: {
            model: "gpt-4o-mini",
          },
        },
        tts: {
          vendor: "elevenlabs",
          params: {
            key: elevenLabsKey,
            voice_id: "YphE1UsWvyKynNBCblPM",
            model_id: "eleven_turbo_v2",
          },
        },
        turn_detection: {
          silence_duration_ms: 600,
        },
      },
    };

    const credentials = getAgoraCredentials();
    let agoraRes = await fetch(
      `https://api.agora.io/api/conversational-ai-agent/v2/projects/${AGORA_APP_ID}/join`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Basic ${credentials}`,
        },
        body: JSON.stringify(agentConfig),
      }
    );

    if (agoraRes.status === 409) {
      const conflictData = await agoraRes.json() as { agent_id?: string };
      if (conflictData.agent_id) {
        console.log("Cleaning up conflicting Agora agent:", conflictData.agent_id);
        try {
          await stopAgoraAgent(conflictData.agent_id);
        } catch {}
        await new Promise(r => setTimeout(r, 1000));

        agentConfig.name = `saphira-${conversationId}-${Date.now().toString(36)}`;
        agoraRes = await fetch(
          `https://api.agora.io/api/conversational-ai-agent/v2/projects/${AGORA_APP_ID}/join`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Basic ${credentials}`,
            },
            body: JSON.stringify(agentConfig),
          }
        );
      }
    }

    if (!agoraRes.ok) {
      const errorBody = await agoraRes.text();
      console.error("Agora agent start failed:", agoraRes.status, errorBody);
      res.status(502).json({ error: "Failed to start voice agent" });
      return;
    }

    const data = await agoraRes.json() as { agent_id?: string };
    console.log("Agora agent start response:", JSON.stringify(data));
    const agentId = data.agent_id;
    if (!agentId) {
      console.error("Agora agent start returned no agent_id:", data);
      res.status(502).json({ error: "Voice agent started but returned no session ID" });
      return;
    }

    activeAgents.set(conversationId, {
      agentId,
      channelName,
      userId: req.user!.id,
      lastActivity: Date.now(),
    });

    trackEvent(req.user!.id, "voice_session_started", { conversationId, mode });

    res.json({ agentId, channelName, greeting });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Unknown error";
    console.error("Agora agent start error:", message);
    res.status(500).json({ error: "Failed to start voice agent" });
  }
});

router.post("/agora/agent/stop", async (req, res): Promise<void> => {
  if (!requireAuth(req, res)) return;

  const { conversationId, messages: transcriptMessages } = req.body;
  if (!conversationId) {
    res.status(400).json({ error: "conversationId is required" });
    return;
  }

  const [conversation] = await db.select().from(conversationsTable)
    .where(eq(conversationsTable.id, conversationId));
  if (!conversation) {
    res.status(404).json({ error: "Conversation not found" });
    return;
  }
  if (conversation.userId !== req.user!.id) {
    res.status(403).json({ error: "Forbidden" });
    return;
  }

  const session = activeAgents.get(conversationId);

  if (session && session.userId === req.user!.id) {
    try {
      await stopAgoraAgent(session.agentId);
    } catch (err) {
      console.error("Failed to stop Agora agent:", err);
    }
    activeAgents.delete(conversationId);
  }

  trackEvent(req.user!.id, "voice_session_ended", { conversationId });

  if (transcriptMessages && Array.isArray(transcriptMessages) && transcriptMessages.length > 0) {
    const dbMessages = transcriptMessages
      .filter((m: { role?: string; content?: string }) => m.role && m.content && m.content.trim())
      .map((m: { role: string; content: string }) => ({
        conversationId: Number(conversationId),
        role: m.role === "assistant" ? "assistant" : "user",
        content: m.content.trim(),
      }));
    if (dbMessages.length > 0) {
      await db.insert(messagesTable).values(dbMessages);
    }
  }

  res.json({ stopped: true });
});

export default router;
