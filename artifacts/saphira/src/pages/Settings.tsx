import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { Download, Trash2, Loader2 } from "lucide-react";

export default function Settings() {
  const { toast } = useToast();
  const [exporting, setExporting] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmText, setConfirmText] = useState("");

  async function handleExport() {
    setExporting(true);
    try {
      const res = await fetch("/api/account/export", { method: "GET", credentials: "include" });
      if (!res.ok) throw new Error(`Export failed (${res.status})`);
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `saphira-export-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      toast({ title: "Export ready", description: "Your data has been downloaded." });
    } catch (err) {
      toast({ title: "Export failed", description: err instanceof Error ? err.message : "Try again later.", variant: "destructive" });
    } finally {
      setExporting(false);
    }
  }

  async function handleDelete() {
    if (confirmText.trim().toUpperCase() !== "DELETE") {
      toast({ title: "Confirmation required", description: 'Type DELETE to confirm.', variant: "destructive" });
      return;
    }
    setDeleting(true);
    try {
      const res = await fetch("/api/account/delete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ confirmation: confirmText.trim() }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || `Delete failed (${res.status})`);
      }
      window.location.href = "/api/logout";
    } catch (err) {
      toast({ title: "Delete failed", description: err instanceof Error ? err.message : "Try again later.", variant: "destructive" });
      setDeleting(false);
    }
  }

  return (
    <div className="max-w-3xl mx-auto px-6 py-10 space-y-8">
      <div>
        <h1 className="text-3xl font-display font-bold">Settings</h1>
        <p className="text-muted-foreground mt-1">Manage your data and account.</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><Download className="w-5 h-5" /> Export your data</CardTitle>
          <CardDescription>Download a JSON file containing your profile, conversations, progress, and reports.</CardDescription>
        </CardHeader>
        <CardContent>
          <Button onClick={handleExport} disabled={exporting} data-testid="button-export-data">
            {exporting ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Preparing…</> : "Download my data"}
          </Button>
        </CardContent>
      </Card>

      <Card className="border-destructive/40">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-destructive"><Trash2 className="w-5 h-5" /> Delete account</CardTitle>
          <CardDescription>
            Permanently delete your account, conversations, progress, and reports. This cannot be undone.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <Input
            placeholder='Type DELETE to confirm'
            value={confirmText}
            onChange={(e) => setConfirmText(e.target.value)}
            data-testid="input-delete-confirm"
          />
          <Button variant="destructive" onClick={handleDelete} disabled={deleting} data-testid="button-delete-account">
            {deleting ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Deleting…</> : "Delete my account"}
          </Button>
        </CardContent>
      </Card>

      <div className="text-sm text-muted-foreground pt-4 border-t border-border">
        <a href="/privacy" className="underline mr-4">Privacy Policy</a>
        <a href="/terms" className="underline">Terms of Service</a>
      </div>
    </div>
  );
}
