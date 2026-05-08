import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/hooks/use-toast";
import {
  useGetCurrentUser,
  useUpdateCurrentUser,
  useListUserBlocks,
  useDeleteUserBlock,
  getGetCurrentUserQueryKey,
  getGetLeaderboardQueryKey,
  getListUserBlocksQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Download, Trash2, Loader2, Trophy, Ban, Undo2 } from "lucide-react";

export default function Settings() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { data: user } = useGetCurrentUser();
  const updateUser = useUpdateCurrentUser();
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

  const handleToggleLeaderboard = (next: boolean) => {
    updateUser.mutate(
      { data: { leaderboardOptOut: !next } },
      {
        onSuccess: () => {
          toast({
            title: next ? "You're on the leaderboard" : "Removed from leaderboard",
            description: next ? "Others can now see your rank." : "Your rank is hidden from public lists.",
          });
          queryClient.invalidateQueries({ queryKey: getGetCurrentUserQueryKey() });
          queryClient.invalidateQueries({ queryKey: getGetLeaderboardQueryKey() });
        },
        onError: (err) => {
          toast({ title: "Update failed", description: err instanceof Error ? err.message : "Try again later.", variant: "destructive" });
        },
      }
    );
  };

  const visibleOnLeaderboard = !user?.leaderboardOptOut;

  const { data: blockedIds } = useListUserBlocks();
  const unblockMutation = useDeleteUserBlock();

  const handleUnblock = (userId: string) => {
    unblockMutation.mutate({ userId }, {
      onSuccess: () => {
        toast({ title: "Unblocked" });
        queryClient.invalidateQueries({ queryKey: getListUserBlocksQueryKey() });
      },
      onError: (err) => toast({ title: "Couldn't unblock", description: err instanceof Error ? err.message : "Try again later.", variant: "destructive" }),
    });
  };

  return (
    <div className="max-w-3xl mx-auto px-6 py-10 space-y-8">
      <div>
        <h1 className="text-3xl font-display font-bold">Settings</h1>
        <p className="text-muted-foreground mt-1">Manage your data and account.</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><Trophy className="w-5 h-5" /> Leaderboard visibility</CardTitle>
          <CardDescription>
            When enabled, your name and rank can appear on city, archetype, and global leaderboards. Turn this off to keep your progress private.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex items-center justify-between">
          <div className="text-sm">
            <div className="font-medium">{visibleOnLeaderboard ? "Visible on leaderboards" : "Hidden from leaderboards"}</div>
            <div className="text-muted-foreground">{visibleOnLeaderboard ? "You'll be ranked alongside other users." : "Others won't see you in any rankings."}</div>
          </div>
          <Switch
            checked={visibleOnLeaderboard}
            disabled={updateUser.isPending}
            onCheckedChange={handleToggleLeaderboard}
            data-testid="switch-leaderboard-visibility"
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><Ban className="w-5 h-5" /> Blocked users</CardTitle>
          <CardDescription>People you've blocked won't see your posts and you won't see theirs. Unblock anyone here.</CardDescription>
        </CardHeader>
        <CardContent>
          {!blockedIds || blockedIds.length === 0 ? (
            <div className="text-sm text-muted-foreground" data-testid="no-blocks-message">You haven't blocked anyone.</div>
          ) : (
            <ul className="space-y-2" data-testid="blocked-users-list">
              {blockedIds.map((id) => (
                <li key={id} className="flex items-center justify-between gap-3 px-3 py-2 rounded-lg bg-white/5 border border-white/10">
                  <span className="text-sm text-muted-foreground font-mono truncate">{id}</span>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => handleUnblock(id)}
                    disabled={unblockMutation.isPending}
                    data-testid={`unblock-${id}`}
                  >
                    <Undo2 className="w-4 h-4 mr-1" /> Unblock
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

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
