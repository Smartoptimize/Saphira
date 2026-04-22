import React, { useEffect } from "react";
import { Link } from "wouter";
import { useListNotifications, useMarkNotificationsRead, getListNotificationsQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Card, Button, AnimatedSection } from "@/components/ui";
import { Bell, MessageCircle, Heart, CheckCheck } from "lucide-react";

function formatRelative(iso: string): string {
  const ms = Date.now() - new Date(iso).getTime();
  const m = Math.floor(ms / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  return `${d}d ago`;
}

export default function Notifications() {
  const { data: notifications } = useListNotifications();
  const markRead = useMarkNotificationsRead();
  const queryClient = useQueryClient();

  useEffect(() => {
    if (notifications && notifications.some(n => !n.read)) {
      markRead.mutate({ data: {} }, {
        onSuccess: () => queryClient.invalidateQueries({ queryKey: getListNotificationsQueryKey() }),
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [notifications?.length]);

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <header>
        <h1 className="text-4xl font-display font-bold mb-2 flex items-center gap-3"><Bell className="w-8 h-8 text-primary" /> Notifications</h1>
        <p className="text-muted-foreground">Cheers, comments, and reactions on your posts.</p>
      </header>

      {(!notifications || notifications.length === 0) ? (
        <Card glass className="p-12 text-center">
          <CheckCheck className="w-10 h-10 mx-auto mb-3 text-primary/70" />
          <p className="text-muted-foreground">No notifications yet — you're all caught up.</p>
        </Card>
      ) : (
        <div className="space-y-2">
          {notifications.map(n => {
            const Icon = n.type === "comment" ? MessageCircle : Heart;
            const action = n.type === "comment" ? "commented on your post" : "reacted to your post";
            const linkTo = n.postId ? `/community/${n.postId}` : "/community";
            return (
              <AnimatedSection key={n.id}>
                <Link href={linkTo} className="block">
                  <Card glass className={`p-4 transition-colors ${n.read ? "" : "ring-1 ring-primary/30"}`} data-testid={`notification-${n.id}`}>
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-primary/15 flex items-center justify-center text-primary flex-shrink-0">
                        <Icon className="w-5 h-5" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="text-sm">
                          <span className="font-semibold">{n.actorName || "Someone"}</span> {action}
                        </div>
                        <div className="text-xs text-muted-foreground">{formatRelative(n.createdAt)}</div>
                      </div>
                      {!n.read && <span className="w-2 h-2 rounded-full bg-primary" />}
                    </div>
                  </Card>
                </Link>
              </AnimatedSection>
            );
          })}
        </div>
      )}
    </div>
  );
}
