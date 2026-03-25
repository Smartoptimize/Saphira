import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, usersTable, archetypesTable, conversationsTable, messagesTable } from "@workspace/db";
import agoraToken from "agora-token";
const { RtcTokenBuilder, RtcRole } = agoraToken;
import { SAPHIRA_SYSTEM_PROMPT, getSaphiraModePrompt } from "../lib/saphiraPrompt";

const router: IRouter = Router();

const AGORA_APP_ID = process.env.AGORA_APP_ID || "";
const AGORA_APP_CERTIFICATE = process.env.AGORA_APP_CERTIFICATE || "";
const AGORA_API_KEY = process.env.AGORA_API_KEY || "";
const AGORA_API_SECRET = process.env.AGORA_API_SECRET || "";
const OPENAI_BASE_URL = process.env.AI_INTEGRATIONS_OPENAI_BASE_URL || "";
const OPENAI_API_KEY = process.env.AI_INTEGRATIONS_OPENAI_API_KEY || "";

interface ActiveSession {
  agentId: string;
  channelName: string;
  userId: string;
}
const activeAgents = new Map<number, ActiveSession>();

function requireAuth(req: Express.Request, res: import("express").Response): boolean {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return false;
  }
  return true;
}

function validateAgoraTokenConfig(res: import("express").Response): boolean {
  if (!AGORA_APP_ID || !AGORA_APP_CERTIFICATE) {
    res.status(500).json({ error: "Agora credentials not configured" });
    return false;
  }
  return true;
}

function validateAgoraAgentConfig(res: import("express").Response): boolean {
  if (!AGORA_APP_ID || !AGORA_APP_CERTIFICATE || !AGORA_API_KEY || !AGORA_API_SECRET) {
    res.status(500).json({ error: "Agora credentials not configured" });
    return false;
  }
  if (!OPENAI_BASE_URL || !OPENAI_API_KEY) {
    res.status(500).json({ error: "LLM credentials not configured" });
    return false;
  }
  return true;
}

function generateChannelName(conversationId: number, userId: string): string {
  const hash = Buffer.from(`${userId}-${conversationId}`).toString("base64url").slice(0, 12);
  return `saphira-${conversationId}-${hash}`;
}

router.post("/agora/token", async (req, res): Promise<void> => {
  if (!requireAuth(req, res)) return;
  if (!validateAgoraTokenConfig(res)) return;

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

router.post("/agora/agent/start", async (req, res): Promise<void> => {
  if (!requireAuth(req, res)) return;
  if (!validateAgoraAgentConfig(res)) return;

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
      const credentials = Buffer.from(`${AGORA_API_KEY}:${AGORA_API_SECRET}`).toString("base64");
      await fetch(
        `https://api.agora.io/api/conversational-ai-agent/v2/projects/${AGORA_APP_ID}/agents/${existingSession.agentId}/leave`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Basic ${credentials}`,
          },
        }
      );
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

    const agentConfig = {
      name: `saphira-${conversationId}`,
      properties: {
        channel: channelName,
        token: agentToken,
        agent_rtc_uid: "0",
        remote_rtc_uids: ["*"],
        enable_aivad: true,
        advanced_features: {
          enable_aivad: true,
        },
        llm: {
          url: OPENAI_BASE_URL.replace(/\/$/, "") + "/chat/completions",
          api_key: OPENAI_API_KEY,
          model: "gpt-4o-mini",
          max_tokens: 1024,
          system_messages: [
            {
              role: "system",
              content: systemPrompt,
            },
          ],
          greeting_message: greeting,
        },
        tts: {
          vendor: "microsoft",
          params: {
            key: process.env.AZURE_TTS_KEY || "",
            region: process.env.AZURE_TTS_REGION || "eastus",
            voice_name: "en-US-JennyNeural",
            rate: 1.0,
            volume: 80,
          },
        },
        vad: {
          silence_duration_ms: 600,
          speech_duration_ms: 10000,
        },
      },
    };

    const credentials = Buffer.from(`${AGORA_API_KEY}:${AGORA_API_SECRET}`).toString("base64");
    const agoraRes = await fetch(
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

    if (!agoraRes.ok) {
      const errorBody = await agoraRes.text();
      console.error("Agora agent start failed:", agoraRes.status, errorBody);
      res.status(502).json({ error: "Failed to start voice agent" });
      return;
    }

    const data = await agoraRes.json() as { agent_id?: string };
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
    });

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
      const credentials = Buffer.from(`${AGORA_API_KEY}:${AGORA_API_SECRET}`).toString("base64");
      await fetch(
        `https://api.agora.io/api/conversational-ai-agent/v2/projects/${AGORA_APP_ID}/agents/${session.agentId}/leave`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Basic ${credentials}`,
          },
        }
      );
    } catch (err) {
      console.error("Failed to stop Agora agent:", err);
    }
    activeAgents.delete(conversationId);
  }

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
