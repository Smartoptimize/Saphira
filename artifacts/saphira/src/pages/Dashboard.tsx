import React from "react";
import { Link } from "wouter";
import { useGetCurrentUser, useGetUserProgress, useListChallenges, useGetArchetype, useGetLeaderboard } from "@workspace/api-client-react";
import { Card, Button, Badge, AnimatedSection } from "@/components/ui";
import { Sparkles, Flame, Target, Trophy, ArrowRight, ShieldAlert, Mic, Crown } from "lucide-react";

export default function Dashboard() {
  const { data: user } = useGetCurrentUser();
  const { data: progress } = useGetUserProgress();
  const { data: challenges } = useListChallenges();
  const { data: archetype } = useGetArchetype(user?.archetypeId ?? 0, {
    query: { queryKey: ["/api/archetypes", user?.archetypeId], enabled: !!user?.archetypeId }
  });
  const { data: leaderboard } = useGetLeaderboard({ scope: "global", limit: 5 });
  const topEntries = leaderboard?.entries ?? [];

  const nextChallenge = challenges?.[0];


  return (
    <div className="space-y-8 pb-12">
      <header className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="flex items-center gap-4">
          <div>
            <h1 className="text-4xl font-display font-bold mb-2">Welcome back, {user?.name || "Beautiful"}</h1>
            <p className="text-muted-foreground text-lg">
              Your magnetic energy is growing.
            </p>
          </div>
        </div>
        <Link href="/coach">
          <Button size="lg" className="rounded-full shadow-primary/30">
            <Mic className="w-5 h-5 mr-2" /> Talk to Saphira
          </Button>
        </Link>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <AnimatedSection delay={0.1}>
          <Card glass className="p-6 flex items-center gap-6 relative overflow-hidden group">
            <div className="absolute top-0 right-0 w-24 h-24 bg-primary/20 rounded-full blur-2xl group-hover:bg-primary/30 transition-colors" />
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-primary to-rose-500 flex items-center justify-center shadow-lg shadow-primary/30 shrink-0">
              <Flame className="w-7 h-7 text-white" />
            </div>
            <div>
              <div className="text-sm font-medium text-muted-foreground mb-1">Energy Score</div>
              <div className="text-3xl font-display font-bold">{progress?.datingEnergyScore || 0}</div>
            </div>
          </Card>
        </AnimatedSection>

        <AnimatedSection delay={0.2}>
          <Card glass className="p-6 flex items-center gap-6 relative overflow-hidden group">
            <div className="absolute top-0 right-0 w-24 h-24 bg-orange-500/20 rounded-full blur-2xl group-hover:bg-orange-500/30 transition-colors" />
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-orange-400 to-red-500 flex items-center justify-center shadow-lg shadow-orange-500/30 shrink-0">
              <Trophy className="w-7 h-7 text-white" />
            </div>
            <div>
              <div className="text-sm font-medium text-muted-foreground mb-1">Day Streak</div>
              <div className="text-3xl font-display font-bold">{progress?.streak || 0} <span className="text-lg text-muted-foreground font-sans">days</span></div>
            </div>
          </Card>
        </AnimatedSection>

        <AnimatedSection delay={0.3}>
          <Card glass className="p-6 flex items-center gap-6 relative overflow-hidden group">
            <div className="absolute top-0 right-0 w-24 h-24 bg-accent/20 rounded-full blur-2xl group-hover:bg-accent/30 transition-colors" />
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-accent to-amber-600 flex items-center justify-center shadow-lg shadow-accent/30 shrink-0">
              <Target className="w-7 h-7 text-background" />
            </div>
            <div>
              <div className="text-sm font-medium text-muted-foreground mb-1">Current Level</div>
              <div className="text-3xl font-display font-bold">Lvl {progress?.level || 1}</div>
            </div>
          </Card>
        </AnimatedSection>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 pt-4">
        <AnimatedSection delay={0.4} className="lg:col-span-2 space-y-6">
          <div className="flex items-center justify-between">
            <h2 className="text-2xl font-display font-bold">Today's Mission</h2>
            <Link href="/challenges" className="text-sm text-primary hover:underline font-medium">View all</Link>
          </div>

          {nextChallenge ? (
            <Card className="p-8 border-primary/20 bg-gradient-to-br from-card to-primary/5">
              <div className="flex justify-between items-start mb-4">
                <Badge variant="outline" className="border-primary/30 text-primary">{nextChallenge.category}</Badge>
                <div className="flex items-center text-accent font-bold">
                  <Sparkles className="w-4 h-4 mr-1" /> +{nextChallenge.points} pts
                </div>
              </div>
              <h3 className="text-2xl font-bold mb-3">{nextChallenge.title}</h3>
              <p className="text-muted-foreground leading-relaxed mb-8">{nextChallenge.description}</p>

              <Link href="/challenges">
                <Button className="w-full sm:w-auto">Complete Mission <ArrowRight className="w-4 h-4 ml-2" /></Button>
              </Link>
            </Card>
          ) : (
            <Card className="p-10 text-center border-dashed border-white/20 bg-white/5">
              <div className="w-16 h-16 rounded-full bg-white/5 flex items-center justify-center mx-auto mb-4">
                <ShieldAlert className="w-8 h-8 text-muted-foreground" />
              </div>
              <h3 className="text-xl font-bold mb-2">No Active Missions</h3>
              <p className="text-muted-foreground mb-6">You've cleared your queue! Grab a new challenge to keep leveling up.</p>
              <Link href="/challenges">
                <Button variant="outline">Browse Challenges</Button>
              </Link>
            </Card>
          )}

        </AnimatedSection>

        <AnimatedSection delay={0.5} className="space-y-6">
          <h2 className="text-2xl font-display font-bold">Your Energy</h2>
          <Card glass className="p-6 relative overflow-hidden">
            <div className="absolute inset-0 bg-[url('/images/archetype-bg.png')] bg-cover bg-center opacity-20 mix-blend-screen" />
            <div className="relative z-10 flex flex-col items-center text-center">
              <div className="w-20 h-20 rounded-full bg-background flex items-center justify-center mb-4 border-2 border-accent/50 shadow-xl shadow-accent/20">
                <Sparkles className="w-10 h-10 text-accent" />
              </div>
              <Badge variant="gold" className="mb-3">Level {progress?.level || 1}</Badge>
              <h3 className="font-display text-2xl font-bold text-gradient-gold mb-2">
                {archetype?.name || "Discovering..."}
              </h3>
              <p className="text-sm text-muted-foreground mb-4">{archetype?.flirtingStyle}</p>
              <Link href="/archetype" className="w-full">
                <Button variant="glass" className="w-full">View Breakdown</Button>
              </Link>
            </div>
          </Card>

          <Card glass className="p-6" data-testid="dashboard-leaderboard">
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-bold flex items-center gap-2"><Crown className="w-4 h-4 text-amber-300" /> Top Energies</h3>
              <Link href="/leaderboards" className="text-xs text-primary hover:underline">View all</Link>
            </div>
            {topEntries.length === 0 ? (
              <div className="text-sm text-muted-foreground">No rankings yet.</div>
            ) : (
              <ul className="space-y-2">
                {topEntries.map((e, i) => (
                  <li key={e.userId} className="flex items-center gap-3 text-sm">
                    <span className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${i === 0 ? "bg-amber-300 text-background" : i === 1 ? "bg-zinc-300 text-background" : i === 2 ? "bg-orange-400 text-background" : "bg-white/10 text-muted-foreground"}`}>
                      {i + 1}
                    </span>
                    <Link href={`/u/${e.userId}`} className="flex-1 truncate hover:underline">
                      {e.name || "Anonymous"}
                    </Link>
                    <span className="font-bold text-accent">{e.totalPoints} pts</span>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card glass className="p-6">
            <h3 className="font-bold mb-3">Recent Progress</h3>
            <div className="space-y-3">
              <div className="flex justify-between items-center text-sm">
                <span className="text-muted-foreground">Total Points</span>
                <span className="font-bold text-accent">{progress?.totalPoints || 0}</span>
              </div>
              <div className="flex justify-between items-center text-sm">
                <span className="text-muted-foreground">Energy Score</span>
                <span className="font-bold text-primary">{progress?.datingEnergyScore || 0}/100</span>
              </div>
              <div className="w-full bg-white/10 rounded-full h-2 mt-2">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-primary to-accent transition-all duration-500"
                  style={{ width: `${progress?.datingEnergyScore || 0}%` }}
                />
              </div>
            </div>
          </Card>
        </AnimatedSection>
      </div>
    </div>
  );
}
