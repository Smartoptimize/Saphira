import React, { useState, useRef, useEffect, useCallback } from "react";
import {
  useListOpenaiConversations,
  useCreateOpenaiConversation,
  useGetOpenaiConversation,
  useGetAgoraToken,
  useStartAgoraAgent,
  useStopAgoraAgent,
} from "@workspace/api-client-react";
import { useChatStream } from "@/hooks/use-chat-stream";
import { useAgora, type TranscriptMessage } from "@/hooks/use-agora";
import { Card, Button, Input, AnimatedSection } from "@/components/ui";
import { ReportButton } from "@/components/ReportButton";
import { Sparkles, MessageSquare, Send, Plus, Loader2, Mic, MicOff, Volume2, Keyboard, Phone, PhoneOff } from "lucide-react";
import ReactMarkdown from "react-markdown";
import { cn } from "@/lib/utils";
import { motion, AnimatePresence } from "framer-motion";

const MODES = [
  { label: "Prep", value: "prep" },
  { label: "Roleplay", value: "roleplay" },
  { label: "Reflect", value: "reflect" },
  { label: "Date Idea", value: "date_idea" },
  { label: "Text Help", value: "text_help" },
];

function SaphiraOrb({ volume, isSpeaking, isConnected }: { volume: number; isSpeaking: boolean; isConnected: boolean }) {
  const scale = 1 + volume * 0.4;
  const glowIntensity = isSpeaking ? 0.6 + volume * 0.4 : 0.3;

  return (
    <div className="relative flex items-center justify-center">
      <motion.div
        className="absolute w-48 h-48 rounded-full"
        animate={{
          scale: isConnected ? [1, 1.15, 1] : 1,
          opacity: isConnected ? [0.2, 0.35, 0.2] : 0.1,
        }}
        transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
        style={{
          background: "radial-gradient(circle, rgba(236,72,153,0.3) 0%, transparent 70%)",
        }}
      />
      <motion.div
        className="absolute w-36 h-36 rounded-full"
        animate={{
          scale: isConnected ? [1, 1.1, 1] : 1,
          opacity: isConnected ? [0.3, 0.5, 0.3] : 0.15,
        }}
        transition={{ duration: 2.5, repeat: Infinity, ease: "easeInOut", delay: 0.3 }}
        style={{
          background: "radial-gradient(circle, rgba(168,85,247,0.4) 0%, transparent 70%)",
        }}
      />
      <motion.div
        className="w-28 h-28 rounded-full flex items-center justify-center relative z-10"
        animate={{
          scale: isConnected ? scale : 1,
        }}
        transition={{ duration: 0.15, ease: "easeOut" }}
        style={{
          background: `radial-gradient(circle at 35% 35%, rgba(236,72,153,${glowIntensity}) 0%, rgba(168,85,247,${glowIntensity * 0.8}) 40%, rgba(120,60,200,${glowIntensity * 0.5}) 70%, rgba(60,20,120,0.3) 100%)`,
          boxShadow: isSpeaking
            ? `0 0 ${30 + volume * 40}px rgba(236,72,153,${0.3 + volume * 0.3}), 0 0 ${60 + volume * 60}px rgba(168,85,247,${0.2 + volume * 0.2})`
            : isConnected
              ? "0 0 30px rgba(236,72,153,0.2), 0 0 60px rgba(168,85,247,0.1)"
              : "0 0 20px rgba(236,72,153,0.1)",
        }}
      >
        {isSpeaking && (
          <div className="flex items-center gap-1">
            {[0, 1, 2, 3, 4].map((i) => (
              <motion.div
                key={i}
                className="w-1 bg-white/80 rounded-full"
                animate={{
                  height: [4, 8 + volume * 20, 4],
                }}
                transition={{
                  duration: 0.4 + i * 0.1,
                  repeat: Infinity,
                  ease: "easeInOut",
                  delay: i * 0.08,
                }}
              />
            ))}
          </div>
        )}
        {!isSpeaking && isConnected && (
          <div className="w-3 h-3 rounded-full bg-white/40 animate-pulse" />
        )}
        {!isConnected && (
          <Sparkles className="w-8 h-8 text-white/50" />
        )}
      </motion.div>
    </div>
  );
}

export default function Coach() {
  const { data: conversations, refetch: refetchConversations } = useListOpenaiConversations();
  const createMutation = useCreateOpenaiConversation();
  const getTokenMutation = useGetAgoraToken();
  const startAgentMutation = useStartAgoraAgent();
  const stopAgentMutation = useStopAgoraAgent();

  const [activeId, setActiveId] = useState<number | null>(null);
  const [input, setInput] = useState("");
  const [activeMode, setActiveMode] = useState(MODES[0]);
  const [isVoiceMode, setIsVoiceMode] = useState(true);
  const [agentVolume, setAgentVolume] = useState(0);
  const [agentSpeaking, setAgentSpeaking] = useState(false);
  const [voiceTranscript, setVoiceTranscript] = useState<Array<{ role: string; content: string }>>([]);
  const voiceTranscriptRef = useRef(voiceTranscript);
  voiceTranscriptRef.current = voiceTranscript;

  const activeSessionRef = useRef<{ conversationId: number; agentId: string } | null>(null);

  const { data: activeConversation, isLoading: isLoadingConv } = useGetOpenaiConversation(activeId as number, { query: { queryKey: ["/api/openai/conversations", activeId], enabled: !!activeId } });
  const { messages, setMessages, sendMessage, isStreaming } = useChatStream(activeId);
  const endOfMessagesRef = useRef<HTMLDivElement>(null);

  const handleTranscriptUpdate = useCallback((msg: TranscriptMessage) => {
    setVoiceTranscript(prev => {
      if (!msg.isFinal) {
        const lastIdx = prev.length - 1;
        if (lastIdx >= 0 && prev[lastIdx].role === msg.role) {
          const updated = [...prev];
          updated[lastIdx] = { role: msg.role, content: msg.content };
          return updated;
        }
        return [...prev, { role: msg.role, content: msg.content }];
      }

      const lastIdx = prev.length - 1;
      if (lastIdx >= 0 && prev[lastIdx].role === msg.role) {
        const updated = [...prev];
        updated[lastIdx] = { role: msg.role, content: msg.content };
        return updated;
      }
      return [...prev, { role: msg.role, content: msg.content }];
    });
  }, []);

  const agora = useAgora({
    onAgentVolumeChange: setAgentVolume,
    onAgentSpeakingChange: setAgentSpeaking,
    onTranscriptUpdate: handleTranscriptUpdate,
  });

  useEffect(() => {
    if (activeConversation?.messages) {
      setMessages(activeConversation.messages.map(m => ({ role: m.role as 'user' | 'assistant', content: m.content })));
    }
  }, [activeConversation, setMessages]);

  useEffect(() => {
    endOfMessagesRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isStreaming, voiceTranscript]);

  useEffect(() => {
    const handleBeforeUnload = () => {
      const session = activeSessionRef.current;
      if (session) {
        navigator.sendBeacon(
          "/api/agora/agent/stop",
          new Blob(
            [JSON.stringify({ conversationId: session.conversationId, messages: voiceTranscriptRef.current })],
            { type: "application/json" }
          )
        );
      }
    };

    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => {
      window.removeEventListener("beforeunload", handleBeforeUnload);
      const session = activeSessionRef.current;
      if (session) {
        navigator.sendBeacon(
          "/api/agora/agent/stop",
          new Blob(
            [JSON.stringify({ conversationId: session.conversationId, messages: voiceTranscriptRef.current })],
            { type: "application/json" }
          )
        );
      }
    };
  }, []);

  const handleStartVoiceSession = useCallback(async (conversationId: number) => {
    const uid = Math.floor(Math.random() * 100000) + 1;

    try {
      const tokenRes = await getTokenMutation.mutateAsync({ data: { conversationId, uid } });

      const agentRes = await startAgentMutation.mutateAsync({
        data: { conversationId },
      });

      activeSessionRef.current = { conversationId, agentId: agentRes.agentId };
      setVoiceTranscript([{ role: "assistant", content: agentRes.greeting }]);

      try {
        await agora.join(tokenRes.appId, tokenRes.channelName, tokenRes.token, uid);
      } catch (joinErr) {
        console.error("RTC join failed, cleaning up agent:", joinErr);
        try {
          await stopAgentMutation.mutateAsync({
            data: { conversationId, messages: [] },
          });
        } catch {}
        activeSessionRef.current = null;
        setVoiceTranscript([]);
        throw joinErr;
      }
    } catch (err) {
      console.error("Failed to start voice session:", err);
      await agora.leave();
    }
  }, [agora, getTokenMutation, startAgentMutation, stopAgentMutation]);

  const handleEndVoiceSession = useCallback(async () => {
    const session = activeSessionRef.current;
    if (!session) return;

    try {
      await stopAgentMutation.mutateAsync({
        data: {
          conversationId: session.conversationId,
          messages: voiceTranscriptRef.current,
        },
      });
    } catch (err) {
      console.error("Failed to stop agent:", err);
    }

    await agora.leave();
    activeSessionRef.current = null;
    setVoiceTranscript([]);
    setIsVoiceMode(true);
    refetchConversations();
  }, [agora, stopAgentMutation, refetchConversations]);

  const handleNewChat = () => {
    createMutation.mutate({ data: { title: `${activeMode.label} Session`, mode: activeMode.value as "prep" | "roleplay" | "reflect" | "date_idea" | "text_help" } }, {
      onSuccess: (res) => {
        refetchConversations();
        setActiveId(res.id);
        setMessages([]);
        setVoiceTranscript([]);

        if (isVoiceMode) {
          handleStartVoiceSession(res.id);
        } else {
          sendMessage(`[System Note: The user wants to start a new session in "${activeMode.value}" mode. Please introduce yourself playfully and ask how you can help with their ${activeMode.label.toLowerCase()}.]`);
        }
      }
    });
  };

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || isStreaming) return;
    sendMessage(input);
    setInput("");
  };

  const isAgoraConnected = agora.state === "connected";
  const isAgoraConnecting = agora.state === "connecting";

  return (
    <div className="h-[calc(100vh-8rem)] flex gap-6">
      <Card glass className="w-80 hidden lg:flex flex-col border-white/5 rounded-3xl overflow-hidden shadow-2xl">
        <div className="p-4 border-b border-white/5 bg-white/5">
          <Button onClick={handleNewChat} disabled={createMutation.isPending || isAgoraConnected} className="w-full justify-start rounded-xl" variant="glass">
            {createMutation.isPending ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Plus className="w-4 h-4 mr-2" />}
            New Session
          </Button>
        </div>
        <div className="flex-1 overflow-y-auto p-2 space-y-1">
          {conversations?.map((conv) => (
            <button
              key={conv.id}
              onClick={() => {
                if (!isAgoraConnected) setActiveId(conv.id);
              }}
              className={cn(
                "w-full text-left p-3 rounded-xl flex items-center gap-3 transition-colors",
                activeId === conv.id ? "bg-primary/20 text-primary" : "hover:bg-white/5 text-foreground/70",
                isAgoraConnected && activeId !== conv.id && "opacity-50 cursor-not-allowed"
              )}
            >
              <MessageSquare className="w-4 h-4 shrink-0" />
              <div className="truncate text-sm font-medium">{conv.title}</div>
            </button>
          ))}
          {conversations?.length === 0 && (
            <div className="p-4 text-center text-sm text-muted-foreground mt-10">
              No conversations yet. Start a new session!
            </div>
          )}
        </div>
      </Card>

      <Card glass className="flex-1 flex flex-col rounded-3xl overflow-hidden shadow-2xl border-white/5 relative">
        <div className="absolute inset-0 bg-[url('/images/hero-bg.png')] bg-cover bg-center opacity-10 mix-blend-screen pointer-events-none" />

        {activeId ? (
          <>
            <div className="h-16 border-b border-white/5 bg-background/50 backdrop-blur-xl flex items-center justify-between px-6 z-10">
              <h3 className="font-semibold">{activeConversation?.title || "Saphira"}</h3>
              <div className="flex items-center gap-3">
                <ReportButton conversationId={activeId} />
                {isAgoraConnected && (
                  <div className="flex items-center gap-2 text-xs text-green-400">
                    <span className="w-2 h-2 rounded-full bg-green-400 animate-pulse" />
                    Live
                  </div>
                )}
                {!isAgoraConnected && (
                  <button
                    onClick={() => setIsVoiceMode(!isVoiceMode)}
                    className={cn(
                      "flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-medium transition-all",
                      isVoiceMode
                        ? "bg-primary/20 text-primary border border-primary/30"
                        : "bg-white/5 text-muted-foreground border border-white/10 hover:bg-white/10"
                    )}
                  >
                    {isVoiceMode ? <Volume2 className="w-3.5 h-3.5" /> : <Keyboard className="w-3.5 h-3.5" />}
                    {isVoiceMode ? "Voice" : "Text"}
                  </button>
                )}
              </div>
            </div>

            {isVoiceMode ? (
              <div className="flex-1 flex flex-col z-10 relative">
                <div className="flex-1 flex flex-col items-center justify-center p-8">
                  <SaphiraOrb
                    volume={agentVolume}
                    isSpeaking={agentSpeaking}
                    isConnected={isAgoraConnected}
                  />

                  <AnimatePresence>
                    {isAgoraConnected && (
                      <motion.p
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0 }}
                        className="mt-6 text-sm text-muted-foreground text-center"
                      >
                        {agentSpeaking ? "Saphira is speaking..." : "Listening to you..."}
                      </motion.p>
                    )}
                  </AnimatePresence>

                  {isAgoraConnecting && (
                    <div className="mt-6 flex items-center gap-2 text-sm text-muted-foreground">
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Connecting...
                    </div>
                  )}

                  {!isAgoraConnected && !isAgoraConnecting && (
                    <p className="mt-6 text-sm text-muted-foreground text-center max-w-sm">
                      Start a voice conversation with Saphira. She'll listen and respond naturally.
                    </p>
                  )}
                </div>

                {voiceTranscript.length > 0 && (
                  <div className="border-t border-white/5 bg-background/50 backdrop-blur-xl max-h-48 overflow-y-auto p-4 space-y-3">
                    {voiceTranscript.map((msg, i) => (
                      <div key={i} className={cn("text-sm", msg.role === "assistant" ? "text-primary/80" : "text-foreground/70")}>
                        <span className="font-medium">{msg.role === "assistant" ? "Saphira" : "You"}:</span>{" "}
                        {msg.content}
                      </div>
                    ))}
                    <div ref={endOfMessagesRef} />
                  </div>
                )}

                <div className="p-4 bg-background/80 backdrop-blur-xl border-t border-white/5">
                  <div className="flex items-center justify-center gap-4">
                    {isAgoraConnected ? (
                      <>
                        <button
                          onClick={agora.toggleMute}
                          className={cn(
                            "w-12 h-12 rounded-full flex items-center justify-center transition-all",
                            agora.isMuted
                              ? "bg-red-500/20 text-red-400 border border-red-500/30"
                              : "bg-white/5 text-white/70 border border-white/10 hover:bg-white/10"
                          )}
                          title={agora.isMuted ? "Unmute" : "Mute"}
                        >
                          {agora.isMuted ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
                        </button>

                        <button
                          onClick={handleEndVoiceSession}
                          disabled={stopAgentMutation.isPending}
                          className="w-14 h-14 rounded-full bg-red-500 hover:bg-red-600 text-white flex items-center justify-center transition-all shadow-lg shadow-red-500/30"
                          title="End Session"
                        >
                          {stopAgentMutation.isPending ? (
                            <Loader2 className="w-6 h-6 animate-spin" />
                          ) : (
                            <PhoneOff className="w-6 h-6" />
                          )}
                        </button>

                        <button
                          onClick={() => setIsVoiceMode(false)}
                          className="w-12 h-12 rounded-full bg-white/5 text-white/70 border border-white/10 hover:bg-white/10 flex items-center justify-center transition-all"
                          title="Switch to text"
                        >
                          <Keyboard className="w-5 h-5" />
                        </button>
                      </>
                    ) : (
                      <>
                        <Button
                          onClick={() => activeId && handleStartVoiceSession(activeId)}
                          disabled={isAgoraConnecting || createMutation.isPending}
                          className="rounded-full px-8"
                          size="lg"
                        >
                          {isAgoraConnecting ? (
                            <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                          ) : (
                            <Phone className="w-5 h-5 mr-2" />
                          )}
                          Start Voice Session
                        </Button>
                        <button
                          onClick={() => setIsVoiceMode(false)}
                          className="p-3 rounded-full bg-white/5 hover:bg-white/10 text-muted-foreground transition-colors"
                          title="Switch to text"
                        >
                          <Keyboard className="w-5 h-5" />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </div>
            ) : (
              <>
                <div className="flex-1 overflow-y-auto p-6 space-y-6 z-10 relative">
                  {isLoadingConv ? (
                    <div className="flex justify-center py-10"><Loader2 className="w-8 h-8 animate-spin text-primary" /></div>
                  ) : (
                    messages.filter(m => !m.content.startsWith('[System Note')).map((msg, i) => (
                      <AnimatedSection key={i} className={cn("flex", msg.role === 'user' ? "justify-end" : "justify-start")}>
                        <div className={cn(
                          "max-w-[80%] rounded-2xl p-4 shadow-md",
                          msg.role === 'user'
                            ? "bg-primary text-primary-foreground rounded-br-sm"
                            : "glass-card rounded-bl-sm prose prose-invert prose-p:leading-relaxed prose-pre:bg-black/50 max-w-2xl"
                        )}>
                          {msg.role === 'assistant' ? (
                            <ReactMarkdown>{msg.content || '...'}</ReactMarkdown>
                          ) : (
                            <p>{msg.content}</p>
                          )}
                        </div>
                      </AnimatedSection>
                    ))
                  )}
                  <div ref={endOfMessagesRef} />
                </div>

                {isAgoraConnected && (
                  <div className="px-4 py-3 bg-primary/10 border-t border-primary/20 z-10 flex items-center justify-between">
                    <div className="flex items-center gap-2 text-sm text-primary">
                      <span className="w-2 h-2 rounded-full bg-green-400 animate-pulse" />
                      Voice session active
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => setIsVoiceMode(true)}
                        className="px-3 py-1.5 rounded-full text-xs font-medium bg-white/5 text-white/70 border border-white/10 hover:bg-white/10 transition-all flex items-center gap-1.5"
                      >
                        <Volume2 className="w-3.5 h-3.5" />
                        Back to Voice
                      </button>
                      <button
                        onClick={handleEndVoiceSession}
                        disabled={stopAgentMutation.isPending}
                        className="px-3 py-1.5 rounded-full text-xs font-medium bg-red-500/20 text-red-400 border border-red-500/30 hover:bg-red-500/30 transition-all flex items-center gap-1.5"
                      >
                        {stopAgentMutation.isPending ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <PhoneOff className="w-3.5 h-3.5" />
                        )}
                        End Session
                      </button>
                    </div>
                  </div>
                )}

                <div className="p-4 bg-background/80 backdrop-blur-xl border-t border-white/5 z-10">
                  <form onSubmit={handleSend} className="relative flex items-center">
                    <Input
                      value={input}
                      onChange={(e) => setInput(e.target.value)}
                      placeholder="Type your message to Saphira..."
                      className="pr-12 h-14 rounded-full bg-white/5 border-white/10"
                      disabled={isStreaming}
                    />
                    <Button
                      type="submit"
                      size="icon"
                      disabled={!input.trim() || isStreaming}
                      className="absolute right-1.5 w-11 h-11 rounded-full shadow-none"
                    >
                      <Send className="w-5 h-5" />
                    </Button>
                  </form>
                </div>
              </>
            )}
          </>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center text-center p-8 z-10">
            <SaphiraOrb volume={0} isSpeaking={false} isConnected={false} />

            <h2 className="text-3xl font-display font-bold mt-8 mb-4">Talk to Saphira</h2>
            <p className="text-muted-foreground max-w-md mb-8">
              Select a coaching mode, start a session, and speak directly to Saphira. She'll listen, respond with her voice, and help you level up your dating energy.
            </p>

            <div className="flex flex-wrap justify-center gap-3 mb-8">
              {MODES.map(mode => (
                <button
                  key={mode.value}
                  onClick={() => setActiveMode(mode)}
                  className={cn(
                    "px-5 py-2 rounded-full border text-sm font-medium transition-all duration-300",
                    activeMode.value === mode.value
                      ? "border-primary bg-primary/20 text-primary shadow-[0_0_15px_rgba(236,72,153,0.3)]"
                      : "border-white/10 text-foreground/70 hover:bg-white/5 hover:text-foreground"
                  )}
                >
                  {mode.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-3">
              <Button size="lg" onClick={handleNewChat} disabled={createMutation.isPending} className="rounded-full px-8">
                {createMutation.isPending ? <Loader2 className="w-5 h-5 mr-2 animate-spin" /> : <Mic className="w-5 h-5 mr-2" />}
                Start {activeMode.label} Session
              </Button>
              <button
                onClick={() => setIsVoiceMode(!isVoiceMode)}
                className={cn(
                  "px-4 py-2 rounded-full border text-sm font-medium transition-all",
                  !isVoiceMode
                    ? "border-primary/30 bg-primary/10 text-primary"
                    : "border-white/10 text-foreground/60 hover:bg-white/5"
                )}
              >
                {isVoiceMode ? "Text Mode" : "Voice Mode"}
              </button>
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}
