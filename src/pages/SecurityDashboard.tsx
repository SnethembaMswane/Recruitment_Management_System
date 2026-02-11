import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Header } from "@/components/Header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useUserRole } from "@/hooks/useUserRole";
import {
  Loader2,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Users,
  FileText,
  Lock,
  Unlock,
  Activity,
  AlertTriangle,
  CheckCircle,
  XCircle,
  Key,
  UserCheck,
  UserX,
  Download,
  Eye,
} from "lucide-react";
import { format, subDays, parseISO } from "date-fns";

type SecurityMetric = {
  label: string;
  value: number;
  change: number;
  icon: typeof Shield;
  trend: "up" | "down" | "neutral";
  color: string;
};

type RecentActivity = {
  id: string;
  action: string;
  resource: string;
  success: boolean;
  created_at: string;
  details: Record<string, any> | null;
};

export default function SecurityDashboard() {
  const navigate = useNavigate();
  const { isAdmin, isLoading: roleLoading } = useUserRole();
  const [isLoading, setIsLoading] = useState(true);
  const [metrics, setMetrics] = useState<SecurityMetric[]>([]);
  const [recentActivity, setRecentActivity] = useState<RecentActivity[]>([]);
  const [securityScore, setSecurityScore] = useState(0);

  useEffect(() => {
    if (!roleLoading && !isAdmin) {
      navigate("/");
    }
  }, [isAdmin, roleLoading, navigate]);

  useEffect(() => {
    if (isAdmin) {
      fetchSecurityData();
    }
  }, [isAdmin]);

  const fetchSecurityData = async () => {
    const sevenDaysAgo = subDays(new Date(), 7).toISOString();
    const fourteenDaysAgo = subDays(new Date(), 14).toISOString();

    // Fetch current week's logs
    const { data: currentLogs } = await supabase
      .from("access_logs")
      .select("*")
      .gte("created_at", sevenDaysAgo)
      .order("created_at", { ascending: false });

    // Fetch previous week's logs for comparison
    const { data: previousLogs } = await supabase
      .from("access_logs")
      .select("*")
      .gte("created_at", fourteenDaysAgo)
      .lt("created_at", sevenDaysAgo);

    // Calculate metrics
    const currentLogins = currentLogs?.filter(l => l.action === "login").length || 0;
    const previousLogins = previousLogs?.filter(l => l.action === "login").length || 0;
    
    const currentFailed = currentLogs?.filter(l => !l.success).length || 0;
    const previousFailed = previousLogs?.filter(l => !l.success).length || 0;
    
    const currentResumeDownloads = currentLogs?.filter(l => l.action === "download_resume").length || 0;
    const previousResumeDownloads = previousLogs?.filter(l => l.action === "download_resume").length || 0;
    
    const currentAccessChanges = currentLogs?.filter(l => l.action === "grant_access" || l.action === "revoke_access").length || 0;
    const previousAccessChanges = previousLogs?.filter(l => l.action === "grant_access" || l.action === "revoke_access").length || 0;

    setMetrics([
      {
        label: "Login Events",
        value: currentLogins,
        change: currentLogins - previousLogins,
        icon: Key,
        trend: currentLogins >= previousLogins ? "up" : "down",
        color: "text-primary",
      },
      {
        label: "Failed Actions",
        value: currentFailed,
        change: currentFailed - previousFailed,
        icon: AlertTriangle,
        trend: currentFailed > previousFailed ? "up" : "down",
        color: currentFailed > 0 ? "text-destructive" : "text-green-600",
      },
      {
        label: "Resume Downloads",
        value: currentResumeDownloads,
        change: currentResumeDownloads - previousResumeDownloads,
        icon: Download,
        trend: "neutral",
        color: "text-blue-600",
      },
      {
        label: "Access Changes",
        value: currentAccessChanges,
        change: currentAccessChanges - previousAccessChanges,
        icon: Users,
        trend: "neutral",
        color: "text-amber-600",
      },
    ]);

    // Calculate security score
    const totalActions = currentLogs?.length || 1;
    const successfulActions = currentLogs?.filter(l => l.success).length || 0;
    const score = Math.round((successfulActions / totalActions) * 100);
    setSecurityScore(score);

    // Set recent activity
    setRecentActivity((currentLogs || []).slice(0, 10) as RecentActivity[]);
    setIsLoading(false);
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    navigate("/");
  };

  const getActionIcon = (action: string, success: boolean) => {
    if (!success) return <XCircle className="w-4 h-4 text-destructive" />;
    
    switch (action) {
      case "login":
        return <Key className="w-4 h-4 text-green-600" />;
      case "logout":
        return <Unlock className="w-4 h-4 text-muted-foreground" />;
      case "download_resume":
        return <Download className="w-4 h-4 text-blue-600" />;
      case "grant_access":
        return <UserCheck className="w-4 h-4 text-green-600" />;
      case "revoke_access":
        return <UserX className="w-4 h-4 text-amber-600" />;
      case "view_application":
      case "view_candidate":
        return <Eye className="w-4 h-4 text-primary" />;
      default:
        return <Activity className="w-4 h-4 text-muted-foreground" />;
    }
  };

  if (roleLoading || isLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!isAdmin) {
    return null;
  }

  return (
    <div className="min-h-screen bg-background">
      <Header userRole="admin" onLogout={handleLogout} />

      <main className="container py-8">
        <div className="mb-8">
          <div className="flex items-center gap-3 mb-2">
            <Shield className="w-8 h-8 text-primary" />
            <h1 className="text-3xl font-bold text-foreground">Security Dashboard</h1>
          </div>
          <p className="text-muted-foreground">
            Monitor security events and system health
          </p>
        </div>

        {/* Security Score Card */}
        <Card className="mb-8 border-primary/20 bg-gradient-to-br from-primary/5 to-transparent">
          <CardContent className="py-6">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-6">
                <div className="relative">
                  <svg className="w-24 h-24 transform -rotate-90">
                    <circle
                      cx="48"
                      cy="48"
                      r="40"
                      stroke="currentColor"
                      strokeWidth="8"
                      fill="none"
                      className="text-muted/20"
                    />
                    <circle
                      cx="48"
                      cy="48"
                      r="40"
                      stroke="currentColor"
                      strokeWidth="8"
                      fill="none"
                      strokeDasharray={`${securityScore * 2.51} 251`}
                      className={securityScore >= 80 ? "text-green-500" : securityScore >= 60 ? "text-amber-500" : "text-destructive"}
                    />
                  </svg>
                  <span className="absolute inset-0 flex items-center justify-center text-2xl font-bold">
                    {securityScore}%
                  </span>
                </div>
                <div>
                  <h2 className="text-xl font-semibold text-foreground">Security Score</h2>
                  <p className="text-muted-foreground text-sm">
                    Based on successful vs failed actions (7 days)
                  </p>
                  <div className="flex items-center gap-2 mt-2">
                    {securityScore >= 80 ? (
                      <Badge variant="outline" className="bg-green-500/10 text-green-600 border-green-500/20">
                        <ShieldCheck className="w-3 h-3 mr-1" />
                        Healthy
                      </Badge>
                    ) : securityScore >= 60 ? (
                      <Badge variant="outline" className="bg-amber-500/10 text-amber-600 border-amber-500/20">
                        <Shield className="w-3 h-3 mr-1" />
                        Moderate
                      </Badge>
                    ) : (
                      <Badge variant="outline" className="bg-destructive/10 text-destructive border-destructive/20">
                        <ShieldAlert className="w-3 h-3 mr-1" />
                        Needs Attention
                      </Badge>
                    )}
                  </div>
                </div>
              </div>
              <Button onClick={() => navigate("/logs")} variant="outline">
                <FileText className="w-4 h-4 mr-2" />
                View Full Logs
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Metrics Grid */}
        <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          {metrics.map((metric) => {
            const Icon = metric.icon;
            return (
              <Card key={metric.label}>
                <CardContent className="pt-6">
                  <div className="flex items-start justify-between">
                    <div>
                      <p className="text-sm text-muted-foreground">{metric.label}</p>
                      <p className="text-3xl font-bold mt-1">{metric.value}</p>
                      <div className="flex items-center gap-1 mt-1">
                        {metric.change > 0 ? (
                          <span className={metric.label === "Failed Actions" ? "text-destructive text-xs" : "text-green-600 text-xs"}>
                            +{metric.change}
                          </span>
                        ) : metric.change < 0 ? (
                          <span className={metric.label === "Failed Actions" ? "text-green-600 text-xs" : "text-muted-foreground text-xs"}>
                            {metric.change}
                          </span>
                        ) : (
                          <span className="text-muted-foreground text-xs">No change</span>
                        )}
                        <span className="text-muted-foreground text-xs">vs last week</span>
                      </div>
                    </div>
                    <div className={`p-3 rounded-full bg-muted/50 ${metric.color}`}>
                      <Icon className="w-5 h-5" />
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>

        {/* Security Checklist & Recent Activity */}
        <div className="grid lg:grid-cols-2 gap-6">
          {/* Security Checklist */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-primary" />
                Security Checklist
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex items-center justify-between p-3 rounded-lg bg-muted/50">
                <div className="flex items-center gap-3">
                  <CheckCircle className="w-5 h-5 text-green-600" />
                  <span className="text-sm">Row Level Security (RLS) Enabled</span>
                </div>
                <Badge variant="outline" className="bg-green-500/10 text-green-600">Active</Badge>
              </div>
              <div className="flex items-center justify-between p-3 rounded-lg bg-muted/50">
                <div className="flex items-center gap-3">
                  <CheckCircle className="w-5 h-5 text-green-600" />
                  <span className="text-sm">Role-Based Access Control</span>
                </div>
                <Badge variant="outline" className="bg-green-500/10 text-green-600">Active</Badge>
              </div>
              <div className="flex items-center justify-between p-3 rounded-lg bg-muted/50">
                <div className="flex items-center gap-3">
                  <CheckCircle className="w-5 h-5 text-green-600" />
                  <span className="text-sm">Resume Storage Protected</span>
                </div>
                <Badge variant="outline" className="bg-green-500/10 text-green-600">Active</Badge>
              </div>
              <div className="flex items-center justify-between p-3 rounded-lg bg-muted/50">
                <div className="flex items-center gap-3">
                  <CheckCircle className="w-5 h-5 text-green-600" />
                  <span className="text-sm">Access Logging Enabled</span>
                </div>
                <Badge variant="outline" className="bg-green-500/10 text-green-600">Active</Badge>
              </div>
              <div className="flex items-center justify-between p-3 rounded-lg bg-amber-500/10">
                <div className="flex items-center gap-3">
                  <AlertTriangle className="w-5 h-5 text-amber-600" />
                  <span className="text-sm">Leaked Password Protection</span>
                </div>
                <Badge variant="outline" className="bg-amber-500/10 text-amber-600">Manual Setup Required</Badge>
              </div>
            </CardContent>
          </Card>

          {/* Recent Security Activity */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Activity className="w-5 h-5 text-primary" />
                Recent Security Activity
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3 max-h-[400px] overflow-y-auto">
                {recentActivity.map((activity) => (
                  <div
                    key={activity.id}
                    className={`flex items-start gap-3 p-3 rounded-lg ${
                      activity.success ? "bg-muted/50" : "bg-destructive/5"
                    }`}
                  >
                    {getActionIcon(activity.action, activity.success)}
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium capitalize">
                        {activity.action.replace(/_/g, " ")}
                      </p>
                      <p className="text-xs text-muted-foreground truncate">
                        {activity.resource}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-xs text-muted-foreground">
                        {format(parseISO(activity.created_at), "MMM d, h:mm a")}
                      </p>
                      {!activity.success && (
                        <Badge variant="destructive" className="text-[10px] mt-1">
                          Failed
                        </Badge>
                      )}
                    </div>
                  </div>
                ))}
                {recentActivity.length === 0 && (
                  <div className="text-center py-8 text-muted-foreground">
                    <Shield className="w-12 h-12 mx-auto mb-2 opacity-50" />
                    <p>No recent activity</p>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  );
}
