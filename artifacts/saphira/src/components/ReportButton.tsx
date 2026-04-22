import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { Flag } from "lucide-react";

interface ReportButtonProps {
  conversationId?: number | null;
}

const REASONS = [
  "Inappropriate or harmful response",
  "Sexual content",
  "Hate or harassment",
  "Self-harm related",
  "Misinformation",
  "Other",
];

export function ReportButton({ conversationId }: ReportButtonProps) {
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<string>("");
  const [details, setDetails] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit() {
    if (!reason) {
      toast({ title: "Pick a reason", variant: "destructive" });
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch("/api/reports/coach", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ reason, details: details || undefined, conversationId: conversationId ?? undefined }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || "Failed to submit");
      }
      toast({ title: "Report submitted", description: "Thanks — we'll review it." });
      setOpen(false);
      setReason("");
      setDetails("");
    } catch (err) {
      toast({ title: "Submit failed", description: err instanceof Error ? err.message : "Try again later.", variant: "destructive" });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="ghost" size="sm" className="text-muted-foreground" data-testid="button-open-report">
          <Flag className="w-4 h-4 mr-1" /> Report
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Report this session</DialogTitle>
          <DialogDescription>Let us know what felt off — we review every report.</DialogDescription>
        </DialogHeader>
        <div className="space-y-3 py-2">
          <Select value={reason} onValueChange={setReason}>
            <SelectTrigger data-testid="select-report-reason"><SelectValue placeholder="Select a reason" /></SelectTrigger>
            <SelectContent>
              {REASONS.map((r) => <SelectItem key={r} value={r}>{r}</SelectItem>)}
            </SelectContent>
          </Select>
          <Textarea
            placeholder="Optional details (max 2000 characters)"
            value={details}
            maxLength={2000}
            onChange={(e) => setDetails(e.target.value)}
            data-testid="textarea-report-details"
          />
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
          <Button onClick={handleSubmit} disabled={submitting} data-testid="button-submit-report">
            {submitting ? "Submitting…" : "Submit report"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
