import React, { useState } from "react";
import { Card, Button, AnimatedSection } from "@/components/ui";
import {
  useRegisterFeatureInterest,
  useGetFeatureInterestSummary,
  getGetFeatureInterestSummaryQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Sparkles, Lock, CheckCircle2, ThumbsUp } from "lucide-react";
import { useLocation } from "wouter";

const PAGE_DATA: Record<string, { title: string, desc: string }> = {
  "/community": { title: "Inner Circle Community", desc: "Connect with others on the same journey. Share wins, ask for advice, and hype each other up in a private, supportive space." },
  "/hunts": { title: "City Scavenger Hunts", desc: "Interactive, location-based multiplayer missions. Team up or compete to complete bold real-world flirting challenges across your city." },
  "/leaderboards": { title: "Local Leaderboards", desc: "See how your Dating Energy Score stacks up against others in your city. Friendly competition to keep you motivated." },
  "/store": { title: "Rewards Store", desc: "Exchange your hard-earned mission points for exclusive profile badges, advanced archetype insights, and premium Saphira features." },
  "/match-insight": { title: "Match Insight", desc: "Upload screenshots from your dating apps and let Saphira analyze the energy, giving you the perfect, authentic reply." },
};

export default function ComingSoon() {
  const [location] = useLocation();
  const data = PAGE_DATA[location] || { title: "Secret Feature", desc: "Something magical is brewing." };

  const [registered, setRegistered] = useState(false);
  const mutation = useRegisterFeatureInterest();
  const queryClient = useQueryClient();
  const { data: summary } = useGetFeatureInterestSummary();
  const voteCount = summary?.find(s => s.featureName === data.title)?.count ?? 0;

  const handleNotify = () => {
    mutation.mutate({ data: { featureName: data.title } }, {
      onSuccess: () => {
        setRegistered(true);
        queryClient.invalidateQueries({ queryKey: getGetFeatureInterestSummaryQueryKey() });
      }
    });
  };

  return (
    <div className="h-[calc(100vh-8rem)] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-[url('/images/archetype-bg.png')] bg-cover bg-center opacity-10 pointer-events-none mix-blend-screen" />
      
      <AnimatedSection className="w-full max-w-lg relative z-10 text-center">
        <div className="w-20 h-20 rounded-full bg-white/5 border border-white/10 flex items-center justify-center mx-auto mb-8 relative">
          <Lock className="w-8 h-8 text-muted-foreground" />
          <div className="absolute -bottom-2 -right-2 bg-primary text-xs font-bold px-2 py-1 rounded-md shadow-lg rotate-12">
            SOON
          </div>
        </div>
        
        <h1 className="text-4xl font-display font-bold mb-4">{data.title}</h1>
        <p className="text-lg text-foreground/70 mb-10 leading-relaxed">
          {data.desc}
        </p>

        <Card glass className="p-8 border-primary/20 bg-gradient-to-b from-white/5 to-transparent">
          <h3 className="font-bold text-lg mb-2">Vote on what we build next</h3>
          <p className="text-sm text-muted-foreground mb-4">We're actively shipping based on what users want. Cast a vote to bump this feature up.</p>

          <div className="flex items-center justify-center gap-2 mb-6 text-sm text-muted-foreground" data-testid="feature-vote-count">
            <ThumbsUp className="w-4 h-4 text-primary" />
            <span><span className="font-semibold text-foreground">{voteCount}</span> {voteCount === 1 ? "person wants" : "people want"} this</span>
          </div>

          {registered ? (
            <div className="flex items-center justify-center py-3 text-primary font-medium bg-primary/10 rounded-xl border border-primary/20">
              <CheckCircle2 className="w-5 h-5 mr-2" /> Vote counted!
            </div>
          ) : (
            <Button onClick={handleNotify} disabled={mutation.isPending} size="lg" className="w-full rounded-full" data-testid="vote-feature-button">
              {mutation.isPending ? "Counting…" : "Vote for this feature"} <Sparkles className="w-4 h-4 ml-2"/>
            </Button>
          )}
        </Card>
      </AnimatedSection>
    </div>
  );
}
