import React, { useState } from "react";
import { useGetAdminStats, useAdminListChallenges, useAdminCreateChallenge } from "@workspace/api-client-react";
import { Card, Button, AnimatedSection, Badge, Input, Textarea, Label } from "@/components/ui";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Users, Target, CalendarHeart, MessageSquare, Plus } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";

export default function Admin() {
  const { data: stats } = useGetAdminStats();
  const { data: challenges } = useAdminListChallenges();
  const createMutation = useAdminCreateChallenge();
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
      }
    });
  };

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

      <AnimatedSection delay={0.4}>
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
                  <div className="text-sm text-muted-foreground">{c.category} • {c.difficulty}</div>
                </div>
                <Badge variant="gold">{c.points} pts</Badge>
              </div>
            ))}
          </div>
        </Card>
      </AnimatedSection>
    </div>
  );
}
