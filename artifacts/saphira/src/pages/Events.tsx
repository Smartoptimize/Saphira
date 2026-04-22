import React, { useMemo, useState } from "react";
import {
  useListEvents,
  useCreateEventSuggestion,
  useGetCurrentUser,
} from "@workspace/api-client-react";
import { Card, Button, Badge, AnimatedSection, Input, Textarea, Label } from "@/components/ui";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Calendar, MapPin, Sparkles, Plus, CheckCircle2, Filter } from "lucide-react";
import { cn } from "@/lib/utils";

const LAUNCH_CITIES = [
  "New York", "Los Angeles", "San Francisco", "Chicago",
  "Austin", "Miami", "London", "Toronto",
];

export default function Events() {
  const { data: user } = useGetCurrentUser();
  const [city, setCity] = useState<string>(user?.city && LAUNCH_CITIES.includes(user.city) ? user.city : "All");
  const queryCity = city === "All" ? undefined : city;
  const { data: events, isLoading } = useListEvents(queryCity ? { city: queryCity } : undefined);

  const grouped = useMemo(() => {
    const map = new Map<string, typeof events>();
    (events ?? []).forEach((e) => {
      const day = new Date(e.date).toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" });
      const existing = map.get(day) ?? [];
      existing.push(e);
      map.set(day, existing);
    });
    return Array.from(map.entries());
  }, [events]);

  return (
    <div className="space-y-8">
      <header className="flex flex-col md:flex-row md:items-end md:justify-between gap-4">
        <div>
          <h1 className="text-4xl font-display font-bold mb-3">Events Near You</h1>
          <p className="text-muted-foreground text-lg max-w-2xl">
            Curated low-pressure mixers, classes, and group activities to put your reps in IRL.
          </p>
        </div>
        <SuggestEventDialog defaultCity={user?.city ?? ""} />
      </header>

      <div className="flex items-center gap-3 flex-wrap">
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Filter className="w-4 h-4" /> City:
        </div>
        {["All", ...LAUNCH_CITIES].map((c) => (
          <button
            key={c}
            onClick={() => setCity(c)}
            className={cn(
              "px-3 py-1.5 rounded-full text-xs font-medium border transition-all",
              city === c
                ? "bg-primary/20 border-primary/40 text-primary"
                : "border-white/10 text-muted-foreground hover:text-white hover:border-white/30"
            )}
          >
            {c}
          </button>
        ))}
      </div>

      {isLoading && (
        <div className="text-center text-muted-foreground py-16">Loading events...</div>
      )}

      {!isLoading && events && events.length === 0 && (
        <Card glass className="p-10 text-center text-muted-foreground">
          No upcoming events in {city}. Try another city or suggest one!
        </Card>
      )}

      <div className="space-y-10">
        {grouped.map(([day, list]) => (
          <div key={day} className="space-y-4">
            <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-2">
              <Calendar className="w-4 h-4" /> {day}
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {(list ?? []).map((e, i) => (
                <AnimatedSection key={e.id} delay={i * 0.05}>
                  <Card glass className="overflow-hidden h-full flex flex-col hover:-translate-y-1 hover:border-primary/30 transition-all">
                    {e.imageUrl && (
                      <div
                        className="h-40 bg-cover bg-center"
                        style={{ backgroundImage: `url(${e.imageUrl})` }}
                      />
                    )}
                    <div className="p-5 flex flex-col flex-1">
                      <div className="flex items-center gap-2 mb-3">
                        <Badge variant="outline" className="border-primary/30 text-primary">{e.category}</Badge>
                        <Badge variant="outline" className="border-white/10 text-muted-foreground">{e.difficulty}</Badge>
                        <span className="ml-auto flex items-center text-accent font-bold text-sm">
                          <Sparkles className="w-3.5 h-3.5 mr-1" /> {e.points} pts
                        </span>
                      </div>
                      <h3 className="text-lg font-bold mb-2 leading-tight">{e.title}</h3>
                      <p className="text-sm text-foreground/70 mb-4 flex-1 leading-relaxed">{e.description}</p>
                      <div className="text-xs text-muted-foreground space-y-1 mt-auto">
                        <div className="flex items-center gap-2">
                          <MapPin className="w-3.5 h-3.5" />
                          <span>{e.venue ?? e.city}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <Calendar className="w-3.5 h-3.5" />
                          <span>
                            {new Date(e.date).toLocaleString(undefined, {
                              hour: "numeric",
                              minute: "2-digit",
                            })}
                            {" · "}{e.city}
                          </span>
                        </div>
                      </div>
                    </div>
                  </Card>
                </AnimatedSection>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function SuggestEventDialog({ defaultCity }: { defaultCity: string }) {
  const [open, setOpen] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [form, setForm] = useState({
    title: "",
    description: "",
    city: defaultCity,
    venue: "",
    category: "Mixer",
    date: "",
  });
  const mutation = useCreateEventSuggestion();

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    mutation.mutate(
      {
        data: {
          title: form.title,
          description: form.description,
          city: form.city,
          venue: form.venue || undefined,
          category: form.category,
          date: form.date ? new Date(form.date).toISOString() : undefined,
        },
      },
      {
        onSuccess: () => {
          setSubmitted(true);
          setForm({ title: "", description: "", city: defaultCity, venue: "", category: "Mixer", date: "" });
        },
      }
    );
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        setOpen(v);
        if (!v) setSubmitted(false);
      }}
    >
      <DialogTrigger asChild>
        <Button size="lg" className="rounded-full">
          <Plus className="w-4 h-4 mr-2" /> Suggest an Event
        </Button>
      </DialogTrigger>
      <DialogContent className="glass-card border-white/10 sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="text-2xl font-display text-gradient">Suggest an Event</DialogTitle>
        </DialogHeader>

        {submitted ? (
          <div className="py-8 text-center space-y-3">
            <CheckCircle2 className="w-10 h-10 text-primary mx-auto" />
            <div className="font-semibold">Thanks! We'll review it.</div>
            <p className="text-sm text-muted-foreground">
              Our team checks every suggestion. If it's a fit, we'll publish it soon.
            </p>
            <Button onClick={() => setOpen(false)} variant="outline" className="mt-2">Close</Button>
          </div>
        ) : (
          <form onSubmit={submit} className="space-y-4 pt-2">
            <div className="space-y-2">
              <Label>Event title</Label>
              <Input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
            </div>
            <div className="space-y-2">
              <Label>Why is it great?</Label>
              <Textarea required value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label>City</Label>
                <select
                  required
                  value={form.city}
                  onChange={(e) => setForm({ ...form, city: e.target.value })}
                  className="w-full h-12 rounded-xl bg-black/40 border border-white/10 px-3"
                >
                  <option value="" disabled>Pick a city</option>
                  {LAUNCH_CITIES.map((c) => <option key={c}>{c}</option>)}
                </select>
              </div>
              <div className="space-y-2">
                <Label>Category</Label>
                <select
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value })}
                  className="w-full h-12 rounded-xl bg-black/40 border border-white/10 px-3"
                >
                  <option>Mixer</option>
                  <option>Class</option>
                  <option>Social</option>
                  <option>Social Hobby</option>
                  <option>Group Date</option>
                  <option>Practice</option>
                </select>
              </div>
            </div>
            <div className="space-y-2">
              <Label>Venue (optional)</Label>
              <Input value={form.venue} onChange={(e) => setForm({ ...form, venue: e.target.value })} />
            </div>
            <div className="space-y-2">
              <Label>Date & time (optional)</Label>
              <Input type="datetime-local" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
            </div>
            <Button type="submit" className="w-full mt-2" disabled={mutation.isPending}>
              {mutation.isPending ? "Submitting..." : "Submit Suggestion"}
            </Button>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
