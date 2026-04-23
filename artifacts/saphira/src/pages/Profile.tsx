import React, { useState } from "react";
import { Link } from "wouter";
import { useGetCurrentUser, useUpdateCurrentUser, useGetUserProgress, useListUserBadges } from "@workspace/api-client-react";
import { Card, Button, Input, Label, AnimatedSection } from "@/components/ui";
import { Settings, User, MapPin, Sparkles, Trophy, Award, Compass } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

function formatAwardedDate(iso: string) {
  const d = new Date(iso);
  if (isNaN(d.getTime())) return iso;
  return d.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
}

export default function Profile() {
  const { data: user, refetch } = useGetCurrentUser();
  const { data: progress } = useGetUserProgress();
  const { data: badges, isLoading: badgesLoading } = useListUserBadges();
  const updateMutation = useUpdateCurrentUser();
  const { toast } = useToast();

  const [formData, setFormData] = useState({
    name: user?.name || "",
    city: user?.city || "",
    preferredVoice: user?.preferredVoice || "warm"
  });

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    updateMutation.mutate({ data: formData }, {
      onSuccess: () => {
        refetch();
        toast({ title: "Profile updated successfully" });
      }
    });
  };

  return (
    <div className="max-w-4xl mx-auto space-y-8">
      <header>
        <h1 className="text-4xl font-display font-bold mb-3">Your Profile</h1>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
        <div className="md:col-span-1 space-y-6">
          <AnimatedSection>
            <Card glass className="p-6 text-center">
              <div className="w-24 h-24 rounded-full bg-gradient-to-br from-primary to-fuchsia-600 mx-auto mb-4 flex items-center justify-center shadow-lg">
                <User className="w-10 h-10 text-white" />
              </div>
              <h2 className="text-2xl font-bold">{user?.name}</h2>
              <div className="flex items-center justify-center text-muted-foreground mt-1 mb-6">
                <MapPin className="w-4 h-4 mr-1" /> {user?.city}
              </div>
              
              <div className="bg-white/5 rounded-xl p-4 border border-white/10 text-left">
                <div className="text-xs font-semibold text-muted-foreground uppercase mb-1">Lifetime Points</div>
                <div className="text-2xl font-display font-bold text-accent flex items-center">
                  <Trophy className="w-5 h-5 mr-2" /> {progress?.totalPoints || 0}
                </div>
              </div>
            </Card>
          </AnimatedSection>
        </div>

        <div className="md:col-span-2">
          <AnimatedSection delay={0.1}>
            <Card glass className="p-8">
              <div className="flex items-center gap-3 mb-6 pb-4 border-b border-white/10">
                <Settings className="w-5 h-5 text-primary" />
                <h3 className="text-xl font-bold">Settings</h3>
              </div>
              
              <form onSubmit={handleSave} className="space-y-6">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <Label>Display Name</Label>
                    <Input 
                      value={formData.name}
                      onChange={e => setFormData({...formData, name: e.target.value})}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>City</Label>
                    <Input 
                      value={formData.city}
                      onChange={e => setFormData({...formData, city: e.target.value})}
                    />
                  </div>
                </div>

                <div className="space-y-3">
                  <Label>Saphira Coach Voice Preference</Label>
                  <select 
                    className="w-full h-12 rounded-xl border border-white/10 bg-black/40 px-4 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 appearance-none"
                    value={formData.preferredVoice}
                    onChange={e => setFormData({...formData, preferredVoice: e.target.value})}
                  >
                    <option value="warm">Warm & Encouraging</option>
                    <option value="playful">Playful & Teasing</option>
                    <option value="direct">Bold & Direct</option>
                  </select>
                </div>

                <div className="pt-4 flex justify-end">
                  <Button type="submit" disabled={updateMutation.isPending}>
                    {updateMutation.isPending ? "Saving..." : "Save Changes"} <Sparkles className="w-4 h-4 ml-2"/>
                  </Button>
                </div>
              </form>
            </Card>
          </AnimatedSection>
        </div>

        <div className="md:col-span-3">
          <AnimatedSection delay={0.2}>
            <Card glass className="p-8">
              <div className="flex items-center justify-between mb-6 pb-4 border-b border-white/10">
                <div className="flex items-center gap-3">
                  <Award className="w-5 h-5 text-accent" />
                  <h3 className="text-xl font-bold">Badges</h3>
                  {badges && badges.length > 0 && (
                    <span className="text-sm text-muted-foreground">
                      {badges.length} earned
                    </span>
                  )}
                </div>
              </div>

              {badgesLoading && (
                <div className="text-center text-muted-foreground py-10">Loading badges...</div>
              )}

              {!badgesLoading && (!badges || badges.length === 0) && (
                <div className="text-center py-10">
                  <div className="w-16 h-16 rounded-full bg-white/5 border border-white/10 mx-auto mb-4 flex items-center justify-center">
                    <Award className="w-8 h-8 text-muted-foreground" />
                  </div>
                  <h4 className="text-lg font-semibold mb-2">No badges yet</h4>
                  <p className="text-muted-foreground mb-6 max-w-md mx-auto">
                    Complete a City Hunt to earn your first badge and start your collection.
                  </p>
                  <Link href="/hunts">
                    <Button>
                      <Compass className="w-4 h-4 mr-2" /> Explore City Hunts
                    </Button>
                  </Link>
                </div>
              )}

              {!badgesLoading && badges && badges.length > 0 && (
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-5">
                  {badges.map((ub) => (
                    <div
                      key={ub.id}
                      className="bg-white/5 rounded-xl border border-white/10 p-4 text-center hover:border-primary/40 transition-colors"
                    >
                      <div className="w-20 h-20 mx-auto mb-3 rounded-full bg-gradient-to-br from-primary/30 to-fuchsia-600/30 border border-white/10 flex items-center justify-center overflow-hidden">
                        {ub.badge?.imageUrl ? (
                          <img
                            src={ub.badge.imageUrl}
                            alt={ub.badge.name}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <Award className="w-10 h-10 text-accent" />
                        )}
                      </div>
                      <div className="font-semibold text-sm mb-1">{ub.badge?.name}</div>
                      {ub.badge?.description && (
                        <div className="text-xs text-muted-foreground mb-2 line-clamp-2">
                          {ub.badge.description}
                        </div>
                      )}
                      <div className="text-[11px] uppercase tracking-wide text-muted-foreground">
                        Earned {formatAwardedDate(ub.awardedAt)}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </AnimatedSection>
        </div>
      </div>
    </div>
  );
}
