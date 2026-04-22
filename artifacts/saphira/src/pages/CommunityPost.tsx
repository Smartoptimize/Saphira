import React, { useState } from "react";
import { useParams, Link, useLocation } from "wouter";
import {
  useGetCommunityPost,
  useListCommunityComments,
  useCreateCommunityComment,
  useDeleteCommunityComment,
  useCreateCommunityReport,
  getListCommunityCommentsQueryKey,
  getGetCommunityPostQueryKey,
  getListCommunityPostsQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Card, Button, Textarea, AnimatedSection } from "@/components/ui";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { ArrowLeft, Flag, Trash2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { PostCard } from "./Community";

export default function CommunityPost() {
  const params = useParams();
  const [, setLocation] = useLocation();
  const id = Number(params.id);
  const { data: post, isLoading } = useGetCommunityPost(id);
  const { data: comments } = useListCommunityComments(id);
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const createComment = useCreateCommunityComment();
  const deleteComment = useDeleteCommunityComment();
  const createReport = useCreateCommunityReport();

  const [comment, setComment] = useState("");
  const [reportTarget, setReportTarget] = useState<{ type: "comment"; id: number } | null>(null);
  const [reportReason, setReportReason] = useState("");

  function handleComment(e: React.FormEvent) {
    e.preventDefault();
    if (!comment.trim()) return;
    createComment.mutate(
      { id, data: { content: comment.trim() } },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListCommunityCommentsQueryKey(id) });
          queryClient.invalidateQueries({ queryKey: getGetCommunityPostQueryKey(id) });
          queryClient.invalidateQueries({ queryKey: getListCommunityPostsQueryKey().slice(0, 1) });
          setComment("");
        },
        onError: (err: any) => {
          toast({ title: "Couldn't comment", description: err?.message || "Try again.", variant: "destructive" });
        },
      },
    );
  }

  function handleDeleteComment(commentId: number) {
    if (!confirm("Delete this comment?")) return;
    deleteComment.mutate({ id: commentId }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListCommunityCommentsQueryKey(id) });
        queryClient.invalidateQueries({ queryKey: getGetCommunityPostQueryKey(id) });
      },
    });
  }

  function submitReport() {
    if (!reportTarget || !reportReason.trim()) return;
    createReport.mutate({ data: { targetType: "comment", targetId: reportTarget.id, reason: reportReason.trim() } }, {
      onSuccess: () => {
        toast({ title: "Reported", description: "Thanks — our team will review it." });
        setReportTarget(null);
        setReportReason("");
      },
    });
  }

  if (isLoading) return <div className="text-center text-muted-foreground py-12">Loading…</div>;
  if (!post) return <div className="text-center text-muted-foreground py-12">Post not found.</div>;

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <Link href="/community" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="w-4 h-4" /> Back to Inner Circle
      </Link>

      <PostCard post={post} showFullContent onDeleted={() => setLocation("/community")} />

      <AnimatedSection delay={0.1}>
        <Card glass className="p-6">
          <h3 className="font-bold mb-4">Comments</h3>
          <form onSubmit={handleComment} className="space-y-3 mb-6">
            <Textarea
              value={comment}
              onChange={e => setComment(e.target.value)}
              maxLength={2000}
              rows={3}
              placeholder="Add an encouraging comment…"
              data-testid="comment-input"
            />
            <div className="flex justify-end">
              <Button type="submit" disabled={createComment.isPending || !comment.trim()} data-testid="comment-submit">
                {createComment.isPending ? "Posting…" : "Comment"}
              </Button>
            </div>
          </form>

          <div className="space-y-3">
            {comments?.length === 0 && (
              <div className="text-sm text-muted-foreground text-center py-4">No comments yet — be the first to chime in.</div>
            )}
            {comments?.map(c => {
              const initials = (c.author.name || "?").slice(0, 1).toUpperCase();
              return (
                <div key={c.id} className="flex items-start gap-3 p-3 rounded-xl bg-white/5 border border-white/10" data-testid={`comment-${c.id}`}>
                  <Link href={`/u/${c.userId}`} className="w-8 h-8 rounded-full bg-gradient-to-br from-primary to-fuchsia-600 flex items-center justify-center text-xs text-white font-bold flex-shrink-0">
                    {initials}
                  </Link>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 text-xs text-muted-foreground mb-1">
                      <Link href={`/u/${c.userId}`} className="font-semibold text-foreground hover:underline">{c.author.name || "Anonymous"}</Link>
                      <span>{new Date(c.createdAt).toLocaleString()}</span>
                    </div>
                    <p className="text-sm text-foreground/90 whitespace-pre-wrap">{c.content}</p>
                  </div>
                  <div className="flex items-center gap-1">
                    <button onClick={() => setReportTarget({ type: "comment", id: c.id })} className="p-1.5 rounded-lg hover:bg-white/10 text-muted-foreground" title="Report" data-testid={`report-comment-${c.id}`}>
                      <Flag className="w-3.5 h-3.5" />
                    </button>
                    <button onClick={() => handleDeleteComment(c.id)} className="p-1.5 rounded-lg hover:bg-white/10 text-red-400" title="Delete (mine only)" data-testid={`delete-comment-${c.id}`}>
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      </AnimatedSection>

      <Dialog open={!!reportTarget} onOpenChange={(o) => !o && setReportTarget(null)}>
        <DialogContent className="glass-card border-white/10">
          <DialogHeader>
            <DialogTitle>Report this comment</DialogTitle>
          </DialogHeader>
          <Textarea value={reportReason} onChange={e => setReportReason(e.target.value)} maxLength={500} placeholder="Why are you reporting this?" data-testid="report-comment-reason" />
          <DialogFooter>
            <Button variant="ghost" onClick={() => setReportTarget(null)}>Cancel</Button>
            <Button onClick={submitReport} disabled={!reportReason.trim()} data-testid="report-comment-submit">Submit report</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
