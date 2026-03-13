import React, { useState, useEffect, useRef } from "react";
import { useLocation } from "wouter";
import { useQueryClient } from "@tanstack/react-query";
import { Button, Card, AnimatedSection } from "@/components/ui";
import { useSubmitArchetypeAssessment, getGetCurrentUserQueryKey } from "@workspace/api-client-react";
import { Sparkles, Crown, ArrowRight, Volume2 } from "lucide-react";
import { useTTS } from "@/hooks/use-tts";

const QUESTIONS = [
  {
    q: "You lock eyes with someone attractive across the room. You...",
    options: [
      "Hold the gaze for a second, give a slight smile, and look away.",
      "Immediately walk over and introduce yourself.",
      "Wait for them to approach, but make sure your body language is open.",
      "Think of a funny or intriguing opening line before making a move.",
      "Hope they come over while you continue chatting with your friends."
    ]
  },
  {
    q: "On a first date, what's your ideal setting?",
    options: [
      "A mysterious speakeasy with great cocktails and low lighting.",
      "An activity like an arcade bar or a spontaneous adventure.",
      "A quiet, cozy cafe where we can talk deeply for hours.",
      "A trendy new spot where we can people-watch and banter.",
      "A classic, elegant dinner where we dress up."
    ]
  },
  {
    q: "How do you usually show someone you're interested?",
    options: [
      "Light teasing and playful banter.",
      "Deep, focused questions and active listening.",
      "Physical touch, like a hand on their arm.",
      "Complimenting them directly and boldly.",
      "Sharing personal, exciting stories to impress them."
    ]
  },
  {
    q: "Your crush sends a slightly ambiguous, flirty text. You reply with...",
    options: [
      "A clever, slightly sarcastic comeback.",
      "A direct question asking them to clarify their intentions.",
      "A warm, validating response.",
      "A mysterious emoji or a very short, intriguing message.",
      "A long, detailed story related to their text."
    ]
  },
  {
    q: "What's your biggest strength in dating?",
    options: [
      "I make people feel incredibly understood and heard.",
      "I'm fearless and know exactly what I want.",
      "I'm fun, spontaneous, and keep things exciting.",
      "I have a magnetic, mysterious aura.",
      "I'm highly romantic and plan amazing experiences."
    ]
  }
];

export default function Assessment() {
  const [, setLocation] = useLocation();
  const queryClient = useQueryClient();
  const mutation = useSubmitArchetypeAssessment();
  const [currentQ, setCurrentQ] = useState(0);
  const [answers, setAnswers] = useState<number[]>([]);
  const [result, setResult] = useState<{ name: string; description: string; strengths: string; growthEdges: string; flirtingStyle: string } | null>(null);
  const { speak, isPlaying } = useTTS();
  const hasSpoken = useRef(false);

  useEffect(() => {
    if (result && !hasSpoken.current) {
      hasSpoken.current = true;
      const voiceLine = `Your archetype is... ${result.name}! ${result.description} I love this energy. Let's build on those strengths together.`;
      setTimeout(() => speak(voiceLine), 1000);
    }
  }, [result]);

  const handleAnswer = (index: number) => {
    const newAnswers = [...answers, index + 1];
    setAnswers(newAnswers);

    if (currentQ < QUESTIONS.length - 1) {
      setCurrentQ(q => q + 1);
    } else {
      mutation.mutate({ data: { answers: newAnswers } }, {
        onSuccess: (res) => {
          setResult(res.archetype);
          queryClient.invalidateQueries({ queryKey: getGetCurrentUserQueryKey() });
        }
      });
    }
  };

  if (result) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <div className="absolute inset-0 bg-[url('/images/archetype-bg.png')] bg-cover bg-center opacity-30 mix-blend-screen pointer-events-none z-0" />
        <AnimatedSection className="w-full max-w-2xl z-10 relative">
          <Card glass className="p-10 text-center flex flex-col items-center">
            <div className="w-20 h-20 rounded-full bg-gradient-to-br from-accent to-amber-600 flex items-center justify-center shadow-2xl shadow-accent/20 mb-8 border-2 border-accent/50">
              <Crown className="w-10 h-10 text-background" />
            </div>

            <h3 className="text-sm font-bold tracking-widest uppercase text-accent mb-2 flex items-center gap-2">
              Your Archetype Is
              {isPlaying && <Volume2 className="w-4 h-4 animate-pulse" />}
            </h3>
            <h1 className="text-5xl font-display font-bold text-gradient-gold mb-6">{result.name}</h1>

            <p className="text-lg text-foreground/80 mb-8 leading-relaxed max-w-lg">
              {result.description}
            </p>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 w-full mb-10 text-left">
              <div className="p-5 rounded-2xl bg-white/5 border border-white/10">
                <h4 className="font-bold text-primary mb-2 flex items-center gap-2">
                  <Sparkles className="w-4 h-4" /> Strengths
                </h4>
                <p className="text-sm text-foreground/70">{result.strengths}</p>
              </div>
              <div className="p-5 rounded-2xl bg-white/5 border border-white/10">
                <h4 className="font-bold text-accent mb-2 flex items-center gap-2">
                  <Crown className="w-4 h-4" /> Growth Edges
                </h4>
                <p className="text-sm text-foreground/70">{result.growthEdges}</p>
              </div>
            </div>

            <Button size="lg" className="w-full max-w-sm rounded-full" onClick={() => setLocation("/dashboard")}>
              Enter Your Dashboard <ArrowRight className="w-5 h-5 ml-2" />
            </Button>
          </Card>
        </AnimatedSection>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-gradient-to-b from-primary/10 via-background to-background z-0" />

      <div className="w-full max-w-xl z-10">
        <div className="flex justify-between items-center mb-8 px-2 text-sm font-medium text-muted-foreground">
          <span>Uncover Your Energy</span>
          <span>{currentQ + 1} / {QUESTIONS.length}</span>
        </div>

        <AnimatedSection key={currentQ}>
          <h2 className="text-2xl md:text-3xl font-display font-bold leading-tight mb-8">
            {QUESTIONS[currentQ].q}
          </h2>

          <div className="space-y-4">
            {QUESTIONS[currentQ].options.map((opt, i) => (
              <button
                key={i}
                onClick={() => handleAnswer(i)}
                className="w-full p-5 text-left rounded-2xl border border-white/10 bg-white/5 hover:bg-white/10 hover:border-primary/50 transition-all duration-300 group"
              >
                <div className="flex items-center justify-between">
                  <span className="text-base text-foreground/90 group-hover:text-white transition-colors pr-4">{opt}</span>
                  <div className="w-6 h-6 rounded-full border border-white/20 flex-shrink-0 group-hover:border-primary group-hover:bg-primary/20 transition-all" />
                </div>
              </button>
            ))}
          </div>
        </AnimatedSection>

        {mutation.isPending && (
          <div className="mt-8 text-center text-primary flex items-center justify-center gap-2 animate-pulse">
            <Sparkles className="w-5 h-5" /> Reading your energy...
          </div>
        )}
      </div>
    </div>
  );
}
