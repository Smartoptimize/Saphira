import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  useListHunts,
  useGetHunt,
  useStartHunt,
  useCompleteHuntStep,
  useCompleteHunt,
  useGetCurrentUser,
  getGetCurrentUserQueryKey,
  getListHuntsQueryKey,
  getGetHuntQueryKey,
  type HuntSummary,
  type HuntDetail,
  type HuntStep,
} from "@workspace/api-client-react";
import { useAudioPlayback } from "@workspace/integrations-openai-ai-react";
import { useUpload } from "@workspace/object-storage-web";
import { Card, Button, Badge, AnimatedSection, Textarea, Label } from "@/components/ui";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  MapPin, Sparkles, Filter, Trophy, Clock, Compass, CheckCircle2,
  Circle, Lock, Loader2, Volume2, Award, ChevronRight, Camera, X,
} from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { cn } from "@/lib/utils";

const LAUNCH_CITIES = [
  "New York", "Los Angeles", "San Francisco", "Chicago",
  "Austin", "Miami", "London", "Toronto",
];

export default function Hunts() {
  const { data: user } = useGetCurrentUser();
  const [city, setCity] = useState<string>("All");
  const userTouchedRef = useRef(false);

  // Sync the filter to the user's city as soon as user data arrives,
  // unless the user has manually changed the filter.
  useEffect(() => {
    if (userTouchedRef.current) return;
    if (user?.city && LAUNCH_CITIES.includes(user.city)) {
      setCity(user.city);
    }
  }, [user?.city]);

  const handleSetCity = (c: string) => {
    userTouchedRef.current = true;
    setCity(c);
  };

  const queryCity = city === "All" ? undefined : city;
  const { data: hunts, isLoading } = useListHunts(queryCity ? { city: queryCity } : undefined);
  const [activeHuntId, setActiveHuntId] = useState<number | null>(null);

  const grouped = useMemo(() => {
    const inProgress: HuntSummary[] = [];
    const completed: HuntSummary[] = [];
    const open: HuntSummary[] = [];
    (hunts ?? []).forEach((h) => {
      if (h.progress?.status === "completed") completed.push(h);
      else if (h.progress?.status === "in_progress") inProgress.push(h);
      else open.push(h);
    });
    return { inProgress, open, completed };
  }, [hunts]);

  return (
    <div className="space-y-8">
      <header className="flex flex-col md:flex-row md:items-end md:justify-between gap-4">
        <div>
          <h1 className="text-4xl font-display font-bold mb-3">City Scavenger Hunts</h1>
          <p className="text-muted-foreground text-lg max-w-2xl">
            Real-world micro-missions in your city. Build the muscle of presence, warmth and noticeable energy — one small step at a time.
          </p>
        </div>
      </header>

      <div className="flex items-center gap-3 flex-wrap">
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Filter className="w-4 h-4" /> City:
        </div>
        {["All", ...LAUNCH_CITIES].map((c) => (
          <button
            key={c}
            onClick={() => handleSetCity(c)}
            className={cn(
              "px-3 py-1.5 rounded-full text-xs font-medium border transition-all",
              city === c
                ? "bg-primary/20 border-primary/40 text-primary"
                : "border-white/10 text-muted-foreground hover:text-white hover:border-white/30",
            )}
          >
            {c}
          </button>
        ))}
      </div>

      {isLoading && (
        <div className="text-center text-muted-foreground py-16">Loading hunts...</div>
      )}

      {!isLoading && hunts && hunts.length === 0 && (
        <Card glass className="p-10 text-center text-muted-foreground">
          No hunts in {city} yet. Try another city!
        </Card>
      )}

      {grouped.inProgress.length > 0 && (
        <Section title="In progress">
          <Grid hunts={grouped.inProgress} onOpen={setActiveHuntId} />
        </Section>
      )}
      {grouped.open.length > 0 && (
        <Section title="Pick a hunt">
          <Grid hunts={grouped.open} onOpen={setActiveHuntId} />
        </Section>
      )}
      {grouped.completed.length > 0 && (
        <Section title="Completed">
          <Grid hunts={grouped.completed} onOpen={setActiveHuntId} />
        </Section>
      )}

      <HuntDetailDialog huntId={activeHuntId} onClose={() => setActiveHuntId(null)} />
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="space-y-4">
      <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">{title}</h2>
      {children}
    </div>
  );
}

function Grid({ hunts, onOpen }: { hunts: HuntSummary[]; onOpen: (id: number) => void }) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
      {hunts.map((h, i) => (
        <AnimatedSection key={h.id} delay={i * 0.05}>
          <HuntCard hunt={h} onOpen={() => onOpen(h.id)} />
        </AnimatedSection>
      ))}
    </div>
  );
}

function HuntCard({ hunt, onOpen }: { hunt: HuntSummary; onOpen: () => void }) {
  const status = hunt.progress?.status;
  const completedSteps = hunt.progress?.completions?.length ?? 0;
  return (
    <Card
      glass
      onClick={onOpen}
      className="overflow-hidden h-full flex flex-col cursor-pointer hover:-translate-y-1 hover:border-primary/30 transition-all"
    >
      <div className="p-5 flex flex-col flex-1">
        <div className="flex items-center gap-2 mb-3 flex-wrap">
          <Badge variant="outline" className="border-primary/30 text-primary">{hunt.theme}</Badge>
          <Badge variant="outline" className="border-white/10 text-muted-foreground">{hunt.difficulty}</Badge>
          {status === "completed" && (
            <Badge variant="outline" className="border-emerald-400/40 text-emerald-300">
              <CheckCircle2 className="w-3 h-3 mr-1" /> Done
            </Badge>
          )}
          {status === "in_progress" && (
            <Badge variant="outline" className="border-amber-400/40 text-amber-300">
              {completedSteps} step{completedSteps === 1 ? "" : "s"} in
            </Badge>
          )}
          <span className="ml-auto flex items-center text-accent font-bold text-sm">
            <Sparkles className="w-3.5 h-3.5 mr-1" /> {hunt.points}
          </span>
        </div>
        <h3 className="text-lg font-bold mb-2 leading-tight">{hunt.title}</h3>
        <p className="text-sm text-foreground/70 mb-4 flex-1 leading-relaxed">{hunt.description}</p>
        <div className="text-xs text-muted-foreground space-y-1 mt-auto">
          <div className="flex items-center gap-2">
            <MapPin className="w-3.5 h-3.5" /> <span>{hunt.city}</span>
          </div>
          <div className="flex items-center gap-2">
            <Clock className="w-3.5 h-3.5" /> <span>~{hunt.estimatedMinutes} min</span>
          </div>
        </div>
        <Button variant="outline" size="sm" className="mt-4 w-full">
          <Compass className="w-4 h-4 mr-2" />
          {status === "completed" ? "View" : status === "in_progress" ? "Continue" : "Start hunt"}
          <ChevronRight className="w-4 h-4 ml-1" />
        </Button>
      </div>
    </Card>
  );
}

/* -------------------- Detail dialog -------------------- */

function HuntDetailDialog({ huntId, onClose }: { huntId: number | null; onClose: () => void }) {
  const open = huntId != null;
  const { data: hunt, isLoading } = useGetHunt(huntId ?? 0, {
    query: { queryKey: getGetHuntQueryKey(huntId ?? 0), enabled: open },
  });

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) onClose(); }}>
      <DialogContent className="glass-card border-white/10 sm:max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-2xl font-display text-gradient">
            {hunt?.title ?? "Loading..."}
          </DialogTitle>
        </DialogHeader>
        {isLoading || !hunt ? (
          <div className="py-10 flex justify-center text-muted-foreground">
            <Loader2 className="w-6 h-6 animate-spin" />
          </div>
        ) : (
          <HuntBody hunt={hunt} onClose={onClose} />
        )}
      </DialogContent>
    </Dialog>
  );
}

function HuntBody({ hunt, onClose }: { hunt: HuntDetail; onClose: () => void }) {
  const queryClient = useQueryClient();
  const startMutation = useStartHunt();
  const stepMutation = useCompleteHuntStep();
  const completeMutation = useCompleteHunt();
  const [celebration, setCelebration] = useState<{
    pointsAwarded: number;
    voiceLine: string;
    badgeName?: string | null;
  } | null>(null);

  const completedIds = useMemo(
    () => new Set((hunt.progress?.completions ?? []).map((c) => c.huntStepId)),
    [hunt.progress],
  );
  const completionsByStep = useMemo(() => {
    const m = new Map<number, { photoUrl: string | null; notes: string | null }>();
    (hunt.progress?.completions ?? []).forEach((c) => {
      m.set(c.huntStepId, { photoUrl: c.photoUrl ?? null, notes: c.notes ?? null });
    });
    return m;
  }, [hunt.progress]);
  const sortedSteps = useMemo(
    () => [...hunt.steps].sort((a, b) => a.orderIndex - b.orderIndex),
    [hunt.steps],
  );
  const allDone = sortedSteps.length > 0 && sortedSteps.every((s) => completedIds.has(s.id));
  const isStarted = hunt.progress?.status === "in_progress" || hunt.progress?.status === "completed";
  const isCompleted = hunt.progress?.status === "completed";

  const refreshQueries = () => {
    queryClient.invalidateQueries({ queryKey: getGetHuntQueryKey(hunt.id) });
    queryClient.invalidateQueries({ queryKey: getListHuntsQueryKey() });
    queryClient.invalidateQueries({ queryKey: getGetCurrentUserQueryKey() });
  };

  const handleStart = () => {
    startMutation.mutate({ id: hunt.id }, { onSuccess: refreshQueries });
  };

  const handleStepComplete = (
    step: HuntStep,
    notes: string,
    photoUrl: string,
  ) => {
    stepMutation.mutate(
      {
        id: hunt.id,
        stepId: step.id,
        data: {
          ...(notes ? { notes } : {}),
          ...(photoUrl ? { photoUrl } : {}),
        },
      },
      { onSuccess: refreshQueries },
    );
  };

  const handleFinish = () => {
    completeMutation.mutate(
      { id: hunt.id },
      {
        onSuccess: (result) => {
          setCelebration({
            pointsAwarded: result.pointsAwarded,
            voiceLine: result.voiceLine,
            badgeName: result.badge?.name ?? null,
          });
          refreshQueries();
        },
      },
    );
  };

  return (
    <div className="space-y-5 pt-2">
      <div className="flex items-center gap-2 flex-wrap text-xs">
        <Badge variant="outline" className="border-primary/30 text-primary">{hunt.theme}</Badge>
        <Badge variant="outline" className="border-white/10 text-muted-foreground">{hunt.difficulty}</Badge>
        <span className="flex items-center text-muted-foreground gap-1"><MapPin className="w-3.5 h-3.5" /> {hunt.city}</span>
        <span className="flex items-center text-muted-foreground gap-1"><Clock className="w-3.5 h-3.5" /> ~{hunt.estimatedMinutes} min</span>
        <span className="flex items-center text-accent font-bold gap-1 ml-auto"><Sparkles className="w-3.5 h-3.5" /> {hunt.points} pts</span>
      </div>
      <p className="text-foreground/80 leading-relaxed text-sm">{hunt.description}</p>

      {!isStarted && (
        <Button onClick={handleStart} disabled={startMutation.isPending} className="w-full" size="lg">
          {startMutation.isPending ? "Starting..." : "Start this hunt"}
        </Button>
      )}

      {isStarted && (
        <ol className="space-y-3">
          {sortedSteps.map((step, idx) => {
            const isDone = completedIds.has(step.id);
            const prevDone = idx === 0 || completedIds.has(sortedSteps[idx - 1].id);
            return (
              <StepRow
                key={step.id}
                index={idx + 1}
                step={step}
                done={isDone}
                locked={!isDone && !prevDone}
                disabled={isCompleted}
                pending={stepMutation.isPending}
                completion={completionsByStep.get(step.id) ?? null}
                onComplete={(notes, photoUrl) => handleStepComplete(step, notes, photoUrl)}
              />
            );
          })}
        </ol>
      )}

      {isStarted && allDone && !isCompleted && (
        <Button
          onClick={handleFinish}
          disabled={completeMutation.isPending}
          className="w-full"
          size="lg"
        >
          <Trophy className="w-4 h-4 mr-2" />
          {completeMutation.isPending ? "Finishing..." : "Complete the hunt"}
        </Button>
      )}

      {isCompleted && !celebration && (
        <Card glass className="p-4 text-center text-sm text-emerald-300 border-emerald-400/30">
          <CheckCircle2 className="w-5 h-5 inline-block mr-2" />
          You've completed this hunt. Beautiful work.
        </Card>
      )}

      {celebration && (
        <CelebrationCard
          pointsAwarded={celebration.pointsAwarded}
          voiceLine={celebration.voiceLine}
          badgeName={celebration.badgeName}
          onDone={onClose}
        />
      )}
    </div>
  );
}

function StepRow({
  index, step, done, locked, disabled, pending, completion, onComplete,
}: {
  index: number;
  step: HuntStep;
  done: boolean;
  locked: boolean;
  disabled: boolean;
  pending: boolean;
  completion: { photoUrl: string | null; notes: string | null } | null;
  onComplete: (notes: string, photoUrl: string) => void;
}) {
  const [expanded, setExpanded] = useState(!done && !locked);
  const [notes, setNotes] = useState("");
  const [photoPath, setPhotoPath] = useState("");
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const { uploadFile, isUploading, progress, error: uploadError } = useUpload({
    onSuccess: (resp) => setPhotoPath(resp.objectPath),
  });

  useEffect(() => {
    setExpanded(!done && !locked);
  }, [done, locked]);

  const handlePickFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (!file.type.startsWith("image/")) {
        alert("Only images are allowed.");
      } else if (file.size > 10 * 1024 * 1024) {
        alert("Image too large. Max 10MB.");
      } else {
        void uploadFile(file);
      }
    }
    // Allow re-selecting the same file later
    e.target.value = "";
  };

  const previewUrl = photoPath ? `/api/storage${photoPath}` : "";
  const completedPhotoUrl = completion?.photoUrl
    ? (completion.photoUrl.startsWith("/objects/")
        ? `/api/storage${completion.photoUrl}`
        : completion.photoUrl)
    : "";

  return (
    <li
      className={cn(
        "rounded-xl border p-4 transition-all",
        done
          ? "bg-emerald-500/5 border-emerald-400/30"
          : locked
          ? "bg-white/[0.02] border-white/5 opacity-60"
          : "bg-white/5 border-white/10",
      )}
    >
      <div className="flex items-start gap-3">
        <div
          className={cn(
            "w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5 text-sm font-semibold",
            done ? "bg-emerald-500/20 text-emerald-300" : locked ? "bg-white/5 text-white/40" : "bg-primary/20 text-primary",
          )}
        >
          {done ? <CheckCircle2 className="w-4 h-4" /> : locked ? <Lock className="w-3.5 h-3.5" /> : index}
        </div>
        <div className="flex-1 min-w-0">
          <div className="font-semibold leading-tight">{step.title}</div>
          <div className="text-sm text-foreground/70 mt-1 leading-relaxed">{step.description}</div>
          {step.hint && !done && !locked && (
            <div className="text-xs text-primary/80 mt-2 italic">💡 {step.hint}</div>
          )}
        </div>
        {!done && !locked && !expanded && (
          <button
            onClick={() => setExpanded(true)}
            className="text-xs text-primary hover:text-primary/80 ml-2"
          >
            Open
          </button>
        )}
      </div>

      {expanded && !done && !locked && !disabled && (
        <div className="mt-3 space-y-3 pl-11">
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Notes (optional)</Label>
            <Textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="What happened? How did it feel?"
              className="min-h-[60px]"
            />
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Photo (optional)</Label>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              onChange={handlePickFile}
              className="hidden"
            />
            {!photoPath && !isUploading && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => fileInputRef.current?.click()}
                className="w-full"
              >
                <Camera className="w-3.5 h-3.5 mr-2" />
                Take or upload a photo
              </Button>
            )}
            {isUploading && (
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                Uploading... {progress}%
              </div>
            )}
            {photoPath && previewUrl && (
              <div className="relative rounded-lg overflow-hidden border border-white/10">
                <button
                  type="button"
                  onClick={() => setLightboxUrl(previewUrl)}
                  className="block w-full focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                  aria-label="View photo full size"
                >
                  <img
                    src={previewUrl}
                    alt="Step photo preview"
                    className="w-full max-h-64 object-cover"
                  />
                </button>
                <button
                  type="button"
                  onClick={() => setPhotoPath("")}
                  className="absolute top-2 right-2 bg-black/60 hover:bg-black/80 text-white rounded-full p-1.5"
                  aria-label="Remove photo"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
            {uploadError && (
              <div className="text-xs text-red-300">
                Upload failed: {uploadError.message}
              </div>
            )}
          </div>
          <Button
            size="sm"
            onClick={() => onComplete(notes, photoPath)}
            disabled={pending || isUploading}
            className="w-full"
          >
            <Circle className="w-3.5 h-3.5 mr-2" />
            {pending ? "Saving..." : "Mark step complete"}
          </Button>
        </div>
      )}

      {done && (completion?.notes || completedPhotoUrl) && (
        <div className="mt-3 space-y-2 pl-11">
          {completedPhotoUrl && (
            <button
              type="button"
              onClick={() => setLightboxUrl(completedPhotoUrl)}
              className="block w-full rounded-lg overflow-hidden border border-emerald-400/20 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              aria-label="View your photo full size"
            >
              <img
                src={completedPhotoUrl}
                alt="Your photo for this step"
                className="w-full max-h-64 object-cover"
              />
            </button>
          )}
          {completion?.notes && (
            <p className="text-xs text-foreground/70 italic">"{completion.notes}"</p>
          )}
        </div>
      )}

      {lightboxUrl && (
        <PhotoLightbox url={lightboxUrl} onClose={() => setLightboxUrl(null)} />
      )}
    </li>
  );
}

function PhotoLightbox({ url, onClose }: { url: string; onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        e.preventDefault();
        onClose();
      }
    };
    // Capture phase so we run before Radix Dialog's document-level listener
    document.addEventListener("keydown", onKey, true);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey, true);
      document.body.style.overflow = prevOverflow;
    };
  }, [onClose]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Photo full view"
      onClick={onClose}
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/90 backdrop-blur-sm p-4 cursor-zoom-out animate-in fade-in"
    >
      <button
        type="button"
        onClick={(e) => { e.stopPropagation(); onClose(); }}
        className="absolute top-4 right-4 bg-white/10 hover:bg-white/20 text-white rounded-full p-2"
        aria-label="Close"
      >
        <X className="w-5 h-5" />
      </button>
      <img
        src={url}
        alt="Full size"
        onClick={(e) => e.stopPropagation()}
        className="max-w-full max-h-full object-contain rounded-lg cursor-default"
      />
    </div>
  );
}

/* -------------------- Celebration with TTS -------------------- */

function CelebrationCard({
  pointsAwarded, voiceLine, badgeName, onDone,
}: {
  pointsAwarded: number;
  voiceLine: string;
  badgeName?: string | null;
  onDone: () => void;
}) {
  const playback = useAudioPlayback("/audio-playback-worklet.js");
  const [audioState, setAudioState] = useState<"idle" | "playing" | "error">("idle");
  const playedRef = useRef(false);

  const playVoiceLine = async () => {
    setAudioState("playing");
    try {
      await playback.init();
      playback.clear();

      const res = await fetch("/api/openai/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: voiceLine }),
      });
      if (!res.ok || !res.body) {
        throw new Error("TTS request failed");
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let done = false;
      while (!done) {
        const result = await reader.read();
        if (result.done) break;
        buffer += decoder.decode(result.value, { stream: true });
        const lines = buffer.split("\n\n");
        buffer = lines.pop() ?? "";
        for (const line of lines) {
          const data = line.replace(/^data:\s*/, "").trim();
          if (!data) continue;
          try {
            const evt = JSON.parse(data);
            if (evt.type === "audio") {
              playback.pushSequencedAudio(evt.seq, evt.audio);
            } else if (evt.type === "done") {
              done = true;
            } else if (evt.error) {
              throw new Error(evt.error);
            }
          } catch {
            // ignore parse error of malformed line
          }
        }
      }
      playback.signalComplete();
      setAudioState("idle");
    } catch (e) {
      console.error("TTS error", e);
      setAudioState("error");
    }
  };

  // Auto-play once on mount
  useEffect(() => {
    if (playedRef.current) return;
    playedRef.current = true;
    void playVoiceLine();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <Card glass className="p-6 text-center space-y-4 border-primary/40 bg-gradient-to-b from-primary/10 to-transparent">
      <div className="flex justify-center">
        <div className="w-16 h-16 rounded-full bg-primary/20 flex items-center justify-center">
          <Trophy className="w-8 h-8 text-primary" />
        </div>
      </div>
      <div>
        <div className="text-2xl font-display font-bold text-gradient">Hunt Complete</div>
        <div className="text-sm text-muted-foreground mt-1">
          +{pointsAwarded} Dating Energy points
        </div>
      </div>

      {badgeName && (
        <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-amber-500/10 border border-amber-400/30 text-amber-200">
          <Award className="w-4 h-4" />
          <span className="text-sm font-semibold">Badge unlocked: {badgeName}</span>
        </div>
      )}

      <p className="text-sm italic text-foreground/80 max-w-md mx-auto leading-relaxed">
        "{voiceLine}"
      </p>

      <div className="flex justify-center gap-2">
        <Button
          variant="outline"
          size="sm"
          onClick={() => void playVoiceLine()}
          disabled={audioState === "playing"}
        >
          {audioState === "playing" ? (
            <Loader2 className="w-4 h-4 mr-2 animate-spin" />
          ) : (
            <Volume2 className="w-4 h-4 mr-2" />
          )}
          {audioState === "playing" ? "Saphira is speaking..." : "Hear Saphira again"}
        </Button>
        <Button size="sm" onClick={onDone}>Done</Button>
      </div>

      {audioState === "error" && (
        <div className="text-xs text-red-300">Voice playback unavailable.</div>
      )}
    </Card>
  );
}
