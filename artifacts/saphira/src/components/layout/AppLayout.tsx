import React, { useState } from "react";
import { Link, useLocation } from "wouter";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";
import { 
  Sparkles, Compass, Target, CalendarHeart,
  Crown, Users, MapPin, Trophy, Store, 
  HeartHandshake, Settings, Menu, X, LogOut, Bell
} from "lucide-react";
import { UserProfile, useListNotifications } from "@workspace/api-client-react";
import { useAuth } from "@workspace/replit-auth-web";
import { FeedbackFab } from "@/components/FeedbackFab";

const NAV_ITEMS = [
  { name: "Dashboard", href: "/dashboard", icon: Compass },
  { name: "Saphira Coach", href: "/coach", icon: Sparkles },
  { name: "Challenges", href: "/challenges", icon: Target },
  { name: "Events", href: "/events", icon: CalendarHeart },
  { name: "City Hunts", href: "/hunts", icon: MapPin },
  { name: "Leaderboards", href: "/leaderboards", icon: Trophy },
  { name: "Inner Circle", href: "/community", icon: Users },
  { name: "Notifications", href: "/notifications", icon: Bell },
  { name: "My Archetype", href: "/archetype", icon: Crown },
  { name: "Profile", href: "/profile", icon: Settings },
  { name: "Settings", href: "/settings", icon: Settings },
];

const COMING_SOON_ITEMS = [
  { name: "Rewards Store", href: "/store", icon: Store },
  { name: "Match Insight", href: "/match-insight", icon: HeartHandshake },
];

export function AppLayout({ children, user }: { children: React.ReactNode, user: UserProfile }) {
  const [location] = useLocation();
  const [isMobileOpen, setIsMobileOpen] = useState(false);
  const { logout } = useAuth();
  const { data: notifications } = useListNotifications();
  const unreadCount = notifications?.filter((n) => !n.read).length ?? 0;

  const closeMobile = () => setIsMobileOpen(false);

  const NavLinks = () => (
    <>
      <div className="space-y-1 mb-8">
        <h4 className="px-4 text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">Main</h4>
        {NAV_ITEMS.map((item) => {
          const isActive = location === item.href;
          return (
            <Link key={item.name} href={item.href} onClick={closeMobile} className={cn(
              "flex items-center gap-3 px-4 py-3 rounded-2xl transition-all duration-200 group",
              isActive 
                ? "bg-primary/15 text-primary shadow-inner border border-primary/20" 
                : "text-foreground/70 hover:bg-white/5 hover:text-foreground"
            )}>
              <item.icon className={cn("w-5 h-5 transition-transform group-hover:scale-110", isActive ? "text-primary" : "text-muted-foreground")} />
              <span className="font-medium flex-1">{item.name}</span>
              {item.name === "Notifications" && unreadCount > 0 && (
                <span data-testid="notif-badge" className="text-xs bg-primary text-primary-foreground rounded-full px-2 py-0.5 font-bold">{unreadCount}</span>
              )}
            </Link>
          );
        })}
      </div>

      {user.isAdmin && (
         <div className="space-y-1 mb-8">
          <Link href="/admin" onClick={closeMobile} className={cn(
            "flex items-center gap-3 px-4 py-3 rounded-2xl transition-all duration-200 group",
            location === '/admin' ? "bg-primary/15 text-primary" : "text-foreground/70 hover:bg-white/5"
          )}>
            <Settings className="w-5 h-5" />
            <span className="font-medium">Admin Dashboard</span>
          </Link>
        </div>
      )}

      <div className="space-y-1">
        <h4 className="px-4 text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">Coming Soon</h4>
        {COMING_SOON_ITEMS.map((item) => (
          <Link key={item.name} href={item.href} onClick={closeMobile} className={cn(
            "flex items-center gap-3 px-4 py-2.5 rounded-2xl transition-all duration-200 group opacity-70 hover:opacity-100",
            location === item.href ? "bg-white/5 text-foreground" : "text-muted-foreground hover:bg-white/5 hover:text-foreground"
          )}>
            <item.icon className="w-4 h-4" />
            <span className="text-sm font-medium">{item.name}</span>
          </Link>
        ))}
      </div>
    </>
  );

  return (
    <div className="min-h-screen bg-background flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex w-72 flex-col fixed inset-y-0 left-0 border-r border-white/5 glass-panel z-20">
        <div className="p-8 flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-gradient-to-br from-primary to-fuchsia-600 flex items-center justify-center shadow-lg shadow-primary/20">
            <Sparkles className="w-5 h-5 text-white" />
          </div>
          <span className="font-display text-2xl font-bold text-gradient">Saphira</span>
        </div>
        
        <div className="flex-1 overflow-y-auto px-4 pb-8">
          <NavLinks />
        </div>

        <div className="p-4 border-t border-white/5 mt-auto">
          <button 
            onClick={() => logout()} 
            className="flex items-center gap-3 px-4 py-3 w-full rounded-2xl text-muted-foreground hover:bg-white/5 hover:text-destructive transition-colors text-left"
          >
            <LogOut className="w-5 h-5" />
            <span className="font-medium">Log out</span>
          </button>
        </div>
      </aside>

      {/* Mobile Header & Nav */}
      <div className="lg:hidden fixed top-0 inset-x-0 h-16 glass-panel border-b border-white/5 z-30 flex items-center justify-between px-4">
        <div className="flex items-center gap-2">
          <Sparkles className="w-5 h-5 text-primary" />
          <span className="font-display text-xl font-bold text-gradient">Saphira</span>
        </div>
        <button onClick={() => setIsMobileOpen(true)} className="p-2 rounded-full hover:bg-white/10 text-foreground">
          <Menu className="w-6 h-6" />
        </button>
      </div>

      <AnimatePresence>
        {isMobileOpen && (
          <>
            <motion.div 
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/60 backdrop-blur-sm z-40 lg:hidden"
              onClick={closeMobile}
            />
            <motion.aside 
              initial={{ x: "-100%" }} animate={{ x: 0 }} exit={{ x: "-100%" }} transition={{ type: "spring", damping: 25, stiffness: 200 }}
              className="fixed inset-y-0 left-0 w-3/4 max-w-sm bg-background/95 backdrop-blur-2xl border-r border-white/10 z-50 flex flex-col shadow-2xl"
            >
              <div className="p-6 flex items-center justify-between">
                <span className="font-display text-2xl font-bold text-gradient">Saphira</span>
                <button onClick={closeMobile} className="p-2 rounded-full hover:bg-white/10 text-foreground">
                  <X className="w-6 h-6" />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto px-4 pb-8">
                <NavLinks />
              </div>
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      {/* Main Content */}
      <main className="flex-1 lg:ml-72 pt-16 lg:pt-0 min-h-screen flex flex-col relative">
        <div className="absolute top-0 inset-x-0 h-96 bg-gradient-to-b from-primary/5 to-transparent pointer-events-none -z-10" />
        <div className="flex-1 max-w-6xl mx-auto w-full p-4 sm:p-6 md:p-8 lg:p-10">
          {children}
        </div>
        <footer className="border-t border-white/5 px-6 py-4 text-xs text-muted-foreground flex flex-wrap items-center justify-center gap-4">
          <span>© 2026 Saphira</span>
          <Link href="/privacy" className="hover:text-foreground">Privacy</Link>
          <Link href="/terms" className="hover:text-foreground">Terms</Link>
          <Link href="/settings" className="hover:text-foreground">Settings</Link>
        </footer>
      </main>
      <FeedbackFab />
    </div>
  );
}
