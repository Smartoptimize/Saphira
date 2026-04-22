import { Switch, Route, Router as WouterRouter, useLocation } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { useAuth } from "@workspace/replit-auth-web";
import { useGetCurrentUser, getGetCurrentUserQueryKey } from "@workspace/api-client-react";
import NotFound from "@/pages/not-found";
import { Loader2 } from "lucide-react";
import { useEffect } from "react";
import { identify, Sentry } from "@/lib/monitoring";

import { AppLayout } from "@/components/layout/AppLayout";
import Landing from "@/pages/Landing";
import Onboarding from "@/pages/Onboarding";
import Assessment from "@/pages/Assessment";
import Dashboard from "@/pages/Dashboard";
import Coach from "@/pages/Coach";
import Challenges from "@/pages/Challenges";
import Events from "@/pages/Events";
import Hunts from "@/pages/Hunts";
import Profile from "@/pages/Profile";
import Admin from "@/pages/Admin";
import ComingSoon from "@/pages/ComingSoon";
import Community from "@/pages/Community";
import CommunityPost from "@/pages/CommunityPost";
import PublicProfile from "@/pages/PublicProfile";
import Notifications from "@/pages/Notifications";
import Privacy from "@/pages/Privacy";
import Terms from "@/pages/Terms";
import Settings from "@/pages/Settings";
import Leaderboards from "@/pages/Leaderboards";

const queryClient = new QueryClient();

function LoadingScreen() {
  return (
    <div className="min-h-screen bg-background flex flex-col items-center justify-center text-primary">
      <Loader2 className="w-12 h-12 animate-spin mb-4" />
      <div className="font-display font-bold text-xl animate-pulse">Summoning Saphira...</div>
    </div>
  );
}

function AuthGuard() {
  const { isAuthenticated, isLoading: isAuthLoading } = useAuth();
  const { data: user, isLoading: isUserLoading } = useGetCurrentUser({
    query: { queryKey: getGetCurrentUserQueryKey(), enabled: isAuthenticated, retry: false }
  });

  useEffect(() => {
    if (isAuthenticated && user?.authId) {
      identify(user.authId, { email: user.email ?? undefined });
      Sentry.setUser({ id: user.authId, email: user.email ?? undefined });
    }
  }, [isAuthenticated, user?.authId, user?.email]);

  if (isAuthLoading || (isAuthenticated && isUserLoading)) {
    return <LoadingScreen />;
  }

  if (!isAuthenticated) {
    return (
      <Switch>
        <Route path="/" component={Landing} />
        <Route path="/privacy" component={Privacy} />
        <Route path="/terms" component={Terms} />
        <Route component={() => { window.location.href = '/'; return null; }} />
      </Switch>
    );
  }

  // Auth'd but needs setup
  if (user && !user.onboardingComplete) return <Onboarding />;
  if (user && !user.archetypeId) return <Assessment />;

  // Fully authed and set up
  return (
    <AppLayout user={user!}>
      <Switch>
        <Route path="/" component={Dashboard} />
        <Route path="/dashboard" component={Dashboard} />
        <Route path="/coach" component={Coach} />
        <Route path="/challenges" component={Challenges} />
        <Route path="/events" component={Events} />
        <Route path="/profile" component={Profile} />
        <Route path="/settings" component={Settings} />
        <Route path="/privacy" component={Privacy} />
        <Route path="/terms" component={Terms} />
        <Route path="/archetype" component={Assessment} /> {/* Re-view archetype */}
        
        <Route path="/leaderboards" component={Leaderboards} />

        {/* Inner Circle Community */}
        <Route path="/community" component={Community} />
        <Route path="/community/:id" component={CommunityPost} />
        <Route path="/u/:userId" component={PublicProfile} />
        <Route path="/notifications" component={Notifications} />

        {/* Coming Soon Features */}
        <Route path="/hunts" component={Hunts} />
        <Route path="/store" component={ComingSoon} />
        <Route path="/match-insight" component={ComingSoon} />

        {/* Admin only */}
        {user?.isAdmin && <Route path="/admin" component={Admin} />}

        <Route component={NotFound} />
      </Switch>
    </AppLayout>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
          <AuthGuard />
        </WouterRouter>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
