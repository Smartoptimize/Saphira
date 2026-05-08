import React from "react";
import { useParams, Link } from "wouter";
import { useGetPublicProfile, useCreateUserBlock, useGetCurrentUser } from "@workspace/api-client-react";
import { Card, Button, Badge, AnimatedSection } from "@/components/ui";
import { ArrowLeft, MapPin, Trophy, Crown, Ban, AlertTriangle } from "lucide-react";
import { PostCard } from "./Community";
import { useToast } from "@/hooks/use-toast";

export default function PublicProfile() {
  const params = useParams();
  const userId = String(params.userId || "");
  const { data: profile, isLoading } = useGetPublicProfile(userId);
  const { data: me } = useGetCurrentUser();
  const blockMutation = useCreateUserBlock();
  const { toast } = useToast();

  if (isLoading) return <div className="text-center text-muted-foreground py-12">Loading profile…</div>;
  if (!profile) return <div className="text-center text-muted-foreground py-12">Profile not found.</div>;

  const isMe = me?.authId === profile.id;
  const initials = (profile.name || "?").slice(0, 1).toUpperCase();

  function handleBlock() {
    if (!confirm(`Block ${profile?.name || "this user"}?`)) return;
    blockMutation.mutate({ data: { userId } }, {
      onSuccess: () => toast({ title: "User blocked" }),
    });
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <Link href="/community" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="w-4 h-4" /> Back to Inner Circle
      </Link>

      {profile.isBanned && (
        <div data-testid="profile-banned-banner" className="rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-3 flex items-center gap-3 text-destructive">
          <Ban className="w-5 h-5 flex-shrink-0" />
          <div className="text-sm">This account has been suspended by the Saphira team. Their content is hidden.</div>
        </div>
      )}
      {!profile.isBanned && profile.hasWarning && isMe && (
        <div data-testid="profile-warning-banner" className="rounded-xl border border-amber-400/40 bg-amber-400/10 px-4 py-3 flex items-center gap-3 text-amber-200">
          <AlertTriangle className="w-5 h-5 flex-shrink-0" />
          <div className="text-sm">A moderator has issued you a warning. Please review the community guidelines to avoid suspension.</div>
        </div>
      )}

      <AnimatedSection>
        <Card glass className="p-8">
          <div className="flex items-start gap-5">
            <div className="w-20 h-20 rounded-full bg-gradient-to-br from-primary to-fuchsia-600 flex items-center justify-center text-3xl text-white font-bold flex-shrink-0" data-testid="profile-avatar">
              {initials}
            </div>
            <div className="flex-1 min-w-0">
              <h1 className="text-3xl font-display font-bold mb-1" data-testid="profile-name">{profile.name || "Anonymous"}</h1>
              <div className="flex flex-wrap items-center gap-3 text-sm text-muted-foreground mb-4">
                {profile.archetypeName && (
                  <span className="inline-flex items-center gap-1"><Crown className="w-4 h-4 text-accent" /> {profile.archetypeName}</span>
                )}
                {profile.city && (
                  <span className="inline-flex items-center gap-1"><MapPin className="w-4 h-4" /> {profile.city}</span>
                )}
                <span className="inline-flex items-center gap-1"><Trophy className="w-4 h-4 text-amber-300" /> Level {profile.level}</span>
                <Badge variant="gold">{profile.totalPoints} pts</Badge>
              </div>
              {!isMe && (
                <Button variant="outline" size="sm" onClick={handleBlock} data-testid="block-user-button">
                  <Ban className="w-4 h-4 mr-2" /> Block
                </Button>
              )}
            </div>
          </div>
        </Card>
      </AnimatedSection>

      <div>
        <h2 className="text-xl font-bold mb-4">Recent posts</h2>
        {profile.recentPosts.length === 0 ? (
          <Card glass className="p-8 text-center text-muted-foreground">No public posts yet.</Card>
        ) : (
          <div className="space-y-4">
            {profile.recentPosts.map(p => <PostCard key={p.id} post={p} />)}
          </div>
        )}
      </div>
    </div>
  );
}
