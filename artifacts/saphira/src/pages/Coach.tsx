import React, { useState, useRef, useEffect } from "react";
import { useListOpenaiConversations, useCreateOpenaiConversation, useGetOpenaiConversation } from "@workspace/api-client-react";
import { useVoiceRecorder } from "@workspace/integrations-openai-ai-react";
import { decodePCM16ToFloat32 } from "@workspace/integrations-openai-ai-react";
import { useChatStream } from "@/hooks/use-chat-stream";
import { Card, Button, Input, AnimatedSection } from "@/components/ui";
import { Sparkles, MessageSquare, Send, Plus, Loader2, Mic, MicOff, Volume2, Keyboard } from "lucide-react";
import ReactMarkdown from "react-markdown";
import { cn, formatDate } from "@/lib/utils";

const MODES = [
  { label: "Prep", value: "prep" },
  { label: "Roleplay", value: "roleplay" },
  { label: "Reflect", value: "reflect" },
  { label: "Date Idea", value: "date_idea" },
  { label: "Text Help", value: "text_help" },
];

type Mode = (typeof MODES)[number];

export default function Coach() {
  const { data: conversations, refetch: refetchConversations } = useListOpenaiConversations();
  const createMutation = useCreateOpenaiConversation();

  const [activeId, setActiveId] = useState<number | null>(null);
  const [input, setInput] = useState("");
  const [activeMode, setActiveMode] = useState(MODES[0]);
  const [isVoiceMode, setIsVoiceMode] = useState(true);
  const [isProcessingVoice, setIsProcessingVoice] = useState(false);
  const [voiceTranscript, setVoiceTranscript] = useState("");

  const { data: activeConversation, isLoading: isLoadingConv } = useGetOpenaiConversation(activeId as number, { query: { queryKey: ["/api/openai/conversations", activeId], enabled: !!activeId } });
  const { messages, setMessages, sendMessage, isStreaming } = useChatStream(activeId);
  const endOfMessagesRef = useRef<HTMLDivElement>(null);
  const recorder = useVoiceRecorder();
  const playbackRef = useRef<{ context: AudioContext; workletNode: AudioWorkletNode } | null>(null);

  useEffect(() => {
    if (activeConversation?.messages) {
      setMessages(activeConversation.messages.map(m => ({ role: m.role as 'user' | 'assistant', content: m.content })));
    }
  }, [activeConversation, setMessages]);

  useEffect(() => {
    endOfMessagesRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isStreaming]);

  const ensurePlayback = async () => {
    if (playbackRef.current) {
      if (playbackRef.current.context.state === 'suspended') {
        await playbackRef.current.context.resume();
      }
      return playbackRef.current;
    }
    const workletPath = `${import.meta.env.BASE_URL}audio-playback-worklet.js`;
    const ctx = new AudioContext({ sampleRate: 24000 });
    await ctx.audioWorklet.addModule(workletPath);
    const workletNode = new AudioWorkletNode(ctx, 'audio-playback-processor');
    workletNode.connect(ctx.destination);
    playbackRef.current = { context: ctx, workletNode };
    return playbackRef.current;
  };

  const handleVoiceToggle = async () => {
    if (recorder.state === 'recording') {
      const blob = await recorder.stopRecording();
      if (blob && activeId) {
        setIsProcessingVoice(true);
        setVoiceTranscript("");

        const audioBase64 = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => {
            const result = reader.result as string;
            resolve(result.split(',')[1]);
          };
          reader.onerror = reject;
          reader.readAsDataURL(blob);
        });

        setMessages(prev => [...prev, { role: 'user', content: '🎤 [Voice message]' }]);
        setMessages(prev => [...prev, { role: 'assistant', content: '' }]);

        try {
          const playback = await ensurePlayback();

          const res = await fetch(`/api/openai/conversations/${activeId}/voice-messages`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ audio: audioBase64 }),
          });

          if (!res.ok) throw new Error("Failed to send voice message");

          const reader = res.body?.getReader();
          const decoder = new TextDecoder();
          let fullTranscript = "";

          if (reader) {
            let buffer = '';
            while (true) {
              const { done, value } = await reader.read();
              if (done) break;

              buffer += decoder.decode(value, { stream: true });
              const lines = buffer.split('\n');
              buffer = lines.pop() || '';

              for (const line of lines) {
                if (line.startsWith('data: ')) {
                  const dataStr = line.slice(6).trim();
                  if (!dataStr) continue;
                  try {
                    const data = JSON.parse(dataStr);
                    if (data.done) break;
                    if (data.type === 'user_transcript' && data.data) {
                      setMessages(prev => {
                        const newMsgs = [...prev];
                        newMsgs[newMsgs.length - 2] = { role: 'user', content: data.data };
                        return newMsgs;
                      });
                    }
                    if (data.type === 'audio' && data.data) {
                      const float32 = decodePCM16ToFloat32(data.data);
                      playback.workletNode.port.postMessage({ type: 'audio', samples: float32 });
                    }
                    if (data.type === 'transcript' && data.data) {
                      fullTranscript += data.data;
                      setVoiceTranscript(fullTranscript);
                      setMessages(prev => {
                        const newMsgs = [...prev];
                        newMsgs[newMsgs.length - 1] = { role: 'assistant', content: fullTranscript };
                        return newMsgs;
                      });
                    }
                  } catch {}
                }
              }
            }
          }
        } catch (err) {
          console.error('Voice error:', err);
        } finally {
          setIsProcessingVoice(false);
        }
      }
    } else {
      await recorder.startRecording();
    }
  };

  const handleNewChat = () => {
    createMutation.mutate({ data: { title: `${activeMode.label} Session`, mode: activeMode.value as "prep" | "roleplay" | "reflect" | "date_idea" | "text_help" } }, {
      onSuccess: (res) => {
        refetchConversations();
        setActiveId(res.id);
        setMessages([]);
        if (!isVoiceMode) {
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

  const isRecording = recorder.state === 'recording';
  const isBusy = isStreaming || isProcessingVoice;

  return (
    <div className="h-[calc(100vh-8rem)] flex gap-6">
      <Card glass className="w-80 hidden lg:flex flex-col border-white/5 rounded-3xl overflow-hidden shadow-2xl">
        <div className="p-4 border-b border-white/5 bg-white/5">
          <Button onClick={handleNewChat} disabled={createMutation.isPending} className="w-full justify-start rounded-xl" variant="glass">
            {createMutation.isPending ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Plus className="w-4 h-4 mr-2" />}
            New Session
          </Button>
        </div>
        <div className="flex-1 overflow-y-auto p-2 space-y-1">
          {conversations?.map((conv) => (
            <button
              key={conv.id}
              onClick={() => setActiveId(conv.id)}
              className={cn(
                "w-full text-left p-3 rounded-xl flex items-center gap-3 transition-colors",
                activeId === conv.id ? "bg-primary/20 text-primary" : "hover:bg-white/5 text-foreground/70"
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
            </div>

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

            <div className="p-4 bg-background/80 backdrop-blur-xl border-t border-white/5 z-10">
              {isVoiceMode ? (
                <div className="flex flex-col items-center gap-3">
                  {voiceTranscript && isProcessingVoice && (
                    <div className="text-sm text-muted-foreground max-w-md text-center italic animate-pulse">
                      Saphira is speaking...
                    </div>
                  )}
                  <div className="flex items-center gap-4">
                    <button
                      onClick={handleVoiceToggle}
                      disabled={isBusy && !isRecording}
                      className={cn(
                        "w-16 h-16 rounded-full flex items-center justify-center transition-all duration-300 shadow-xl",
                        isRecording
                          ? "bg-red-500 shadow-red-500/30 animate-pulse scale-110"
                          : isBusy
                            ? "bg-white/10 cursor-not-allowed"
                            : "bg-gradient-to-br from-primary to-fuchsia-600 shadow-primary/30 hover:scale-105 hover:shadow-primary/50"
                      )}
                    >
                      {isProcessingVoice ? (
                        <Loader2 className="w-7 h-7 text-white animate-spin" />
                      ) : isRecording ? (
                        <MicOff className="w-7 h-7 text-white" />
                      ) : (
                        <Mic className="w-7 h-7 text-white" />
                      )}
                    </button>
                    <button
                      onClick={() => setIsVoiceMode(false)}
                      className="p-3 rounded-full bg-white/5 hover:bg-white/10 text-muted-foreground transition-colors"
                      title="Switch to text"
                    >
                      <Keyboard className="w-5 h-5" />
                    </button>
                  </div>
                  <span className="text-xs text-muted-foreground">
                    {isRecording ? "Tap to stop recording" : isBusy ? "Processing..." : "Tap to talk to Saphira"}
                  </span>
                </div>
              ) : (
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
              )}
            </div>
          </>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center text-center p-8 z-10">
            <div className="w-24 h-24 rounded-full bg-gradient-to-br from-primary to-fuchsia-600 flex items-center justify-center mb-8 shadow-2xl shadow-primary/30 relative">
              <Mic className="w-12 h-12 text-white" />
              <div className="absolute inset-0 rounded-full bg-primary/20 animate-ping" />
            </div>
            <h2 className="text-3xl font-display font-bold mb-4">Talk to Saphira</h2>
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

            <Button size="lg" onClick={handleNewChat} disabled={createMutation.isPending} className="rounded-full px-8">
              {createMutation.isPending ? <Loader2 className="w-5 h-5 mr-2 animate-spin" /> : <Mic className="w-5 h-5 mr-2" />}
              Start {activeMode.label} Session
            </Button>
          </div>
        )}
      </Card>
    </div>
  );
}
