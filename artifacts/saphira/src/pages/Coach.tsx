import React, { useState, useRef, useEffect } from "react";
import { useListOpenaiConversations, useCreateOpenaiConversation, useGetOpenaiConversation } from "@workspace/api-client-react";
import { useChatStream } from "@/hooks/use-chat-stream";
import { Card, Button, Input, AnimatedSection } from "@/components/ui";
import { Sparkles, MessageSquare, Send, Plus, Loader2 } from "lucide-react";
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
  
  const { data: activeConversation, isLoading: isLoadingConv } = useGetOpenaiConversation(activeId as number, { query: { queryKey: ["/api/openai/conversations", activeId], enabled: !!activeId } });
  const { messages, setMessages, sendMessage, isStreaming } = useChatStream(activeId);
  const endOfMessagesRef = useRef<HTMLDivElement>(null);

  // Sync historical messages when switching conversations
  useEffect(() => {
    if (activeConversation?.messages) {
      setMessages(activeConversation.messages.map(m => ({ role: m.role as 'user'|'assistant', content: m.content })));
    }
  }, [activeConversation, setMessages]);

  useEffect(() => {
    endOfMessagesRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isStreaming]);

  const handleNewChat = () => {
    createMutation.mutate({ data: { title: `${activeMode.label} Session`, mode: activeMode.value as "prep" | "roleplay" | "reflect" | "date_idea" | "text_help" } }, {
      onSuccess: (res) => {
        refetchConversations();
        setActiveId(res.id);
        setMessages([]);
        sendMessage(`[System Note: The user wants to start a new session in "${activeMode.value}" mode. Please introduce yourself playfully and ask how you can help with their ${activeMode.label.toLowerCase()}.]`);
      }
    });
  };

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || isStreaming) return;
    sendMessage(input);
    setInput("");
  };

  return (
    <div className="h-[calc(100vh-8rem)] flex gap-6">
      {/* Sidebar for conversations */}
      <Card glass className="w-80 hidden lg:flex flex-col border-white/5 rounded-3xl overflow-hidden shadow-2xl">
        <div className="p-4 border-b border-white/5 bg-white/5">
          <Button onClick={handleNewChat} disabled={createMutation.isPending} className="w-full justify-start rounded-xl" variant="glass">
            {createMutation.isPending ? <Loader2 className="w-4 h-4 mr-2 animate-spin"/> : <Plus className="w-4 h-4 mr-2" />}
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

      {/* Main Chat Area */}
      <Card glass className="flex-1 flex flex-col rounded-3xl overflow-hidden shadow-2xl border-white/5 relative">
        <div className="absolute inset-0 bg-[url('/images/hero-bg.png')] bg-cover bg-center opacity-10 mix-blend-screen pointer-events-none" />
        
        {activeId ? (
          <>
            <div className="h-16 border-b border-white/5 bg-background/50 backdrop-blur-xl flex items-center px-6 z-10">
              <h3 className="font-semibold">{activeConversation?.title || "Saphira Coach"}</h3>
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
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center text-center p-8 z-10">
            <div className="w-20 h-20 rounded-full bg-primary/20 flex items-center justify-center mb-6 shadow-xl shadow-primary/20">
              <Sparkles className="w-10 h-10 text-primary" />
            </div>
            <h2 className="text-3xl font-display font-bold mb-4">Saphira AI Coach</h2>
            <p className="text-muted-foreground max-w-md mb-8">
              Select a coaching mode and start a new session. Saphira is here to help you prep, reflect, or just practice your banter.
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
              {createMutation.isPending ? <Loader2 className="w-5 h-5 mr-2 animate-spin"/> : <MessageSquare className="w-5 h-5 mr-2" />}
              Start {activeMode.label} Session
            </Button>
          </div>
        )}
      </Card>
    </div>
  );
}
