import { Switch, Route, Router as WouterRouter } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { InstallBanner } from "@/components/InstallBanner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider, useAuth } from "@/context/AuthContext";
import Layout from "@/components/layout";
import LoginPage from "@/pages/login";
import RegisterPage from "@/pages/register";
import DashboardPage from "@/pages/dashboard";
import EquipmentListPage from "@/pages/equipment-list";
import EquipmentDetailPage from "@/pages/equipment-detail";
import EquipmentScanPage from "@/pages/equipment-scan";
import CheckoutsPage from "@/pages/checkouts";
import TeamsListPage from "@/pages/teams-list";
import TeamDetailPage from "@/pages/team-detail";
import UsersPage from "@/pages/users";
import CategoriesPage from "@/pages/categories";
import SettingsPage from "@/pages/settings";
import NotFound from "@/pages/not-found";
import { useEffect } from "react";
import { useLocation } from "wouter";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: (failureCount, error: unknown) => {
        const status = (error as { status?: number })?.status;
        if (status === 401 || status === 403 || status === 404) return false;
        return failureCount < 2;
      },
      staleTime: 30_000,
    },
  },
});

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, isLoading } = useAuth();
  const [, setLocation] = useLocation();

  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      setLocation("/login");
    }
  }, [isAuthenticated, isLoading, setLocation]);

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }
  if (!isAuthenticated) return null;
  return <Layout>{children}</Layout>;
}

function EquipmentDetailRoute({ params }: { params: { id: string } }) {
  return (
    <ProtectedRoute>
      <EquipmentDetailPage id={Number(params.id)} />
    </ProtectedRoute>
  );
}

function TeamDetailRoute({ params }: { params: { id: string } }) {
  return (
    <ProtectedRoute>
      <TeamDetailPage id={Number(params.id)} />
    </ProtectedRoute>
  );
}

function Router() {
  return (
    <Switch>
      <Route path="/login" component={LoginPage} />
      <Route path="/register" component={RegisterPage} />
      <Route path="/equipment/:id/scan" component={({ params }) => <EquipmentScanPage id={Number(params.id)} />} />
      <Route path="/" component={() => <ProtectedRoute><DashboardPage /></ProtectedRoute>} />
      <Route path="/equipment" component={() => <ProtectedRoute><EquipmentListPage /></ProtectedRoute>} />
      <Route path="/equipment/:id" component={EquipmentDetailRoute} />
      <Route path="/checkouts" component={() => <ProtectedRoute><CheckoutsPage /></ProtectedRoute>} />
      <Route path="/teams" component={() => <ProtectedRoute><TeamsListPage /></ProtectedRoute>} />
      <Route path="/teams/:id" component={TeamDetailRoute} />
      <Route path="/categories" component={() => <ProtectedRoute><CategoriesPage /></ProtectedRoute>} />
      <Route path="/users" component={() => <ProtectedRoute><UsersPage /></ProtectedRoute>} />
      <Route path="/settings" component={() => <ProtectedRoute><SettingsPage /></ProtectedRoute>} />
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
          <AuthProvider>
            <Router />
          </AuthProvider>
        </WouterRouter>
        <Toaster />
        <InstallBanner />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
