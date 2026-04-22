import { Router, type IRouter } from "express";
import { eq, desc } from "drizzle-orm";
import { db, usersTable, archetypesTable } from "@workspace/db";
import { conversationsTable } from "@workspace/db";
import { messagesTable } from "@workspace/db";
import { openai } from "@workspace/integrations-openai-ai-server";
import { ensureCompatibleFormat, voiceChatStream, speechToText, textToSpeechStream } from "@workspace/integrations-openai-ai-server/audio";
import {
  ListOpenaiConversationsResponse,
  CreateOpenaiConversationBody,
  GetOpenaiConversationParams,
  GetOpenaiConversationResponse,
  DeleteOpenaiConversationParams,
  ListOpenaiMessagesParams,
  ListOpenaiMessagesResponse,
  SendOpenaiMessageParams,
  SendOpenaiMessageBody,
} from "@workspace/api-zod";
import { SAPHIRA_SYSTEM_PROMPT, getSaphiraModePrompt } from "../lib/saphiraPrompt";
import { chatLimiter, voiceLimiter } from "../middlewares/rateLimits";
import { moderateText } from "../lib/moderation";

const router: IRouter = Router();

function requireAuth(req: Express.Request, res: import("express").Response): boolean {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return false;
  }
  return true;
}

const PREP_SESSIONS = [
  {
    title: "First Date Confidence Boost",
    mode: "prep" as const,
    greeting: "Hey gorgeous! Let's get you feeling unstoppable for your date. Tell me about the person you're meeting — what do you know about them so far? We'll build a game plan that feels totally natural and uniquely you.",
  },
  {
    title: "Texting & Opener Practice",
    mode: "prep" as const,
    greeting: "Time to level up your text game! Whether it's a first message on an app or a follow-up after meeting someone, I'm here to help you craft something that sounds like you — only even more magnetic. What's the situation?",
  },
  {
    title: "Approach & Conversation Skills",
    mode: "prep" as const,
    greeting: "Let's work on your real-world conversation skills! Whether you want to feel more confident walking up to someone or just keep a conversation flowing, we'll practice together. What scenario are you prepping for?",
  },
];

router.get("/openai/conversations", async (req, res): Promise<void> => {
  if (!requireAuth(req, res)) return;

  let convos = await db.select().from(conversationsTable)
    .where(eq(conversationsTable.userId, req.user!.id))
    .orderBy(desc(conversationsTable.createdAt));

  if (convos.length === 0) {
    for (const session of PREP_SESSIONS) {
      const [conv] = await db.insert(conversationsTable).values({
        userId: req.user!.id,
        title: session.title,
        mode: session.mode,
      }).returning();

      await db.insert(messagesTable).values({
        conversationId: conv.id,
        role: "assistant",
        content: session.greeting,
      });
    }

    convos = await db.select().from(conversationsTable)
      .where(eq(conversationsTable.userId, req.user!.id))
      .orderBy(desc(conversationsTable.createdAt));
  }

  res.json(ListOpenaiConversationsResponse.parse(convos.map(c => ({
    ...c,
    createdAt: c.createdAt instanceof Date ? c.createdAt.toISOString() : c.createdAt,
  }))));
});

router.post("/openai/conversations", async (req, res): Promise<void> => {
  if (!requireAuth(req, res)) return;

  const parsed = CreateOpenaiConversationBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [conversation] = await db.insert(conversationsTable).values({
    userId: req.user!.id,
    title: parsed.data.title,
    mode: parsed.data.mode,
  }).returning();

  res.status(201).json(conversation);
});

router.get("/openai/conversations/:id", async (req, res): Promise<void> => {
  if (!requireAuth(req, res)) return;

  const params = GetOpenaiConversationParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [conversation] = await db.select().from(conversationsTable).where(eq(conversationsTable.id, params.data.id));
  if (!conversation) {
    res.status(404).json({ error: "Conversation not found" });
    return;
  }

  if (conversation.userId !== req.user!.id) {
    res.status(403).json({ error: "Forbidden" });
    return;
  }

  const messages = await db.select().from(messagesTable)
    .where(eq(messagesTable.conversationId, params.data.id))
    .orderBy(messagesTable.createdAt);

  res.json(GetOpenaiConversationResponse.parse({
    ...conversation,
    createdAt: conversation.createdAt instanceof Date ? conversation.createdAt.toISOString() : conversation.createdAt,
    messages: messages.map(m => ({
      ...m,
      createdAt: m.createdAt instanceof Date ? m.createdAt.toISOString() : m.createdAt,
    })),
  }));
});

router.delete("/openai/conversations/:id", async (req, res): Promise<void> => {
  if (!requireAuth(req, res)) return;

  const params = DeleteOpenaiConversationParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [conversation] = await db.select().from(conversationsTable).where(eq(conversationsTable.id, params.data.id));
  if (!conversation) {
    res.status(404).json({ error: "Conversation not found" });
    return;
  }

  if (conversation.userId !== req.user!.id) {
    res.status(403).json({ error: "Forbidden" });
    return;
  }

  await db.delete(messagesTable).where(eq(messagesTable.conversationId, params.data.id));
  await db.delete(conversationsTable).where(eq(conversationsTable.id, params.data.id));

  res.sendStatus(204);
});

router.get("/openai/conversations/:id/messages", async (req, res): Promise<void> => {
  if (!requireAuth(req, res)) return;

  const params = ListOpenaiMessagesParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [conversation] = await db.select().from(conversationsTable).where(eq(conversationsTable.id, params.data.id));
  if (!conversation) {
    res.status(404).json({ error: "Conversation not found" });
    return;
  }

  if (conversation.userId !== req.user!.id) {
    res.status(403).json({ error: "Forbidden" });
    return;
  }

  const messages = await db.select().from(messagesTable)
    .where(eq(messagesTable.conversationId, params.data.id))
    .orderBy(messagesTable.createdAt);

  res.json(ListOpenaiMessagesResponse.parse(messages));
});

router.post("/openai/conversations/:id/messages", chatLimiter, async (req, res): Promise<void> => {
  if (!requireAuth(req, res)) return;

  const params = SendOpenaiMessageParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const body = SendOpenaiMessageBody.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: body.error.message });
    return;
  }

  const [conversation] = await db.select().from(conversationsTable).where(eq(conversationsTable.id, params.data.id));
  if (!conversation) {
    res.status(404).json({ error: "Conversation not found" });
    return;
  }

  if (conversation.userId !== req.user!.id) {
    res.status(403).json({ error: "Forbidden" });
    return;
  }

  // Moderation: block flagged inbound user content.
  const moderation = await moderateText(body.data.content);
  if (moderation.flagged) {
    console.warn(`[Moderation] Blocked chat message user=${req.user!.id} convo=${params.data.id} categories=${moderation.categories?.join(",")}`);
    res.status(400).json({ error: "Your message was flagged by our content policy and cannot be sent.", categories: moderation.categories });
    return;
  }

  await db.insert(messagesTable).values({
    conversationId: params.data.id,
    role: "user",
    content: body.data.content,
  });

  const previousMessages = await db.select().from(messagesTable)
    .where(eq(messagesTable.conversationId, params.data.id))
    .orderBy(messagesTable.createdAt);

  const mode = conversation.mode || "general";

  let archetypeContext = "";
  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, req.user!.id));
  if (user?.archetypeId) {
    const [archetype] = await db.select().from(archetypesTable).where(eq(archetypesTable.id, user.archetypeId));
    if (archetype) {
      archetypeContext = `\n\nThe user's flirting archetype is: ${archetype.name}. ${archetype.description}. Their strengths: ${archetype.strengths}. Growth edges: ${archetype.growthEdges}.`;
    }
  }

  const chatMessages: Array<{ role: "system" | "user" | "assistant"; content: string }> = [
    { role: "system", content: SAPHIRA_SYSTEM_PROMPT + archetypeContext + "\n\n" + getSaphiraModePrompt(mode) },
    ...previousMessages.map(m => ({
      role: m.role as "user" | "assistant",
      content: m.content,
    })),
  ];

  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");

  let fullResponse = "";

  try {
    const stream = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      max_completion_tokens: 8192,
      messages: chatMessages,
      stream: true,
    });

    for await (const chunk of stream) {
      const content = chunk.choices[0]?.delta?.content;
      if (content) {
        fullResponse += content;
        res.write(`data: ${JSON.stringify({ content })}\n\n`);
      }
    }

    await db.insert(messagesTable).values({
      conversationId: params.data.id,
      role: "assistant",
      content: fullResponse,
    });

    res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
    res.end();
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Unknown error";
    console.error("OpenAI streaming error:", message);
    res.write(`data: ${JSON.stringify({ error: "Failed to generate response" })}\n\n`);
    res.end();
  }
});

router.post("/openai/conversations/:id/voice-messages", voiceLimiter, async (req, res): Promise<void> => {
  if (!requireAuth(req, res)) return;

  const id = parseInt(String(req.params.id), 10);
  if (isNaN(id)) {
    res.status(400).json({ error: "Invalid conversation ID" });
    return;
  }

  const [conversation] = await db.select().from(conversationsTable).where(eq(conversationsTable.id, id));
  if (!conversation) {
    res.status(404).json({ error: "Conversation not found" });
    return;
  }

  if (conversation.userId !== req.user!.id) {
    res.status(403).json({ error: "Forbidden" });
    return;
  }

  const audioBase64 = req.body.audio;
  if (!audioBase64 || typeof audioBase64 !== "string") {
    res.status(400).json({ error: "Missing audio data" });
    return;
  }

  const MAX_AUDIO_SIZE = 5 * 1024 * 1024;
  if (audioBase64.length > MAX_AUDIO_SIZE) {
    res.status(413).json({ error: "Audio data too large (max 5MB)" });
    return;
  }

  const audioBuffer = Buffer.from(audioBase64, "base64");
  const { buffer, format } = await ensureCompatibleFormat(audioBuffer);

  const [previousMessages, userData] = await Promise.all([
    db.select().from(messagesTable)
      .where(eq(messagesTable.conversationId, id))
      .orderBy(messagesTable.createdAt),
    db.select().from(usersTable).where(eq(usersTable.id, req.user!.id)),
  ]);

  const mode = conversation.mode || "general";

  let archetypeContext = "";
  const user = userData[0];
  if (user?.archetypeId) {
    const [archetype] = await db.select().from(archetypesTable).where(eq(archetypesTable.id, user.archetypeId));
    if (archetype) {
      archetypeContext = `\n\nThe user's flirting archetype is: ${archetype.name}. ${archetype.description}. Their strengths: ${archetype.strengths}. Growth edges: ${archetype.growthEdges}.`;
    }
  }

  const contextMessages: Array<{ role: "system" | "user" | "assistant"; content: string }> = [
    { role: "system", content: SAPHIRA_SYSTEM_PROMPT + archetypeContext + "\n\n" + getSaphiraModePrompt(mode) },
    ...previousMessages.map(m => ({
      role: m.role as "user" | "assistant",
      content: m.content,
    })),
  ];

  let userTranscript = "";
  try {
    userTranscript = await speechToText(buffer, format === "mp3" ? "mp3" : "wav");
  } catch (err) {
    console.error("User transcription failed, continuing without:", err);
  }

  if (userTranscript) {
    const moderation = await moderateText(userTranscript);
    if (moderation.flagged) {
      console.warn(`[Moderation] Blocked voice message user=${req.user!.id} convo=${id} categories=${moderation.categories?.join(",")}`);
      res.status(400).json({ error: "Your message was flagged by our content policy and cannot be processed.", categories: moderation.categories });
      return;
    }
  }

  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");

  if (userTranscript) {
    res.write(`data: ${JSON.stringify({ type: "user_transcript", data: userTranscript })}\n\n`);
  }

  let assistantTranscript = "";

  try {
    const stream = await voiceChatStream({
      audioBuffer: buffer,
      voice: "shimmer",
      inputFormat: format === "mp3" ? "mp3" : "wav",
      contextMessages,
    });

    for await (const event of stream) {
      if (event.type === "transcript") {
        assistantTranscript += event.data;
      }
      res.write(`data: ${JSON.stringify(event)}\n\n`);
    }

    await db.insert(messagesTable).values([
      { conversationId: id, role: "user", content: userTranscript || "[voice message]" },
      { conversationId: id, role: "assistant", content: assistantTranscript },
    ]);

    res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
    res.end();
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Unknown error";
    console.error("Voice streaming error:", message);
    res.write(`data: ${JSON.stringify({ error: "Failed to process voice message" })}\n\n`);
    res.end();
  }
});

router.post("/openai/tts", async (req, res): Promise<void> => {
  if (!requireAuth(req, res)) return;

  const text = String(req.body?.text ?? "").trim();
  if (!text) {
    res.status(400).json({ error: "text is required" });
    return;
  }
  if (text.length > 2000) {
    res.status(413).json({ error: "Text too long" });
    return;
  }

  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");

  try {
    const stream = await textToSpeechStream(text, "shimmer");
    let seq = 0;
    for await (const chunk of stream) {
      res.write(`data: ${JSON.stringify({ type: "audio", seq, audio: chunk })}\n\n`);
      seq += 1;
    }
    res.write(`data: ${JSON.stringify({ type: "done" })}\n\n`);
    res.end();
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Unknown error";
    console.error("TTS streaming error:", message);
    res.write(`data: ${JSON.stringify({ error: "Failed to synthesize speech" })}\n\n`);
    res.end();
  }
});

export default router;
