import { Router, type IRouter } from "express";
import { eq, desc } from "drizzle-orm";
import { db, usersTable, archetypesTable } from "@workspace/db";
import { conversationsTable } from "@workspace/db";
import { messagesTable } from "@workspace/db";
import { openai } from "@workspace/integrations-openai-ai-server";
import { ensureCompatibleFormat, textToSpeechStream } from "@workspace/integrations-openai-ai-server/audio";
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

const router: IRouter = Router();

function requireAuth(req: Express.Request, res: import("express").Response): boolean {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return false;
  }
  return true;
}

router.get("/openai/conversations", async (req, res): Promise<void> => {
  if (!requireAuth(req, res)) return;

  const convos = await db.select().from(conversationsTable)
    .where(eq(conversationsTable.userId, req.user!.id))
    .orderBy(desc(conversationsTable.createdAt));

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

router.post("/openai/conversations/:id/messages", async (req, res): Promise<void> => {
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

router.post("/openai/conversations/:id/voice-messages", async (req, res): Promise<void> => {
  if (!requireAuth(req, res)) return;

  const id = parseInt(req.params.id, 10);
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

  const previousMessages = await db.select().from(messagesTable)
    .where(eq(messagesTable.conversationId, id))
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

  const chatMessages: Array<any> = [
    { role: "system", content: SAPHIRA_SYSTEM_PROMPT + archetypeContext + "\n\n" + getSaphiraModePrompt(mode) },
    ...previousMessages.map(m => ({
      role: m.role as "user" | "assistant",
      content: m.content,
    })),
    {
      role: "user",
      content: [
        { type: "input_audio", input_audio: { data: buffer.toString("base64"), format } },
      ],
    },
  ];

  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");

  let assistantTranscript = "";
  let userTranscript = req.body.userTranscript || "";

  try {
    const stream = await openai.chat.completions.create({
      model: "gpt-audio",
      modalities: ["text", "audio"],
      audio: { voice: "shimmer", format: "pcm16" },
      messages: chatMessages,
      stream: true,
    });

    for await (const chunk of stream) {
      const delta = (chunk.choices?.[0]?.delta as any);
      if (!delta) continue;
      if (delta?.audio?.transcript) {
        assistantTranscript += delta.audio.transcript;
        res.write(`data: ${JSON.stringify({ type: "transcript", data: delta.audio.transcript })}\n\n`);
      }
      if (delta?.audio?.data) {
        res.write(`data: ${JSON.stringify({ type: "audio", data: delta.audio.data })}\n\n`);
      }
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

  const { text } = req.body;
  if (!text || typeof text !== "string") {
    res.status(400).json({ error: "Missing text" });
    return;
  }

  const MAX_TTS_LENGTH = 2000;
  if (text.length > MAX_TTS_LENGTH) {
    res.status(413).json({ error: "Text too long (max 2000 characters)" });
    return;
  }

  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");

  try {
    const stream = await textToSpeechStream(text, "shimmer");

    for await (const audioChunk of stream) {
      res.write(`data: ${JSON.stringify({ type: "audio", data: audioChunk })}\n\n`);
    }

    res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
    res.end();
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Unknown error";
    console.error("TTS error:", message);
    res.write(`data: ${JSON.stringify({ error: "Failed to generate speech" })}\n\n`);
    res.end();
  }
});

export default router;
