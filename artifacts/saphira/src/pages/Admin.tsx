import React, { useState } from "react";
import {
  useGetAdminStats,
  useAdminListChallenges, useAdminCreateChallenge, useAdminDeleteChallenge,
  useAdminListEvents, useAdminCreateEvent, useAdminDeleteEvent,
  useAdminListUsers,
} from "@workspace/api-client-react";
import { Card, Button, AnimatedSection, Badge, Input, Textarea, Label } from "@/components/ui";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Users, Target, CalendarHeart, MessageSquare, Plus, Trash2, Shield, ShieldOff } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { cn } from "@/lib/utils";

type Tab = "challenges" | "events" | "users";

export default function Admin() {
  const { data: stats } = useGetAdminStats();
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<Tab>("challenges");

  return (
    <div className="space-y-8">
      <header>
        <h1 className="text-4xl font-display font-bold mb-2 text-gradient">Admin Citadel</h1>
        <p className="text-muted-foreground">Manage the Saphira universe.</p>
      </header>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: "Total Users", val: stats?.totalUsers, icon: Users, color: "text-blue-400" },
          { label: "Missions Done", val: stats?.totalChallengeCompletions, icon: Target, color: "text-green-400" },
          { label: "Coach Sessions", val: stats?.totalCoachSessions, icon: MessageSquare, color: "text-primary" },
          { label: "Events Logged", val: stats?.totalEvents, icon: CalendarHeart, color: "text-accent" },
        ].map((s, i) => (
          <AnimatedSection key={i} delay={i * 0.1}>
            <Card glass className="p-5 flex flex-col items-center text-center">
              <s.icon className={`w-8 h-8 mb-3 opacity-80 ${s.color}`} />
              <div className="text-3xl font-bold mb-1">{s.val || 0}</div>
              <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">{s.label}</div>
            </Card>
          </AnimatedSection>
        ))}
      </div>

      <div className="flex gap-2 border-b border-white/10 pb-1">
        {(["challenges", "events", "users"] as Tab[]).map(tab => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={cn(
              "px-5 py-2.5 rounded-t-xl text-sm font-semibold capitalize transition-all",
              activeTab === tab ? "bg-white/10 text-white border-b-2 border-primary" : "text-muted-foreground hover:text-white"
            )}
          >
            {tab}
          </button>
        ))}
      </div>

      {activeTab === "challenges" && <ChallengesTab />}
      {activeTab === "events" && <EventsTab />}
      {activeTab === "users" && <UsersTab />}
    </div>
  );
}

function ChallengesTab() {
  const { data: challenges } = useAdminListChallenges();
  const createMutation = useAdminCreateChallenge();
  const deleteMutation = useAdminDeleteChallenge();
  const queryClient = useQueryClient();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [formData, setFormData] = useState({
    title: "", description: "", category: "Comfort Zone", difficulty: "Easy", points: 10, active: true
  });

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    createMutation.mutate({ data: formData }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: ["/api/admin/challenges"] });
        setIsDialogOpen(false);
        setFormData({ title: "", description: "", category: "Comfort Zone", difficulty: "Easy", points: 10, active: true });
      }
    });
  };

  const handleDelete = (id: number) => {
    if (!confirm("Delete this challenge?")) return;
    deleteMutation.mutate({ id }, {
      onSuccess: () => queryClient.invalidateQueries({ queryKey: ["/api/admin/challenges"] }),
    });
  };

  return (
    <AnimatedSection>
      <Card glass className="p-6">
        <div className="flex justify-between items-center mb-6">
          <h2 className="text-2xl font-bold">Manage Challenges</h2>
          <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
            <DialogTrigger asChild>
              <Button size="sm"><Plus className="w-4 h-4 mr-2"/> New Challenge</Button>
            </DialogTrigger>
            <DialogContent className="glass-card border-white/10 sm:max-w-lg">
              <DialogHeader>
                <DialogTitle>Create Challenge</DialogTitle>
              </DialogHeader>
              <form onSubmit={handleCreate} className="space-y-4 pt-4">
                <div className="space-y-2"><Label>Title</Label><Input required value={formData.title} onChange={e=>setFormData({...formData, title: e.target.value})}/></div>
                <div className="space-y-2"><Label>Description</Label><Textarea required value={formData.description} onChange={e=>setFormData({...formData, description: e.target.value})}/></div>
                <div className="grid grid-cols-3 gap-4">
                  <div className="space-y-2">
                    <Label>Category</Label>
                    <select className="w-full h-12 rounded-xl bg-black/40 border border-white/10 px-3" value={formData.category} onChange={e=>setFormData({...formData, category: e.target.value})}>
                      <option>Comfort Zone</option><option>Playful</option><option>Bold</option>
                    </select>
                  </div>
                  <div className="space-y-2">
                    <Label>Difficulty</Label>
                    <select className="w-full h-12 rounded-xl bg-black/40 border border-white/10 px-3" value={formData.difficulty} onChange={e=>setFormData({...formData, difficulty: e.target.value})}>
                      <option>Easy</option><option>Medium</option><option>Hard</option>
                    </select>
                  </div>
                  <div className="space-y-2"><Label>Points</Label><Input type="number" required value={formData.points} onChange={e=>setFormData({...formData, points: parseInt(e.target.value)})}/></div>
                </div>
                <Button type="submit" className="w-full mt-4" disabled={createMutation.isPending}>Save Challenge</Button>
              </form>
            </DialogContent>
          </Dialog>
        </div>
        
        <div className="space-y-3">
          {challenges?.map(c => (
            <div key={c.id} className="flex justify-between items-center p-4 rounded-xl bg-white/5 border border-white/10">
              <div>
                <div className="font-bold text-lg">{c.title}</div>
                <div className="text-sm text-muted-foreground">{c.category} &middot; {c.difficulty}</div>
              </div>
              <div className="flex items-center gap-3">
                <Badge variant="gold">{c.points} pts</Badge>
                <button onClick={() => handleDelete(c.id)} className="text-red-400 hover:text-red-300 transition-colors p-1">
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
          {(!challenges || challenges.length === 0) && (
            <div className="text-center text-muted-foreground py-8">No challenges yet.</div>
          )}
        </div>
      </Card>
    </AnimatedSection>
  );
}

function EventsTab() {
  const { data: events } = useAdminListEvents();
  const createMutation = useAdminCreateEvent();
  const deleteMutation = useAdminDeleteEvent();
  const queryClient = useQueryClient();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [formData, setFormData] = useState({
    title: "", description: "", city: "", date: "", category: "Social", points: 15, active: true
  });

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    createMutation.mutate({ data: formData }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: ["/api/admin/events"] });
        setIsDialogOpen(false);
        setFormData({ title: "", description: "", city: "", date: "", category: "Social", points: 15, active: true });
      }
    });
  };

  const handleDelete = (id: number) => {
    if (!confirm("Delete this event?")) return;
    deleteMutation.mutate({ id }, {
      onSuccess: () => queryClient.invalidateQueries({ queryKey: ["/api/admin/events"] }),
    });
  };

  return (
    <AnimatedSection>
      <Card glass className="p-6">
        <div className="flex justify-between items-center mb-6">
          <h2 className="text-2xl font-bold">Manage Events</h2>
          <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
            <DialogTrigger asChild>
              <Button size="sm"><Plus className="w-4 h-4 mr-2"/> New Event</Button>
            </DialogTrigger>
            <DialogContent className="glass-card border-white/10 sm:max-w-lg">
              <DialogHeader>
                <DialogTitle>Create Event</DialogTitle>
              </DialogHeader>
              <form onSubmit={handleCreate} className="space-y-4 pt-4">
                <div className="space-y-2"><Label>Title</Label><Input required value={formData.title} onChange={e=>setFormData({...formData, title: e.target.value})}/></div>
                <div className="space-y-2"><Label>Description</Label><Textarea required value={formData.description} onChange={e=>setFormData({...formData, description: e.target.value})}/></div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2"><Label>City</Label><Input required value={formData.city} onChange={e=>setFormData({...formData, city: e.target.value})}/></div>
                  <div className="space-y-2"><Label>Date</Label><Input type="datetime-local" required value={formData.date} onChange={e=>setFormData({...formData, date: e.target.value})}/></div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>Category</Label>
                    <select className="w-full h-12 rounded-xl bg-black/40 border border-white/10 px-3" value={formData.category} onChange={e=>setFormData({...formData, category: e.target.value})}>
                      <option>Social</option><option>Workshop</option><option>Mixer</option><option>Adventure</option>
                    </select>
                  </div>
                  <div className="space-y-2"><Label>Points</Label><Input type="number" required value={formData.points} onChange={e=>setFormData({...formData, points: parseInt(e.target.value)})}/></div>
                </div>
                <Button type="submit" className="w-full mt-4" disabled={createMutation.isPending}>Save Event</Button>
              </form>
            </DialogContent>
          </Dialog>
        </div>

        <div className="space-y-3">
          {events?.map(e => (
            <div key={e.id} className="flex justify-between items-center p-4 rounded-xl bg-white/5 border border-white/10">
              <div>
                <div className="font-bold text-lg">{e.title}</div>
                <div className="text-sm text-muted-foreground">
                  {e.city} &middot; {new Date(e.date).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })} &middot; {e.category}
                </div>
              </div>
              <div className="flex items-center gap-3">
                <Badge variant="gold">{e.points} pts</Badge>
                <button onClick={() => handleDelete(e.id)} className="text-red-400 hover:text-red-300 transition-colors p-1">
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
          {(!events || events.length === 0) && (
            <div className="text-center text-muted-foreground py-8">No events yet.</div>
          )}
        </div>
      </Card>
    </AnimatedSection>
  );
}

function UsersTab() {
  const { data: users } = useAdminListUsers();

  return (
    <AnimatedSection>
      <Card glass className="p-6">
        <div className="flex justify-between items-center mb-6">
          <h2 className="text-2xl font-bold">Users</h2>
          <span className="text-sm text-muted-foreground">{users?.length || 0} total</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-white/10 text-left text-muted-foreground">
                <th className="pb-3 pr-4">Name</th>
                <th className="pb-3 pr-4">Email</th>
                <th className="pb-3 pr-4">City</th>
                <th className="pb-3 pr-4">Archetype</th>
                <th className="pb-3 pr-4">Onboarded</th>
                <th className="pb-3">Role</th>
              </tr>
            </thead>
            <tbody>
              {users?.map(u => (
                <tr key={u.authId} className="border-b border-white/5 hover:bg-white/5 transition-colors">
                  <td className="py-3 pr-4 font-medium">{u.name || "—"}</td>
                  <td className="py-3 pr-4 text-muted-foreground">{u.email || "—"}</td>
                  <td className="py-3 pr-4">{u.city || "—"}</td>
                  <td className="py-3 pr-4">{u.archetypeName || "—"}</td>
                  <td className="py-3 pr-4">
                    {u.onboardingComplete ? (
                      <Badge variant="outline" className="border-green-500/30 text-green-400">Yes</Badge>
                    ) : (
                      <Badge variant="outline" className="border-red-500/30 text-red-400">No</Badge>
                    )}
                  </td>
                  <td className="py-3">
                    {u.isAdmin ? (
                      <span className="flex items-center gap-1 text-accent"><Shield className="w-3.5 h-3.5" /> Admin</span>
                    ) : (
                      <span className="flex items-center gap-1 text-muted-foreground"><ShieldOff className="w-3.5 h-3.5" /> User</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {(!users || users.length === 0) && (
          <div className="text-center text-muted-foreground py-8">No users yet.</div>
        )}
      </Card>
    </AnimatedSection>
  );
}
