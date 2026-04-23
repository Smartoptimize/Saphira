import React, { useState } from "react";
import { Link } from "wouter";
import {
  useListCommunityPosts,
  useCreateCommunityPost,
  useToggleCommunityReaction,
  useDeleteCommunityPost,
  useCreateCommunityReport,
  useCreateUserBlock,
  CommunityPost,
  CreateCommunityPostBodyCategory,
  CreateCommunityPostBodyVisibility,
  getListCommunityPostsQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Card, Button, Textarea, Label, Badge, AnimatedSection } from "@/components/ui";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import {
  Sparkles,
  Trophy,
  HelpCircle,
  BookHeart,
  Flag as FlagIcon,
  Plus,
  Lock,
  Globe,
  PartyPopper,
  Heart,
  Megaphone,
  MessageCircle,
  MoreVertical,
  Trash2,
  Ban,
  Image as ImageIcon,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useUpload } from "@workspace/object-storage-web";
import { useRef } from "react";

const CATEGORIES: Array<{ key: CreateCommunityPostBodyCategory; label: string; icon: any; color: string }> = [
  { key: "wins", label: "Wins", icon: Trophy, color: "text-amber-300" },
  { key: "advice", label: "Advice Wanted", icon: HelpCircle, color: "text-sky-300" },
  { key: "reflection", label: "Reflection", icon: BookHeart, color: "text-fuchsia-300" },
  { key: "field_report", label: "Field Report", icon: Sparkles, color: "text-emerald-300" },
];

const REACTIONS: Array<{ key: "cheers" | "feel_that" | "go_on"; label: string; icon: any }> = [
  { key: "cheers", label: "Cheers", icon: PartyPopper },
  { key: "feel_that", label: "Feel that", icon: Heart },
  { key: "go_on", label: "Go on", icon: Megaphone },
];

function formatRelative(iso: string): string {
  const ms = Date.now() - new Date(iso).getTime();
  const m = Math.floor(ms / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  if (d < 7) return `${d}d ago`;
  return new Date(iso).toLocaleDateString();
}

export default function Community() {
  const [selectedCategory, setSelectedCategory] = useState<CreateCommunityPostBodyCategory | undefined>(undefined);
  const { data: posts, isLoading } = useListCommunityPosts(selectedCategory ? { category: selectedCategory } : undefined);

  return (
    <div className="space-y-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-4xl font-display font-bold mb-2 text-gradient">Inner Circle</h1>
          <p className="text-muted-foreground max-w-xl">A moderated, low-stakes space to share wins, ask for advice, and cheer each other on.</p>
        </div>
        <ComposerButton />
      </header>

      <div className="flex flex-wrap gap-2" data-testid="category-filters">
        <CategoryChip label="All" active={!selectedCategory} onClick={() => setSelectedCategory(undefined)} />
        {CATEGORIES.map(c => (
          <CategoryChip
            key={c.key}
            label={c.label}
            icon={c.icon}
            color={c.color}
            active={selectedCategory === c.key}
            onClick={() => setSelectedCategory(c.key)}
          />
        ))}
      </div>

      {isLoading && <div className="text-center text-muted-foreground py-12">Loading the circle…</div>}

      {!isLoading && (!posts || posts.length === 0) && (
        <Card glass className="p-12 text-center">
          <Sparkles className="w-10 h-10 mx-auto mb-4 text-primary opacity-70" />
          <h3 className="text-xl font-bold mb-2">Be the first.</h3>
          <p className="text-muted-foreground">No posts in this category yet — share something to get the circle moving.</p>
        </Card>
      )}

      <div className="space-y-5">
        {posts?.map(p => (
          <PostCard key={p.id} post={p} />
        ))}
      </div>
    </div>
  );
}

function CategoryChip({ label, icon: Icon, color, active, onClick }: { label: string; icon?: any; color?: string; active: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      data-testid={`chip-${label.toLowerCase().replace(/\s+/g, "-")}`}
      className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-medium border transition-all ${
        active ? "bg-primary/15 border-primary/40 text-primary" : "bg-white/5 border-white/10 text-foreground/70 hover:bg-white/10"
      }`}
    >
      {Icon && <Icon className={`w-4 h-4 ${color || ""}`} />} {label}
    </button>
  );
}

function ComposerButton() {
  const [open, setOpen] = useState(false);
  const [category, setCategory] = useState<CreateCommunityPostBodyCategory>("wins");
  const [visibility, setVisibility] = useState<CreateCommunityPostBodyVisibility>("inner_circle");
  const [content, setContent] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const create = useCreateCommunityPost();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { uploadFile, isUploading, progress } = useUpload({
    onSuccess: (response) => {
      setImageUrl(response.objectPath);
      toast({ title: "Image uploaded" });
    },
    onError: (err) => {
      toast({ title: "Upload failed", description: err.message, variant: "destructive" });
    },
  });

  function handleFileSelected(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast({ title: "Only images are allowed", variant: "destructive" });
      e.target.value = "";
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      toast({ title: "Image too large", description: "Max 10MB", variant: "destructive" });
      e.target.value = "";
      return;
    }
    uploadFile(file);
    e.target.value = "";
  }

  function resolveImageSrc(url: string): string {
    if (!url) return "";
    if (url.startsWith("/objects/")) return `/api/storage${url}`;
    return url;
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!content.trim()) return;
    create.mutate(
      { data: { category, visibility, content: content.trim(), imageUrl: imageUrl.trim() || undefined } },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListCommunityPostsQueryKey().slice(0, 1) });
          toast({ title: visibility === "inner_circle" ? "Posted to Inner Circle" : "Saved as private reflection" });
          setOpen(false);
          setContent("");
          setImageUrl("");
        },
        onError: (err: any) => {
          const msg = err?.message || "Failed to post";
          toast({ title: "Couldn't post", description: msg, variant: "destructive" });
        },
      },
    );
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button data-testid="button-open-composer"><Plus className="w-4 h-4 mr-2" /> New post</Button>
      </DialogTrigger>
      <DialogContent className="glass-card border-white/10 sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Share something</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-5 pt-2">
          <div className="space-y-2">
            <Label>Category</Label>
            <div className="flex flex-wrap gap-2">
              {CATEGORIES.map(c => (
                <button
                  key={c.key}
                  type="button"
                  onClick={() => setCategory(c.key)}
                  data-testid={`composer-category-${c.key}`}
                  className={`inline-flex items-center gap-2 rounded-full px-3.5 py-2 text-sm border transition-all ${
                    category === c.key ? "bg-primary/15 border-primary/40 text-primary" : "bg-white/5 border-white/10 text-foreground/70"
                  }`}
                >
                  <c.icon className={`w-4 h-4 ${c.color}`} /> {c.label}
                </button>
              ))}
            </div>
          </div>
          <div className="space-y-2">
            <Label>Who can see this?</Label>
            <div className="grid grid-cols-2 gap-2">
              <VisibilityOption
                active={visibility === "inner_circle"}
                onClick={() => setVisibility("inner_circle")}
                icon={Globe}
                title="Inner Circle"
                desc="Visible to the whole community"
                testid="visibility-inner-circle"
              />
              <VisibilityOption
                active={visibility === "just_saphira"}
                onClick={() => setVisibility("just_saphira")}
                icon={Lock}
                title="Just Saphira"
                desc="Private — only you can see it"
                testid="visibility-private"
              />
            </div>
          </div>
          <div className="space-y-2">
            <Label>What's on your mind?</Label>
            <Textarea
              required
              maxLength={4000}
              rows={6}
              value={content}
              onChange={e => setContent(e.target.value)}
              placeholder="Speak your truth… A win, a tough moment, a question — whatever's real."
              data-testid="composer-content"
            />
          </div>
          <div className="space-y-2">
            <Label className="flex items-center gap-2"><ImageIcon className="w-4 h-4" /> Image (optional)</Label>
            <div className="flex flex-wrap items-center gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleFileSelected}
                className="hidden"
                data-testid="composer-image-file"
              />
              <Button
                type="button"
                variant="outline"
                onClick={() => fileInputRef.current?.click()}
                disabled={isUploading}
                data-testid="composer-image-upload-btn"
              >
                <ImageIcon className="w-4 h-4 mr-2" />
                {isUploading ? `Uploading… ${progress}%` : "Upload from device"}
              </Button>
              {imageUrl && (
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => setImageUrl("")}
                  data-testid="composer-image-clear"
                >
                  Remove
                </Button>
              )}
            </div>
            <input
              type="text"
              value={imageUrl}
              onChange={e => setImageUrl(e.target.value)}
              placeholder="…or paste an image URL"
              className="flex h-12 w-full rounded-2xl border border-white/10 bg-black/20 px-4 text-sm focus-visible:outline-none focus-visible:border-primary/50"
              data-testid="composer-image-url"
            />
            {imageUrl && (
              <img
                src={resolveImageSrc(imageUrl)}
                alt="Preview"
                className="mt-2 rounded-xl max-h-48 object-cover border border-white/10"
                data-testid="composer-image-preview"
              />
            )}
          </div>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={create.isPending || !content.trim()} data-testid="composer-submit">
              {create.isPending ? "Posting…" : "Post"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function VisibilityOption({ active, onClick, icon: Icon, title, desc, testid }: { active: boolean; onClick: () => void; icon: any; title: string; desc: string; testid: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      data-testid={testid}
      className={`text-left p-4 rounded-2xl border transition-all ${
        active ? "border-primary/50 bg-primary/10" : "border-white/10 bg-white/5 hover:bg-white/10"
      }`}
    >
      <div className="flex items-center gap-2 font-semibold mb-1"><Icon className="w-4 h-4" /> {title}</div>
      <div className="text-xs text-muted-foreground">{desc}</div>
    </button>
  );
}

export function PostCard({ post, showFullContent = false, onDeleted }: { post: CommunityPost; showFullContent?: boolean; onDeleted?: () => void }) {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const toggleReaction = useToggleCommunityReaction();
  const deletePost = useDeleteCommunityPost();
  const createReport = useCreateCommunityReport();
  const blockUser = useCreateUserBlock();
  const [menuOpen, setMenuOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState("");

  const category = CATEGORIES.find(c => c.key === post.category);
  const Icon = category?.icon ?? Sparkles;

  function handleReact(type: "cheers" | "feel_that" | "go_on") {
    toggleReaction.mutate({ id: post.id, data: { type } }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListCommunityPostsQueryKey().slice(0, 1) });
        queryClient.invalidateQueries({ queryKey: ["/api/community/posts", post.id] });
      },
    });
  }

  function handleDelete() {
    if (!confirm("Delete this post?")) return;
    deletePost.mutate({ id: post.id }, {
      onSuccess: () => {
        toast({ title: "Post deleted" });
        queryClient.invalidateQueries({ queryKey: getListCommunityPostsQueryKey().slice(0, 1) });
        onDeleted?.();
      },
    });
  }

  function handleReport() {
    if (!reportReason.trim()) return;
    createReport.mutate({ data: { targetType: "post", targetId: post.id, reason: reportReason.trim() } }, {
      onSuccess: () => {
        toast({ title: "Reported", description: "Thanks — our team will review it." });
        setReportOpen(false);
        setReportReason("");
      },
    });
  }

  function handleBlock() {
    if (!confirm(`Block ${post.author.name || "this user"}? You'll no longer see their posts.`)) return;
    blockUser.mutate({ data: { userId: post.userId } }, {
      onSuccess: () => {
        toast({ title: "User blocked" });
        queryClient.invalidateQueries({ queryKey: getListCommunityPostsQueryKey().slice(0, 1) });
      },
    });
  }

  const initials = (post.author.name || "?").slice(0, 1).toUpperCase();

  return (
    <AnimatedSection>
      <Card glass className="p-6 relative">
        <div className="flex items-start justify-between gap-3 mb-4">
          <div className="flex items-start gap-3 min-w-0">
            <Link href={`/u/${post.userId}`} className="w-10 h-10 rounded-full bg-gradient-to-br from-primary to-fuchsia-600 flex items-center justify-center text-white font-bold flex-shrink-0" data-testid={`avatar-${post.id}`}>
              {initials}
            </Link>
            <div className="min-w-0">
              <Link href={`/u/${post.userId}`} className="font-semibold hover:underline" data-testid={`author-${post.id}`}>
                {post.author.name || "Anonymous"}
              </Link>
              <div className="text-xs text-muted-foreground flex items-center gap-2 flex-wrap">
                {post.author.archetypeName && <span>{post.author.archetypeName}</span>}
                {post.author.city && <span>· {post.author.city}</span>}
                <span>· Lvl {post.author.level}</span>
                <span>· {formatRelative(post.createdAt)}</span>
                {post.visibility === "just_saphira" && (
                  <span className="inline-flex items-center gap-1 text-amber-300/80"><Lock className="w-3 h-3" /> Private</span>
                )}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2 flex-shrink-0">
            <Badge className="border-white/10 bg-white/5"><Icon className={`w-3.5 h-3.5 mr-1 ${category?.color || ""}`} /> {category?.label}</Badge>
            <div className="relative">
              <button onClick={() => setMenuOpen(o => !o)} className="p-2 rounded-full hover:bg-white/10" data-testid={`post-menu-${post.id}`}>
                <MoreVertical className="w-4 h-4" />
              </button>
              {menuOpen && (
                <div className="absolute right-0 top-9 z-20 w-44 rounded-xl border border-white/10 bg-background/95 backdrop-blur-xl shadow-2xl py-1 text-sm">
                  <button
                    onClick={() => { setMenuOpen(false); setReportOpen(true); }}
                    className="w-full flex items-center gap-2 px-3 py-2 hover:bg-white/5 text-left"
                    data-testid={`menu-report-${post.id}`}
                  >
                    <FlagIcon className="w-4 h-4" /> Report
                  </button>
                  <button
                    onClick={() => { setMenuOpen(false); handleBlock(); }}
                    className="w-full flex items-center gap-2 px-3 py-2 hover:bg-white/5 text-left"
                    data-testid={`menu-block-${post.id}`}
                  >
                    <Ban className="w-4 h-4" /> Block author
                  </button>
                  <button
                    onClick={() => { setMenuOpen(false); handleDelete(); }}
                    className="w-full flex items-center gap-2 px-3 py-2 hover:bg-white/5 text-left text-red-400"
                    data-testid={`menu-delete-${post.id}`}
                  >
                    <Trash2 className="w-4 h-4" /> Delete (mine)
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        <Link href={`/community/${post.id}`} className="block">
          <p className={`text-foreground/90 leading-relaxed whitespace-pre-wrap ${showFullContent ? "" : "line-clamp-6"}`} data-testid={`post-content-${post.id}`}>
            {post.content}
          </p>
          {post.imageUrl && (
            <img
              src={post.imageUrl.startsWith("/objects/") ? `/api/storage${post.imageUrl}` : post.imageUrl}
              alt="Post image"
              className="mt-4 rounded-xl max-h-96 object-cover w-full border border-white/10"
            />
          )}
        </Link>

        <div className="mt-5 flex items-center gap-2 flex-wrap">
          {REACTIONS.map(r => {
            const active = post.userReactions.includes(r.key);
            const count = (post.reactionCounts as any)[r.key] ?? 0;
            return (
              <button
                key={r.key}
                onClick={() => handleReact(r.key)}
                disabled={toggleReaction.isPending}
                data-testid={`react-${r.key}-${post.id}`}
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm border transition-all ${
                  active ? "bg-primary/20 border-primary/40 text-primary" : "bg-white/5 border-white/10 text-foreground/70 hover:bg-white/10"
                }`}
              >
                <r.icon className="w-4 h-4" /> {r.label}{count > 0 && <span className="ml-1 text-xs opacity-80">{count}</span>}
              </button>
            );
          })}
          <Link href={`/community/${post.id}`} className="ml-auto inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm border bg-white/5 border-white/10 text-foreground/70 hover:bg-white/10" data-testid={`comment-${post.id}`}>
            <MessageCircle className="w-4 h-4" /> {post.commentCount} {post.commentCount === 1 ? "comment" : "comments"}
          </Link>
        </div>

        <Dialog open={reportOpen} onOpenChange={setReportOpen}>
          <DialogContent className="glass-card border-white/10">
            <DialogHeader>
              <DialogTitle>Report this post</DialogTitle>
            </DialogHeader>
            <div className="space-y-3 pt-2">
              <Label>Why are you reporting this?</Label>
              <Textarea value={reportReason} onChange={e => setReportReason(e.target.value)} maxLength={500} placeholder="Tell us briefly…" data-testid="report-reason-input" />
            </div>
            <DialogFooter>
              <Button variant="ghost" onClick={() => setReportOpen(false)}>Cancel</Button>
              <Button onClick={handleReport} disabled={createReport.isPending || !reportReason.trim()} data-testid="report-submit">Submit report</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </Card>
    </AnimatedSection>
  );
}
