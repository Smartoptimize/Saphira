import React, { useState } from "react";
import { useListChallenges, useListUserChallenges, useCompleteChallenge } from "@workspace/api-client-react";
import { Card, Button, Badge, AnimatedSection, Textarea } from "@/components/ui";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Target, Sparkles, CheckCircle2, Volume2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { useQueryClient } from "@tanstack/react-query";
import { useTTS } from "@/hooks/use-tts";

export default function Challenges() {
  const { data: challenges } = useListChallenges();
  const { data: userChallenges } = useListUserChallenges();
  const queryClient = useQueryClient();
  const completeMutation = useCompleteChallenge();
  const { speak, isPlaying } = useTTS();
  
  const [selectedChallenge, setSelectedChallenge] = useState<number | null>(null);
  const [notes, setNotes] = useState("");
  const [isDialogOpen, setIsDialogOpen] = useState(false);

  const completedIds = new Set(userChallenges?.filter(uc => uc.status === 'completed').map(uc => uc.challengeId));

  const handleComplete = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedChallenge) return;
    
    completeMutation.mutate({ 
      challengeId: selectedChallenge, 
      data: { notes } 
    }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: ["/api/user-challenges"] });
        queryClient.invalidateQueries({ queryKey: ["/api/progress"] });
        setIsDialogOpen(false);
        setNotes("");
        const challenge = challenges?.find(c => c.id === selectedChallenge);
        const congrats = challenge
          ? `Amazing work completing ${challenge.title}! You just earned ${challenge.points} points. Your dating energy is leveling up!`
          : `Mission accomplished! Your dating energy is growing stronger!`;
        setTimeout(() => speak(congrats), 500);
      }
    });
  };

  const getDifficultyColor = (diff: string) => {
    switch(diff.toLowerCase()) {
      case 'easy': return 'text-green-400 border-green-400/30 bg-green-400/10';
      case 'medium': return 'text-amber-400 border-amber-400/30 bg-amber-400/10';
      case 'hard': return 'text-rose-400 border-rose-400/30 bg-rose-400/10';
      default: return 'text-primary border-primary/30 bg-primary/10';
    }
  };

  return (
    <div className="space-y-8">
      <header>
        <h1 className="text-4xl font-display font-bold mb-3">Daily Missions</h1>
        <p className="text-muted-foreground text-lg max-w-2xl">
          Push your comfort zone gently. Complete missions to earn Dating Energy points and level up your archetype.
        </p>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {challenges?.map((challenge, i) => {
          const isCompleted = completedIds.has(challenge.id);
          
          return (
            <AnimatedSection key={challenge.id} delay={i * 0.1}>
              <Card glass className={cn(
                "p-6 h-full flex flex-col transition-all duration-300 relative overflow-hidden",
                isCompleted ? "opacity-70 grayscale-[30%] hover:grayscale-0" : "hover:-translate-y-1 hover:shadow-primary/10 hover:border-primary/30"
              )}>
                {isCompleted && (
                  <div className="absolute -right-6 -top-6 w-24 h-24 bg-green-500/20 rounded-full blur-2xl" />
                )}
                
                <div className="flex justify-between items-start mb-4">
                  <Badge variant="outline" className={getDifficultyColor(challenge.difficulty)}>
                    {challenge.difficulty}
                  </Badge>
                  <div className="flex items-center text-accent font-bold text-sm">
                    <Sparkles className="w-3.5 h-3.5 mr-1"/> {challenge.points} pts
                  </div>
                </div>
                
                <h3 className={cn("text-xl font-bold mb-3", isCompleted && "text-muted-foreground")}>
                  {challenge.title}
                </h3>
                <p className="text-sm text-foreground/70 mb-8 flex-1 leading-relaxed">
                  {challenge.description}
                </p>
                
                <div className="mt-auto">
                  {isCompleted ? (
                    <div className="flex items-center justify-center w-full py-2.5 rounded-xl bg-white/5 text-green-400 font-medium text-sm border border-green-500/20">
                      <CheckCircle2 className="w-4 h-4 mr-2" /> Mission Accomplished
                    </div>
                  ) : (
                    <Dialog open={isDialogOpen && selectedChallenge === challenge.id} onOpenChange={(open) => {
                      setIsDialogOpen(open);
                      if(open) setSelectedChallenge(challenge.id);
                    }}>
                      <DialogTrigger asChild>
                        <Button className="w-full">Mark Complete</Button>
                      </DialogTrigger>
                      <DialogContent className="glass-card border-white/10 sm:max-w-md">
                        <DialogHeader>
                          <DialogTitle className="font-display text-2xl text-gradient">Mission Complete!</DialogTitle>
                        </DialogHeader>
                        <form onSubmit={handleComplete} className="space-y-6 pt-4">
                          <div className="space-y-3">
                            <label className="text-sm font-medium">How did it go? (Optional reflection)</label>
                            <Textarea 
                              placeholder="I was nervous at first but they smiled back..." 
                              value={notes}
                              onChange={(e) => setNotes(e.target.value)}
                              className="min-h-[120px]"
                            />
                          </div>
                          <Button type="submit" className="w-full h-12" disabled={completeMutation.isPending}>
                            {completeMutation.isPending ? "Claiming points..." : "Claim Reward"}
                          </Button>
                        </form>
                      </DialogContent>
                    </Dialog>
                  )}
                </div>
              </Card>
            </AnimatedSection>
          );
        })}
      </div>
    </div>
  );
}
