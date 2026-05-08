import React, { useState } from "react";
import {
  useGetAdminStats,
  useAdminListChallenges, useAdminCreateChallenge, useAdminDeleteChallenge,
  useAdminListUsers,
  useAdminListEvents, useAdminCreateEvent, useAdminUpdateEvent, useAdminDeleteEvent,
  useAdminListEventSuggestions, useAdminDecideEventSuggestion,
  useAdminListCommunityReports, useAdminUpdateCommunityReport,
  useAdminSetPostHidden, useAdminSetCommentHidden,
  useAdminSetUserBanned, useAdminWarnUser,
  getAdminListCommunityReportsQueryKey,
  getAdminListUsersQueryKey,
  useAdminListHunts, useAdminCreateHunt, useAdminUpdateHunt, useAdminDeleteHunt,
  useAdminListBadges, useAdminCreateBadge,
  getAdminListHuntsQueryKey, getAdminListBadgesQueryKey,
  useListFeedback,
} from "@workspace/api-client-react";
import type { HuntStepInput } from "@workspace/api-client-react";
import { Card, Button, AnimatedSection, Badge, Input, Textarea, Label } from "@/components/ui";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Users, Target, MessageSquare, Plus, Trash2, Shield, ShieldOff, CalendarHeart, Inbox, Power, PowerOff, Check, X, Pencil, ShieldAlert, EyeOff, Eye, Ban as BanIcon, Megaphone, Compass, ArrowUp, ArrowDown } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { cn } from "@/lib/utils";
import { useToast } from "@/hooks/use-toast";

type Tab = "challenges" | "events" | "hunts" | "suggestions" | "users" | "moderation" | "feedback";

const LAUNCH_CITIES = [
  "New York", "Los Angeles", "San Francisco", "Chicago",
  "Austin", "Miami", "London", "Toronto",
];

export default function Admin() {
  const { data: stats } = useGetAdminStats();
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
          { label: "Events", val: stats?.totalEvents, icon: CalendarHeart, color: "text-pink-400" },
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

      <div className="flex gap-2 border-b border-white/10 pb-1 flex-wrap">
        {(["challenges", "events", "hunts", "suggestions", "users", "moderation", "feedback"] as Tab[]).map(tab => (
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
      {activeTab === "hunts" && <HuntsTab />}
      {activeTab === "suggestions" && <SuggestionsTab />}
      {activeTab === "users" && <UsersTab />}
      {activeTab === "moderation" && <ModerationTab />}
      {activeTab === "feedback" && <FeedbackTab />}
    </div>
  );
}

function ModerationTab() {
  const { data: reports } = useAdminListCommunityReports();
  const { data: users } = useAdminListUsers();
  const updateReport = useAdminUpdateCommunityReport();
  const hidePost = useAdminSetPostHidden();
  const hideComment = useAdminSetCommentHidden();
  const banUser = useAdminSetUserBanned();
  const warnUser = useAdminWarnUser();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [warnTarget, setWarnTarget] = useState<{ id: string; name: string | null } | null>(null);
  const [warnText, setWarnText] = useState("");

  function refresh() {
    queryClient.invalidateQueries({ queryKey: getAdminListCommunityReportsQueryKey() });
    queryClient.invalidateQueries({ queryKey: getAdminListUsersQueryKey() });
  }

  function handleHide(report: any, hidden: boolean) {
    const mutation = report.targetType === "post" ? hidePost : hideComment;
    mutation.mutate({ id: report.targetId, data: { hidden, reason: hidden ? "Hidden by moderator" : undefined } }, {
      onSuccess: () => { toast({ title: hidden ? "Hidden" : "Restored" }); refresh(); },
    });
  }

  function handleStatus(reportId: number, status: "open" | "reviewed" | "resolved" | "dismissed") {
    updateReport.mutate({ id: reportId, data: { status } }, {
      onSuccess: () => { toast({ title: `Marked ${status}` }); refresh(); },
    });
  }

  function handleBan(userId: string, banned: boolean) {
    if (!confirm(banned ? "Ban this user from the community?" : "Unban this user?")) return;
    banUser.mutate({ userId, data: { banned } }, {
      onSuccess: () => { toast({ title: banned ? "Banned" : "Unbanned" }); refresh(); },
    });
  }

  function submitWarning() {
    if (!warnTarget) return;
    warnUser.mutate({ userId: warnTarget.id, data: { warning: warnText.trim() } }, {
      onSuccess: () => { toast({ title: "Warning sent" }); setWarnTarget(null); setWarnText(""); refresh(); },
    });
  }

  return (
    <AnimatedSection>
      <div className="space-y-6">
        <Card glass className="p-6">
          <div className="flex items-center gap-3 mb-6">
            <ShieldAlert className="w-5 h-5 text-amber-300" />
            <h2 className="text-2xl font-bold">Moderation queue</h2>
            <span className="text-sm text-muted-foreground">{reports?.filter(r => r.status === "open").length ?? 0} open</span>
          </div>

          {(!reports || reports.length === 0) ? (
            <div className="text-center text-muted-foreground py-8">No reports yet.</div>
          ) : (
            <div className="space-y-3">
              {reports.map(r => (
                <div key={r.id} className="p-4 rounded-xl bg-white/5 border border-white/10" data-testid={`report-${r.id}`}>
                  <div className="flex flex-wrap items-start justify-between gap-3 mb-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap text-xs text-muted-foreground mb-1">
                        <Badge className="border-white/10 bg-white/5">{r.targetType}</Badge>
                        <Badge className={cn("border", r.status === "open" ? "border-amber-500/40 text-amber-300 bg-amber-500/10" : "border-white/10 bg-white/5")}>{r.status}</Badge>
                        <span>{new Date(r.createdAt).toLocaleString()}</span>
                        {r.targetHidden && <Badge className="border-red-500/30 text-red-300 bg-red-500/10">hidden</Badge>}
                      </div>
                      <div className="text-sm font-medium mb-2">Reason: <span className="font-normal text-foreground/80">{r.reason}</span></div>
                      <div className="text-xs text-muted-foreground mb-1">By {r.targetAuthorName || r.targetAuthorId || "unknown"}</div>
                      {r.targetSnippet ? (
                        <div className="text-sm bg-black/30 rounded-lg p-3 border border-white/5 whitespace-pre-wrap">{r.targetSnippet}</div>
                      ) : (
                        <div className="text-xs text-muted-foreground italic">[Target deleted]</div>
                      )}
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {r.targetSnippet && (
                      <Button size="sm" variant="outline" onClick={() => handleHide(r, !r.targetHidden)} data-testid={`hide-${r.id}`}>
                        {r.targetHidden ? (<><Eye className="w-4 h-4 mr-1" /> Restore</>) : (<><EyeOff className="w-4 h-4 mr-1" /> Hide</>)}
                      </Button>
                    )}
                    {r.targetAuthorId && (
                      <>
                        <Button size="sm" variant="outline" onClick={() => setWarnTarget({ id: r.targetAuthorId!, name: r.targetAuthorName })} data-testid={`warn-${r.id}`}>
                          <Megaphone className="w-4 h-4 mr-1" /> Warn
                        </Button>
                        <Button size="sm" variant="outline" onClick={() => handleBan(r.targetAuthorId!, true)} data-testid={`ban-${r.id}`}>
                          <BanIcon className="w-4 h-4 mr-1" /> Ban
                        </Button>
                        <Button size="sm" variant="ghost" onClick={() => handleBan(r.targetAuthorId!, false)} data-testid={`unban-${r.id}`}>
                          Unban
                        </Button>
                      </>
                    )}
                    <div className="ml-auto flex gap-2">
                      {r.status !== "reviewed" && <Button size="sm" variant="ghost" onClick={() => handleStatus(r.id, "reviewed")}>Mark reviewed</Button>}
                      {r.status !== "resolved" && <Button size="sm" variant="ghost" onClick={() => handleStatus(r.id, "resolved")}>Resolve</Button>}
                      {r.status !== "dismissed" && <Button size="sm" variant="ghost" onClick={() => handleStatus(r.id, "dismissed")}>Dismiss</Button>}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Dialog open={!!warnTarget} onOpenChange={(o) => !o && setWarnTarget(null)}>
          <DialogContent className="glass-card border-white/10">
            <DialogHeader>
              <DialogTitle>Warn {warnTarget?.name || "user"}</DialogTitle>
            </DialogHeader>
            <Textarea value={warnText} onChange={e => setWarnText(e.target.value)} maxLength={500} placeholder="Warning message…" data-testid="warn-input" />
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="ghost" onClick={() => setWarnTarget(null)}>Cancel</Button>
              <Button onClick={submitWarning} disabled={!warnText.trim()} data-testid="warn-submit">Send warning</Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </AnimatedSection>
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

const EMPTY_EVENT_FORM = {
  title: "", description: "", city: "New York", venue: "",
  category: "Mixer", difficulty: "Easy", points: 25,
  date: "", imageUrl: "", active: true,
};

function toLocalDateTimeInput(iso: string): string {
  const d = new Date(iso);
  const off = d.getTimezoneOffset();
  const local = new Date(d.getTime() - off * 60000);
  return local.toISOString().slice(0, 16);
}

function EventsTab() {
  const { data: events } = useAdminListEvents();
  const createMutation = useAdminCreateEvent();
  const updateMutation = useAdminUpdateEvent();
  const deleteMutation = useAdminDeleteEvent();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_EVENT_FORM);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [filterCity, setFilterCity] = useState<string>("All");

  const refresh = () => queryClient.invalidateQueries({ queryKey: ["/api/admin/events"] });

  const openCreate = () => {
    setEditingId(null);
    setForm(EMPTY_EVENT_FORM);
    setOpen(true);
  };

  const openEdit = (e: NonNullable<typeof events>[number]) => {
    if (!e) return;
    setEditingId(e.id);
    setForm({
      title: e.title,
      description: e.description,
      city: e.city,
      venue: e.venue ?? "",
      category: e.category,
      difficulty: e.difficulty,
      points: e.points,
      date: toLocalDateTimeInput(e.date),
      imageUrl: e.imageUrl ?? "",
      active: e.active,
    });
    setOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const payload = {
      ...form,
      venue: form.venue || undefined,
      imageUrl: form.imageUrl || undefined,
      date: new Date(form.date).toISOString(),
    };
    const onSuccess = () => {
      refresh();
      setOpen(false);
      setEditingId(null);
      setForm(EMPTY_EVENT_FORM);
    };
    if (editingId != null) {
      updateMutation.mutate({ id: editingId, data: payload }, { onSuccess });
    } else {
      createMutation.mutate({ data: payload }, { onSuccess });
    }
  };

  const toggleActive = (id: number, active: boolean) => {
    updateMutation.mutate({ id, data: { active: !active } }, { onSuccess: refresh });
  };

  const handleDelete = (id: number) => {
    if (!confirm("Delete this event?")) return;
    deleteMutation.mutate({ id }, { onSuccess: refresh });
  };

  const isPending = createMutation.isPending || updateMutation.isPending;

  const filtered = (events ?? []).filter((e) => filterCity === "All" || e.city === filterCity);

  return (
    <AnimatedSection>
      <Card glass className="p-6">
        <div className="flex justify-between items-center mb-4 flex-wrap gap-3">
          <h2 className="text-2xl font-bold">Manage Events</h2>
          <Button size="sm" onClick={openCreate}><Plus className="w-4 h-4 mr-2"/> New Event</Button>
          <Dialog open={open} onOpenChange={(v) => { setOpen(v); if (!v) { setEditingId(null); setForm(EMPTY_EVENT_FORM); } }}>
            <DialogContent className="glass-card border-white/10 sm:max-w-lg">
              <DialogHeader>
                <DialogTitle>{editingId != null ? "Edit Event" : "Create Event"}</DialogTitle>
              </DialogHeader>
              <form onSubmit={handleSubmit} className="space-y-4 pt-4">
                <div className="space-y-2"><Label>Title</Label><Input required value={form.title} onChange={e => setForm({ ...form, title: e.target.value })}/></div>
                <div className="space-y-2"><Label>Description</Label><Textarea required value={form.description} onChange={e => setForm({ ...form, description: e.target.value })}/></div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-2">
                    <Label>City</Label>
                    <select className="w-full h-12 rounded-xl bg-black/40 border border-white/10 px-3" value={form.city} onChange={e => setForm({ ...form, city: e.target.value })}>
                      {LAUNCH_CITIES.map(c => <option key={c}>{c}</option>)}
                    </select>
                  </div>
                  <div className="space-y-2"><Label>Venue</Label><Input value={form.venue} onChange={e => setForm({ ...form, venue: e.target.value })}/></div>
                </div>
                <div className="grid grid-cols-3 gap-3">
                  <div className="space-y-2">
                    <Label>Category</Label>
                    <select className="w-full h-12 rounded-xl bg-black/40 border border-white/10 px-3" value={form.category} onChange={e => setForm({ ...form, category: e.target.value })}>
                      <option>Mixer</option><option>Class</option><option>Social</option>
                      <option>Social Hobby</option><option>Group Date</option><option>Practice</option>
                    </select>
                  </div>
                  <div className="space-y-2">
                    <Label>Difficulty</Label>
                    <select className="w-full h-12 rounded-xl bg-black/40 border border-white/10 px-3" value={form.difficulty} onChange={e => setForm({ ...form, difficulty: e.target.value })}>
                      <option>Easy</option><option>Medium</option><option>Hard</option>
                    </select>
                  </div>
                  <div className="space-y-2"><Label>Points</Label><Input type="number" required value={form.points} onChange={e => setForm({ ...form, points: parseInt(e.target.value) })}/></div>
                </div>
                <div className="space-y-2"><Label>Date & time</Label><Input type="datetime-local" required value={form.date} onChange={e => setForm({ ...form, date: e.target.value })}/></div>
                <div className="space-y-2"><Label>Image URL</Label><Input value={form.imageUrl} onChange={e => setForm({ ...form, imageUrl: e.target.value })}/></div>
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" checked={form.active} onChange={e => setForm({ ...form, active: e.target.checked })} />
                  Active (visible to users)
                </label>
                <Button type="submit" className="w-full mt-2" disabled={isPending}>
                  {editingId != null ? "Update Event" : "Save Event"}
                </Button>
              </form>
            </DialogContent>
          </Dialog>
        </div>

        <div className="flex gap-2 mb-4 flex-wrap text-xs">
          {["All", ...LAUNCH_CITIES].map(c => (
            <button key={c} onClick={() => setFilterCity(c)}
              className={cn("px-3 py-1.5 rounded-full border transition-all",
                filterCity === c ? "bg-primary/20 border-primary/40 text-primary" : "border-white/10 text-muted-foreground hover:text-white")}>
              {c}
            </button>
          ))}
        </div>

        <div className="text-xs text-muted-foreground mb-3">{filtered.length} event(s)</div>

        <div className="space-y-2 max-h-[600px] overflow-y-auto pr-2">
          {filtered.map(e => (
            <div key={e.id} className={cn("flex justify-between items-center gap-4 p-3 rounded-xl bg-white/5 border border-white/10", !e.active && "opacity-50")}>
              <div className="flex-1 min-w-0">
                <div className="font-semibold truncate">{e.title}</div>
                <div className="text-xs text-muted-foreground truncate">
                  {e.city} · {e.venue ?? "—"} · {new Date(e.date).toLocaleString()}
                </div>
              </div>
              <Badge variant="outline" className="border-primary/30 text-primary text-xs">{e.category}</Badge>
              <Badge variant="gold">{e.points}</Badge>
              <button onClick={() => openEdit(e)} className="text-muted-foreground hover:text-white p-1" title="Edit">
                <Pencil className="w-4 h-4" />
              </button>
              <button onClick={() => toggleActive(e.id, e.active)} className="text-muted-foreground hover:text-white p-1" title={e.active ? "Disable" : "Enable"}>
                {e.active ? <Power className="w-4 h-4 text-green-400" /> : <PowerOff className="w-4 h-4" />}
              </button>
              <button onClick={() => handleDelete(e.id)} className="text-red-400 hover:text-red-300 p-1">
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
          {filtered.length === 0 && (
            <div className="text-center text-muted-foreground py-8">No events.</div>
          )}
        </div>
      </Card>
    </AnimatedSection>
  );
}

function SuggestionsTab() {
  const { data: suggestions } = useAdminListEventSuggestions();
  const decide = useAdminDecideEventSuggestion();
  const queryClient = useQueryClient();

  const handleDecide = (id: number, decision: "approved" | "rejected") => {
    decide.mutate({ id, data: { decision } }, {
      onSuccess: () => queryClient.invalidateQueries({ queryKey: ["/api/admin/event-suggestions"] }),
    });
  };

  const pending = (suggestions ?? []).filter((s) => s.status === "pending");
  const reviewed = (suggestions ?? []).filter((s) => s.status !== "pending");

  return (
    <AnimatedSection>
      <Card glass className="p-6">
        <div className="flex items-center gap-3 mb-6">
          <Inbox className="w-6 h-6 text-primary" />
          <h2 className="text-2xl font-bold">Event Suggestions</h2>
          <Badge variant="outline" className="border-primary/30 text-primary ml-auto">{pending.length} pending</Badge>
        </div>

        <div className="space-y-3 mb-8">
          {pending.length === 0 && (
            <div className="text-center text-muted-foreground py-8">No pending suggestions.</div>
          )}
          {pending.map((s) => (
            <div key={s.id} className="p-4 rounded-xl bg-white/5 border border-white/10">
              <div className="flex items-start justify-between gap-4 mb-2">
                <div className="flex-1">
                  <div className="font-bold">{s.title}</div>
                  <div className="text-xs text-muted-foreground">
                    {s.city}{s.venue ? ` · ${s.venue}` : ""}{s.category ? ` · ${s.category}` : ""}
                    {s.date ? ` · ${new Date(s.date).toLocaleString()}` : ""}
                  </div>
                </div>
                <div className="flex gap-2 shrink-0">
                  <button onClick={() => handleDecide(s.id, "approved")} className="px-3 py-1.5 rounded-lg bg-green-500/20 hover:bg-green-500/30 text-green-300 text-xs flex items-center gap-1">
                    <Check className="w-3 h-3" /> Approve
                  </button>
                  <button onClick={() => handleDecide(s.id, "rejected")} className="px-3 py-1.5 rounded-lg bg-red-500/20 hover:bg-red-500/30 text-red-300 text-xs flex items-center gap-1">
                    <X className="w-3 h-3" /> Reject
                  </button>
                </div>
              </div>
              <p className="text-sm text-foreground/80">{s.description}</p>
              <div className="text-xs text-muted-foreground mt-2">
                Suggested by {s.userName ?? "user"} on {new Date(s.createdAt).toLocaleDateString()}
              </div>
            </div>
          ))}
        </div>

        {reviewed.length > 0 && (
          <>
            <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-3">Reviewed</h3>
            <div className="space-y-2">
              {reviewed.map((s) => (
                <div key={s.id} className="flex items-center justify-between gap-3 p-3 rounded-xl bg-white/5 border border-white/10 text-sm">
                  <div className="flex-1 min-w-0">
                    <div className="font-medium truncate">{s.title}</div>
                    <div className="text-xs text-muted-foreground truncate">{s.city} · by {s.userName ?? "user"}</div>
                  </div>
                  <Badge
                    variant="outline"
                    className={cn(
                      "text-xs",
                      s.status === "approved" ? "border-green-400/40 text-green-300" : "border-red-400/40 text-red-300"
                    )}
                  >
                    {s.status}
                  </Badge>
                </div>
              ))}
            </div>
          </>
        )}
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

/* -------------------- Hunts admin -------------------- */

const EMPTY_HUNT_FORM = {
  title: "",
  description: "",
  city: "New York",
  theme: "Coffee",
  difficulty: "Easy",
  estimatedMinutes: 45,
  points: 80,
  saphiraVoiceLine: "",
  badgeId: undefined as number | undefined,
  active: true,
};

const EMPTY_STEP: HuntStepInput = { orderIndex: 1, title: "", description: "", hint: "" };

function HuntsTab() {
  const { data: hunts } = useAdminListHunts();
  const { data: badges } = useAdminListBadges();
  const createMutation = useAdminCreateHunt();
  const updateMutation = useAdminUpdateHunt();
  const deleteMutation = useAdminDeleteHunt();
  const queryClient = useQueryClient();

  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState(EMPTY_HUNT_FORM);
  const [steps, setSteps] = useState<HuntStepInput[]>([{ ...EMPTY_STEP }]);
  const [filterCity, setFilterCity] = useState<string>("All");

  const refresh = () => queryClient.invalidateQueries({ queryKey: getAdminListHuntsQueryKey() });

  const reset = () => {
    setEditingId(null);
    setForm(EMPTY_HUNT_FORM);
    setSteps([{ ...EMPTY_STEP }]);
  };

  const openCreate = () => { reset(); setOpen(true); };

  const openEdit = (h: NonNullable<typeof hunts>[number]) => {
    setEditingId(h.id);
    setForm({
      title: h.title,
      description: h.description,
      city: h.city,
      theme: h.theme,
      difficulty: h.difficulty,
      estimatedMinutes: h.estimatedMinutes,
      points: h.points,
      saphiraVoiceLine: h.saphiraVoiceLine ?? "",
      badgeId: h.badge?.id,
      active: h.active,
    });
    setSteps(
      [...h.steps]
        .sort((a, b) => a.orderIndex - b.orderIndex)
        .map((s, idx) => ({
          orderIndex: idx + 1,
          title: s.title,
          description: s.description,
          hint: s.hint ?? "",
        })),
    );
    setOpen(true);
  };

  const addStep = () =>
    setSteps((prev) => [...prev, { ...EMPTY_STEP, orderIndex: prev.length + 1 }]);

  const updateStep = (idx: number, patch: Partial<HuntStepInput>) =>
    setSteps((prev) => prev.map((s, i) => (i === idx ? { ...s, ...patch } : s)));

  const removeStep = (idx: number) =>
    setSteps((prev) => prev.filter((_, i) => i !== idx).map((s, i) => ({ ...s, orderIndex: i + 1 })));

  const moveStep = (idx: number, dir: -1 | 1) => {
    setSteps((prev) => {
      const next = [...prev];
      const target = idx + dir;
      if (target < 0 || target >= next.length) return prev;
      [next[idx], next[target]] = [next[target], next[idx]];
      return next.map((s, i) => ({ ...s, orderIndex: i + 1 }));
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanSteps = steps
      .filter((s) => s.title.trim() && s.description.trim())
      .map((s, i) => ({
        orderIndex: i + 1,
        title: s.title.trim(),
        description: s.description.trim(),
        ...(s.hint && s.hint.trim() ? { hint: s.hint.trim() } : {}),
      }));
    if (cleanSteps.length < 1) {
      alert("Add at least one step.");
      return;
    }
    const payload = {
      title: form.title,
      description: form.description,
      city: form.city,
      theme: form.theme,
      difficulty: form.difficulty,
      estimatedMinutes: form.estimatedMinutes,
      points: form.points,
      saphiraVoiceLine: form.saphiraVoiceLine.trim() || `Look at you. You did the thing. That's the energy that gets you everything you want.`,
      badgeId: form.badgeId ?? undefined,
      active: form.active,
      steps: cleanSteps,
    };
    const onSuccess = () => { refresh(); setOpen(false); reset(); };
    if (editingId != null) {
      updateMutation.mutate({ id: editingId, data: payload }, { onSuccess });
    } else {
      createMutation.mutate({ data: payload }, { onSuccess });
    }
  };

  const handleDelete = (id: number) => {
    if (!confirm("Delete this hunt? Step rows and any progress will cascade.")) return;
    deleteMutation.mutate({ id }, { onSuccess: refresh });
  };

  const isPending = createMutation.isPending || updateMutation.isPending;
  const filtered = (hunts ?? []).filter((h) => filterCity === "All" || h.city === filterCity);

  return (
    <AnimatedSection className="space-y-6">
      <BadgesCard />
      <Card glass className="p-6">
        <div className="flex justify-between items-center mb-4 flex-wrap gap-3">
          <h2 className="text-2xl font-bold flex items-center gap-2">
            <Compass className="w-6 h-6 text-primary" /> Manage Hunts
          </h2>
          <Button size="sm" onClick={openCreate}><Plus className="w-4 h-4 mr-2" /> New Hunt</Button>
          <Dialog open={open} onOpenChange={(v) => { setOpen(v); if (!v) reset(); }}>
            <DialogContent className="glass-card border-white/10 sm:max-w-2xl max-h-[90vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle>{editingId != null ? "Edit Hunt" : "Create Hunt"}</DialogTitle>
              </DialogHeader>
              <form onSubmit={handleSubmit} className="space-y-4 pt-4">
                <div className="space-y-2">
                  <Label>Title</Label>
                  <Input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
                </div>
                <div className="space-y-2">
                  <Label>Description</Label>
                  <Textarea required value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-2">
                    <Label>City</Label>
                    <select className="w-full h-12 rounded-xl bg-black/40 border border-white/10 px-3" value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })}>
                      {LAUNCH_CITIES.map((c) => <option key={c}>{c}</option>)}
                    </select>
                  </div>
                  <div className="space-y-2">
                    <Label>Theme</Label>
                    <Input required value={form.theme} onChange={(e) => setForm({ ...form, theme: e.target.value })} />
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-3">
                  <div className="space-y-2">
                    <Label>Difficulty</Label>
                    <select className="w-full h-12 rounded-xl bg-black/40 border border-white/10 px-3" value={form.difficulty} onChange={(e) => setForm({ ...form, difficulty: e.target.value })}>
                      <option>Easy</option><option>Medium</option><option>Hard</option>
                    </select>
                  </div>
                  <div className="space-y-2">
                    <Label>Minutes</Label>
                    <Input type="number" required value={form.estimatedMinutes} onChange={(e) => setForm({ ...form, estimatedMinutes: parseInt(e.target.value) || 0 })} />
                  </div>
                  <div className="space-y-2">
                    <Label>Points</Label>
                    <Input type="number" required value={form.points} onChange={(e) => setForm({ ...form, points: parseInt(e.target.value) || 0 })} />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label>Badge (optional)</Label>
                  <select className="w-full h-12 rounded-xl bg-black/40 border border-white/10 px-3"
                    value={form.badgeId ?? ""}
                    onChange={(e) => setForm({ ...form, badgeId: e.target.value ? Number(e.target.value) : undefined })}>
                    <option value="">— No badge —</option>
                    {(badges ?? []).map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
                  </select>
                </div>
                <div className="space-y-2">
                  <Label>Saphira voice line (on completion)</Label>
                  <Textarea
                    value={form.saphiraVoiceLine}
                    onChange={(e) => setForm({ ...form, saphiraVoiceLine: e.target.value })}
                    placeholder="What Saphira says out loud when the hunt is complete."
                  />
                </div>
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" checked={form.active} onChange={(e) => setForm({ ...form, active: e.target.checked })} />
                  Active (visible to users)
                </label>

                <div className="space-y-3 pt-3 border-t border-white/10">
                  <div className="flex items-center justify-between">
                    <Label className="text-base">Steps</Label>
                    <Button type="button" size="sm" variant="outline" onClick={addStep}><Plus className="w-3 h-3 mr-1" /> Add step</Button>
                  </div>
                  {steps.map((s, idx) => (
                    <div key={idx} className="rounded-xl border border-white/10 bg-white/5 p-3 space-y-2">
                      <div className="flex items-center justify-between text-xs text-muted-foreground">
                        <span>Step {idx + 1}</span>
                        <div className="flex gap-1">
                          <button type="button" onClick={() => moveStep(idx, -1)} className="p-1 hover:text-white"><ArrowUp className="w-3.5 h-3.5" /></button>
                          <button type="button" onClick={() => moveStep(idx, 1)} className="p-1 hover:text-white"><ArrowDown className="w-3.5 h-3.5" /></button>
                          <button type="button" onClick={() => removeStep(idx)} className="p-1 text-red-400 hover:text-red-300"><Trash2 className="w-3.5 h-3.5" /></button>
                        </div>
                      </div>
                      <Input placeholder="Step title" value={s.title} onChange={(e) => updateStep(idx, { title: e.target.value })} />
                      <Textarea placeholder="What the user does" value={s.description} onChange={(e) => updateStep(idx, { description: e.target.value })} />
                      <Input placeholder="Hint (optional)" value={s.hint ?? ""} onChange={(e) => updateStep(idx, { hint: e.target.value })} />
                    </div>
                  ))}
                </div>

                <Button type="submit" className="w-full mt-2" disabled={isPending}>
                  {editingId != null ? "Update Hunt" : "Save Hunt"}
                </Button>
              </form>
            </DialogContent>
          </Dialog>
        </div>

        <div className="flex gap-2 mb-4 flex-wrap text-xs">
          {["All", ...LAUNCH_CITIES].map((c) => (
            <button key={c} onClick={() => setFilterCity(c)}
              className={cn("px-3 py-1.5 rounded-full border transition-all",
                filterCity === c ? "bg-primary/20 border-primary/40 text-primary" : "border-white/10 text-muted-foreground hover:text-white")}>
              {c}
            </button>
          ))}
        </div>

        <div className="text-xs text-muted-foreground mb-3">{filtered.length} hunt(s)</div>

        <div className="space-y-2 max-h-[600px] overflow-y-auto pr-2">
          {filtered.map((h) => (
            <div key={h.id} className={cn("flex justify-between items-center gap-4 p-3 rounded-xl bg-white/5 border border-white/10", !h.active && "opacity-50")}>
              <div className="flex-1 min-w-0">
                <div className="font-semibold truncate">{h.title}</div>
                <div className="text-xs text-muted-foreground truncate">
                  {h.city} · {h.theme} · {h.difficulty} · {h.steps.length} step(s){h.badge ? ` · 🏅 ${h.badge.name}` : ""}
                </div>
              </div>
              <Badge variant="gold">{h.points}</Badge>
              <button onClick={() => openEdit(h)} className="text-muted-foreground hover:text-white p-1" title="Edit">
                <Pencil className="w-4 h-4" />
              </button>
              <button onClick={() => handleDelete(h.id)} className="text-red-400 hover:text-red-300 p-1">
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
          {filtered.length === 0 && (
            <div className="text-center text-muted-foreground py-8">No hunts.</div>
          )}
        </div>
      </Card>
    </AnimatedSection>
  );
}

function BadgesCard() {
  const { data: badges } = useAdminListBadges();
  const create = useAdminCreateBadge();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ key: "", name: "", description: "", imageUrl: "" });

  const slugify = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    create.mutate(
      {
        data: {
          key: form.key.trim() || slugify(form.name),
          name: form.name,
          description: form.description,
          imageUrl: form.imageUrl.trim() || undefined,
        },
      },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getAdminListBadgesQueryKey() });
          setOpen(false);
          setForm({ key: "", name: "", description: "", imageUrl: "" });
        },
      },
    );
  };

  return (
    <Card glass className="p-6">
      <div className="flex justify-between items-center mb-4 flex-wrap gap-3">
        <h2 className="text-2xl font-bold flex items-center gap-2">🏅 Badges</h2>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button size="sm"><Plus className="w-4 h-4 mr-2" /> New Badge</Button>
          </DialogTrigger>
          <DialogContent className="glass-card border-white/10 sm:max-w-md">
            <DialogHeader>
              <DialogTitle>Create Badge</DialogTitle>
            </DialogHeader>
            <form onSubmit={submit} className="space-y-4 pt-4">
              <div className="space-y-2">
                <Label>Name</Label>
                <Input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
              </div>
              <div className="space-y-2">
                <Label>Key (auto from name if blank)</Label>
                <Input
                  value={form.key}
                  placeholder={form.name ? slugify(form.name) : "coffee-shop-confidence"}
                  onChange={(e) => setForm({ ...form, key: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label>Description</Label>
                <Textarea required value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
              </div>
              <div className="space-y-2">
                <Label>Image URL (optional)</Label>
                <Input
                  type="url"
                  placeholder="https://..."
                  value={form.imageUrl}
                  onChange={(e) => setForm({ ...form, imageUrl: e.target.value })}
                />
                {form.imageUrl && (
                  <img src={form.imageUrl} alt="preview" className="w-20 h-20 rounded-lg object-cover border border-white/10" />
                )}
              </div>
              <Button type="submit" className="w-full mt-2" disabled={create.isPending}>
                {create.isPending ? "Saving..." : "Save Badge"}
              </Button>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
        {(badges ?? []).map((b) => (
          <div key={b.id} className="rounded-xl border border-white/10 bg-white/5 p-3 text-center">
            {b.imageUrl ? (
              <img src={b.imageUrl} alt={b.name} className="w-16 h-16 mx-auto mb-2 rounded-full object-cover border border-amber-400/30" />
            ) : (
              <div className="w-16 h-16 mx-auto mb-2 rounded-full bg-amber-500/10 border border-amber-400/30 flex items-center justify-center text-2xl">🏅</div>
            )}
            <div className="font-semibold text-sm leading-tight">{b.name}</div>
            <div className="text-xs text-muted-foreground mt-1 line-clamp-2">{b.description}</div>
          </div>
        ))}
        {(!badges || badges.length === 0) && (
          <div className="text-center text-muted-foreground py-8 col-span-full">No badges yet.</div>
        )}
      </div>
    </Card>
  );
}

function FeedbackTab() {
  const { data: items, isLoading } = useListFeedback();
  if (isLoading) return <div className="text-muted-foreground">Loading…</div>;
  if (!items || items.length === 0) return <Card glass className="p-8 text-center text-muted-foreground">No feedback yet.</Card>;
  return (
    <Card glass className="p-6 space-y-3" data-testid="admin-feedback-tab">
      <div className="text-sm text-muted-foreground mb-2">{items.length} entries (most recent first)</div>
      <ul className="space-y-3">
        {items.map((f) => (
          <li key={f.id} className="rounded-xl border border-white/10 bg-white/5 p-4">
            <div className="flex items-start justify-between gap-3 mb-2">
              <div className="flex items-center gap-2 text-sm">
                {f.rating !== null && f.rating !== undefined ? (
                  <Badge variant="gold">{"★".repeat(f.rating)}{"☆".repeat(5 - f.rating)}</Badge>
                ) : <Badge variant="outline">No rating</Badge>}
                {f.wouldPay === true && <Badge>Would pay</Badge>}
                {f.wouldPay === false && <Badge variant="outline">Wouldn't pay yet</Badge>}
                {f.page && <span className="text-xs text-muted-foreground font-mono">{f.page}</span>}
              </div>
              <div className="text-xs text-muted-foreground whitespace-nowrap">{new Date(f.createdAt).toLocaleString()}</div>
            </div>
            <div className="text-sm whitespace-pre-wrap">{f.message}</div>
            {f.userId && <div className="text-[10px] text-muted-foreground mt-2 font-mono">user: {f.userId}</div>}
          </li>
        ))}
      </ul>
    </Card>
  );
}
