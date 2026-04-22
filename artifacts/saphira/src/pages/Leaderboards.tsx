import { useMemo, useState } from "react";
import {
  useGetLeaderboard,
  useListArchetypes,
  useGetCurrentUser,
  useAdminFlagLeaderboardEntry,
  getGetLeaderboardQueryKey,
} from "@workspace/api-client-react";
import type { GetLeaderboardParams, LeaderboardEntry } from "@workspace/api-client-react";
import { Card, AnimatedSection } from "@/components/ui";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Trophy, Flame, Sparkles, Globe2, MapPin, ShieldAlert, Loader2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useQueryClient } from "@tanstack/react-query";
import { cn } from "@/lib/utils";

type Scope = "weekly" | "allTime";

function getInitials(name?: string | null) {
  if (!name) return "?";
  return name.split(/\s+/).slice(0, 2).map((p) => p[0]?.toUpperCase() ?? "").join("") || "?";
}

function LeaderboardRow({
  entry,
  pinned,
  isAdmin,
  onToggleFlag,
  flagPending,
}: {
  entry: LeaderboardEntry;
  pinned?: boolean;
  isAdmin?: boolean;
  onToggleFlag?: (e: LeaderboardEntry) => void;
  flagPending?: boolean;
}) {
  const rankBadge = entry.rank <= 3
    ? ["text-amber-300 bg-amber-300/10 border-amber-300/30", "text-slate-200 bg-slate-200/10 border-slate-300/30", "text-orange-300 bg-orange-300/10 border-orange-300/30"][entry.rank - 1]
    : "text-foreground/70 bg-white/5 border-white/10";

  return (
    <div
      data-testid={`leaderboard-row-${entry.userId}`}
      className={cn(
        "flex items-center gap-4 px-4 py-3 rounded-2xl border transition-all",
        entry.isSelf
          ? "bg-primary/10 border-primary/40 shadow-sm shadow-primary/10"
          : "bg-white/[0.02] border-white/5 hover:bg-white/[0.05]",
        pinned && "ring-1 ring-primary/40"
      )}
    >
      <div className={cn("min-w-[2.5rem] h-10 px-2 flex items-center justify-center rounded-xl border font-display font-bold text-sm", rankBadge)}>
        #{entry.rank}
      </div>
      <Avatar className="w-10 h-10 border border-white/10">
        {entry.profileImageUrl ? <AvatarImage src={entry.profileImageUrl} alt={entry.name ?? ""} /> : null}
        <AvatarFallback className="bg-primary/10 text-primary text-sm">{getInitials(entry.name)}</AvatarFallback>
      </Avatar>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <span className="font-medium truncate">{entry.name || "Anonymous"}</span>
          {entry.isSelf && <Badge variant="outline" className="text-primary border-primary/40 bg-primary/10 text-[10px] px-2 py-0">YOU</Badge>}
          {entry.flagged && <Badge variant="outline" className="text-rose-300 border-rose-400/40 bg-rose-500/10 text-[10px] px-2 py-0">FLAGGED</Badge>}
        </div>
        <div className="text-xs text-muted-foreground flex items-center gap-3 mt-0.5">
          {entry.city && <span className="flex items-center gap-1"><MapPin className="w-3 h-3" />{entry.city}</span>}
          {entry.archetypeName && <span className="flex items-center gap-1"><Sparkles className="w-3 h-3" />{entry.archetypeName}</span>}
          {entry.streak > 0 && <span className="flex items-center gap-1 text-amber-300/80"><Flame className="w-3 h-3" />{entry.streak}</span>}
        </div>
      </div>
      <div className="text-right">
        <div className="font-display text-lg font-bold text-gradient">{entry.totalPoints.toLocaleString()}</div>
        <div className="text-[10px] uppercase tracking-wider text-muted-foreground">points</div>
      </div>
      {isAdmin && onToggleFlag && (
        <Button
          size="sm"
          variant={entry.flagged ? "secondary" : "outline"}
          className="ml-2"
          disabled={flagPending}
          onClick={() => onToggleFlag(entry)}
          data-testid={`button-flag-${entry.userId}`}
        >
          <ShieldAlert className="w-3.5 h-3.5 mr-1" />
          {entry.flagged ? "Unflag" : "Flag"}
        </Button>
      )}
    </div>
  );
}

export default function Leaderboards() {
  const { data: me } = useGetCurrentUser();
  const { data: archetypes } = useListArchetypes();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [scope, setScope] = useState<Scope>("weekly");
  const [scopeCity, setScopeCity] = useState<"mine" | "global">(me?.city ? "mine" : "global");
  const [archetypeFilter, setArchetypeFilter] = useState<string>("all");

  const params: GetLeaderboardParams = useMemo(() => {
    const p: GetLeaderboardParams = { scope, limit: 50 };
    if (scopeCity === "global" || !me?.city) {
      p.global = true;
    } else {
      p.city = me.city;
    }
    if (archetypeFilter !== "all") p.archetypeId = Number(archetypeFilter);
    return p;
  }, [scope, scopeCity, archetypeFilter, me?.city]);

  const { data, isLoading, refetch } = useGetLeaderboard(params);

  const flagMutation = useAdminFlagLeaderboardEntry();

  const handleToggleFlag = (entry: LeaderboardEntry) => {
    flagMutation.mutate(
      { userId: entry.userId, data: { flagged: !entry.flagged } },
      {
        onSuccess: () => {
          toast({ title: entry.flagged ? "Entry unflagged" : "Entry flagged" });
          queryClient.invalidateQueries({ queryKey: getGetLeaderboardQueryKey() });
          refetch();
        },
        onError: (err) => {
          toast({ title: "Action failed", description: err instanceof Error ? err.message : "Try again later.", variant: "destructive" });
        },
      }
    );
  };

  const entries = data?.entries ?? [];
  const showSelfPin = !!data?.self;

  return (
    <div className="space-y-8">
      <header>
        <div className="flex items-center gap-3 mb-3">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-primary/30 to-fuchsia-500/30 border border-primary/30 flex items-center justify-center">
            <Trophy className="w-6 h-6 text-primary" />
          </div>
          <div>
            <h1 className="text-4xl font-display font-bold">Leaderboards</h1>
            <p className="text-muted-foreground">See how your Dating Energy stacks up.</p>
          </div>
        </div>
      </header>

      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <Tabs value={scope} onValueChange={(v) => setScope(v as Scope)}>
          <TabsList>
            <TabsTrigger value="weekly" data-testid="tab-weekly">This Week</TabsTrigger>
            <TabsTrigger value="allTime" data-testid="tab-all-time">All Time</TabsTrigger>
          </TabsList>
        </Tabs>

        <div className="flex flex-wrap gap-2 items-center">
          <Button
            type="button"
            size="sm"
            variant={scopeCity === "mine" && me?.city ? "default" : "outline"}
            onClick={() => setScopeCity("mine")}
            disabled={!me?.city}
            data-testid="button-scope-city"
          >
            <MapPin className="w-3.5 h-3.5 mr-1" /> {me?.city || "Set your city"}
          </Button>
          <Button
            type="button"
            size="sm"
            variant={scopeCity === "global" ? "default" : "outline"}
            onClick={() => setScopeCity("global")}
            data-testid="button-scope-global"
          >
            <Globe2 className="w-3.5 h-3.5 mr-1" /> Global
          </Button>

          <Select value={archetypeFilter} onValueChange={setArchetypeFilter}>
            <SelectTrigger className="w-[180px]" data-testid="select-archetype">
              <SelectValue placeholder="All archetypes" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All archetypes</SelectItem>
              {archetypes?.map((a) => (
                <SelectItem key={a.id} value={String(a.id)}>{a.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {showSelfPin && data?.self && (
        <AnimatedSection>
          <div className="text-xs uppercase tracking-wider text-muted-foreground mb-2 px-1">Your rank</div>
          <LeaderboardRow entry={data.self} pinned />
        </AnimatedSection>
      )}

      <Card glass className="p-4 md:p-6">
        {isLoading ? (
          <div className="flex items-center justify-center py-16 text-muted-foreground">
            <Loader2 className="w-5 h-5 animate-spin mr-2" /> Loading rankings…
          </div>
        ) : entries.length === 0 ? (
          <div className="text-center py-16">
            <Trophy className="w-10 h-10 text-muted-foreground mx-auto mb-3" />
            <h3 className="font-bold text-lg mb-1">No rankings yet</h3>
            <p className="text-sm text-muted-foreground max-w-md mx-auto">
              {scope === "weekly"
                ? "Be the first to complete a mission this week and claim the top spot."
                : "Complete missions to start earning Dating Energy points and appear here."}
            </p>
          </div>
        ) : (
          <div className="space-y-2" data-testid="leaderboard-list">
            {entries.map((entry) => (
              <LeaderboardRow
                key={entry.userId}
                entry={entry}
                isAdmin={!!me?.isAdmin}
                onToggleFlag={handleToggleFlag}
                flagPending={flagMutation.isPending}
              />
            ))}
          </div>
        )}
        {data && data.total > entries.length && (
          <div className="text-center text-xs text-muted-foreground mt-4">
            Showing top {entries.length} of {data.total}
          </div>
        )}
      </Card>

      {me?.leaderboardOptOut && (
        <Card className="p-4 border-amber-400/30 bg-amber-400/5 text-sm text-amber-100/80">
          You've opted out of public leaderboards — others won't see your rank. You can re-enable this in Settings.
        </Card>
      )}
    </div>
  );
}
