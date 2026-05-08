import React, { useState } from "react";
import { useLocation } from "wouter";
import { MessageCircleHeart, Send, X, Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { useSubmitFeedback } from "@workspace/api-client-react";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";

export function FeedbackFab() {
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState("");
  const [rating, setRating] = useState<number | null>(null);
  const [wouldPay, setWouldPay] = useState<boolean | null>(null);
  const [location] = useLocation();
  const submit = useSubmitFeedback();
  const { toast } = useToast();

  function reset() {
    setMessage(""); setRating(null); setWouldPay(null);
  }

  function handleSubmit() {
    if (!message.trim()) {
      toast({ title: "Tell us what you think", variant: "destructive" });
      return;
    }
    submit.mutate(
      { data: { message: message.trim(), rating: rating ?? undefined, wouldPay: wouldPay ?? undefined, page: location } },
      {
        onSuccess: () => {
          toast({ title: "Thanks for the feedback!", description: "We read every note." });
          reset();
          setOpen(false);
        },
        onError: (err) => {
          toast({ title: "Couldn't send feedback", description: err instanceof Error ? err.message : "Try again later.", variant: "destructive" });
        },
      }
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        data-testid="feedback-fab"
        aria-label="Send feedback"
        className="fixed bottom-5 right-5 z-40 group rounded-full p-3.5 bg-gradient-to-br from-primary to-fuchsia-600 text-white shadow-xl shadow-primary/30 hover:scale-105 active:scale-95 transition-transform"
      >
        <MessageCircleHeart className="w-5 h-5" />
        <span className="hidden sm:inline absolute right-full mr-3 top-1/2 -translate-y-1/2 whitespace-nowrap text-sm font-medium px-3 py-1.5 rounded-full bg-background/90 border border-white/10 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none">
          Send feedback
        </span>
      </button>

      <Dialog open={open} onOpenChange={(v) => { setOpen(v); if (!v) reset(); }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2"><MessageCircleHeart className="w-5 h-5 text-primary" /> Help shape Saphira</DialogTitle>
            <DialogDescription>
              We're in early access. Tell us what you love, what's broken, or what you wish existed.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 pt-2">
            <div>
              <div className="text-xs text-muted-foreground mb-2">How is the experience so far?</div>
              <div className="flex gap-1">
                {[1,2,3,4,5].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setRating(rating === n ? null : n)}
                    aria-label={`Rate ${n} stars`}
                    data-testid={`feedback-star-${n}`}
                    className={cn(
                      "p-1.5 rounded-md transition-colors",
                      rating !== null && n <= rating ? "text-amber-300" : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    <Star className="w-6 h-6" fill={rating !== null && n <= rating ? "currentColor" : "none"} />
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="text-xs text-muted-foreground mb-2">Your message</div>
              <Textarea
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="What's working? What's missing? What feature would make you stay?"
                className="min-h-[110px]"
                data-testid="feedback-message"
              />
            </div>

            <div>
              <div className="text-xs text-muted-foreground mb-2">Would you pay for the full version?</div>
              <div className="flex gap-2">
                {[
                  { v: true, label: "Yes" },
                  { v: false, label: "Not yet" },
                ].map(opt => (
                  <button
                    key={String(opt.v)}
                    type="button"
                    onClick={() => setWouldPay(wouldPay === opt.v ? null : opt.v)}
                    data-testid={`feedback-pay-${opt.v}`}
                    className={cn(
                      "px-3 py-1.5 rounded-full text-sm border transition-colors",
                      wouldPay === opt.v
                        ? "bg-primary/20 border-primary/40 text-primary"
                        : "border-white/10 hover:border-white/30 text-muted-foreground hover:text-foreground"
                    )}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => setOpen(false)}>
                <X className="w-4 h-4 mr-2" /> Cancel
              </Button>
              <Button onClick={handleSubmit} disabled={submit.isPending} data-testid="feedback-submit">
                <Send className="w-4 h-4 mr-2" /> {submit.isPending ? "Sending…" : "Send"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
