import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Header } from "@/components/Header";
import { StatsCards } from "@/components/dashboard/StatsCards";
import { PipelineOverview } from "@/components/dashboard/PipelineOverview";
import { RecentApplications } from "@/components/dashboard/RecentApplications";
import { QuickActions } from "@/components/dashboard/QuickActions";
import { CreateVacancyDialog } from "@/components/admin/CreateVacancyDialog";
import { Loader2 } from "lucide-react";
import { useUserRole } from "@/hooks/useUserRole";
import { useEffect } from "react";

export default function AdminDashboard() {
  const navigate = useNavigate();
  const { user, role, isAdmin, isHR, isAdminOrHR, isLoading } = useUserRole();

  useEffect(() => {
    if (!isLoading && !user) {
      navigate("/auth?returnTo=/admin");
    } else if (!isLoading && user && !isAdminOrHR) {
      navigate("/");
    }
  }, [isLoading, user, isAdminOrHR, navigate]);

  const handleLogout = async () => {
    await supabase.auth.signOut();
    navigate("/");
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
          <p className="text-muted-foreground">Loading dashboard...</p>
        </div>
      </div>
    );
  }

  if (!isAdminOrHR) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center space-y-4">
          <h1 className="text-2xl font-bold text-foreground">Access Denied</h1>
          <p className="text-muted-foreground">You don't have admin or HR privileges.</p>
          <button
            onClick={() => navigate("/")}
            className="text-primary hover:underline"
          >
            Return to Home
          </button>
        </div>
      </div>
    );
  }

  const headerRole = isAdmin ? "admin" : isHR ? "hr" : undefined;

  return (
    <div className="min-h-screen bg-background">
      <Header userRole={headerRole} onLogout={handleLogout} />
      
      <main className="container py-8">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
          <div>
            <h1 className="text-3xl font-bold text-foreground">
              {isAdmin ? "Admin Dashboard" : "HR Dashboard"}
            </h1>
            <p className="text-muted-foreground mt-1">
              Welcome back! Here's your recruitment overview.
            </p>
          </div>
          {isAdmin && <CreateVacancyDialog />}
        </div>

        <div className="space-y-8">
          {/* Stats Cards */}
          <StatsCards />

          {/* Main Content Grid */}
          <div className="grid lg:grid-cols-3 gap-6">
            {/* Pipeline Overview - Takes 2 columns */}
            <div className="lg:col-span-2">
              <PipelineOverview />
            </div>

            {/* Quick Actions */}
            <div>
              <QuickActions userRole={role} />
            </div>
          </div>

          {/* Recent Applications */}
          <RecentApplications />
        </div>
      </main>
    </div>
  );
}
