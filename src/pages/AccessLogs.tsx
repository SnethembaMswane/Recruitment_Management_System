import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Header } from "@/components/Header";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Search,
  Loader2,
  Shield,
  UserPlus,
  UserMinus,
  LogIn,
  LogOut,
  Eye,
  Download,
  Calendar,
  FileText,
  Mail,
  RefreshCw,
  AlertTriangle,
} from "lucide-react";
import { format, formatDistanceToNow } from "date-fns";
import { useUserRole } from "@/hooks/useUserRole";

type AccessLog = {
  id: string;
  user_id: string | null;
  action: string;
  resource: string;
  details: Record<string, unknown> | unknown[] | string | number | boolean | null;
  success: boolean;
  created_at: string;
  user_email?: string;
  user_name?: string;
};

const actionIcons: Record<string, typeof Shield> = {
  login: LogIn,
  logout: LogOut,
  grant_access: UserPlus,
  revoke_access: UserMinus,
  view_application: Eye,
  update_application: FileText,
  view_candidate: Eye,
  schedule_interview: Calendar,
  update_interview: Calendar,
  upload_resume: FileText,
  download_resume: Download,
  create_vacancy: FileText,
  update_vacancy: FileText,
  delete_vacancy: AlertTriangle,
  send_email: Mail,
  view_access_logs: Shield,
};

const actionLabels: Record<string, string> = {
  login: "Login",
  logout: "Logout",
  grant_access: "Access Granted",
  revoke_access: "Access Revoked",
  view_application: "Viewed Application",
  update_application: "Updated Application",
  view_candidate: "Viewed Candidate",
  schedule_interview: "Scheduled Interview",
  update_interview: "Updated Interview",
  upload_resume: "Uploaded Resume",
  download_resume: "Downloaded Resume",
  create_vacancy: "Created Vacancy",
  update_vacancy: "Updated Vacancy",
  delete_vacancy: "Deleted Vacancy",
  send_email: "Sent Email",
  view_access_logs: "Viewed Logs",
};

const actionColors: Record<string, string> = {
  login: "bg-green-500/10 text-green-600 border-green-500/20",
  logout: "bg-gray-500/10 text-gray-600 border-gray-500/20",
  grant_access: "bg-blue-500/10 text-blue-600 border-blue-500/20",
  revoke_access: "bg-red-500/10 text-red-600 border-red-500/20",
  view_application: "bg-purple-500/10 text-purple-600 border-purple-500/20",
  update_application: "bg-purple-500/10 text-purple-600 border-purple-500/20",
  view_candidate: "bg-cyan-500/10 text-cyan-600 border-cyan-500/20",
  schedule_interview: "bg-amber-500/10 text-amber-600 border-amber-500/20",
  update_interview: "bg-amber-500/10 text-amber-600 border-amber-500/20",
  upload_resume: "bg-indigo-500/10 text-indigo-600 border-indigo-500/20",
  download_resume: "bg-indigo-500/10 text-indigo-600 border-indigo-500/20",
  create_vacancy: "bg-teal-500/10 text-teal-600 border-teal-500/20",
  update_vacancy: "bg-teal-500/10 text-teal-600 border-teal-500/20",
  delete_vacancy: "bg-red-500/10 text-red-600 border-red-500/20",
  send_email: "bg-pink-500/10 text-pink-600 border-pink-500/20",
  view_access_logs: "bg-gray-500/10 text-gray-600 border-gray-500/20",
};

export default function AccessLogs() {
  const navigate = useNavigate();
  const { user, isAdmin, isLoading: roleLoading } = useUserRole();
  const [logs, setLogs] = useState<AccessLog[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [actionFilter, setActionFilter] = useState<string>("all");

  useEffect(() => {
    if (!roleLoading) {
      if (!user) {
        navigate("/auth?returnTo=/access-logs");
      } else if (!isAdmin) {
        navigate("/admin");
      } else {
        fetchLogs();
      }
    }
  }, [roleLoading, user, isAdmin, navigate]);

  const fetchLogs = async () => {
    setIsLoading(true);
    try {
      // Fetch access logs
      const { data: logsData, error: logsError } = await supabase
        .from("access_logs")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(500);

      if (logsError) throw logsError;

      // Get unique user IDs to fetch profiles
      const userIds = [...new Set((logsData || []).map(l => l.user_id).filter(Boolean))];
      
      let profileMap = new Map<string, { email: string | null; full_name: string | null }>();
      
      if (userIds.length > 0) {
        const { data: profiles } = await supabase
          .from("profiles")
          .select("user_id, email, full_name")
          .in("user_id", userIds);
        
        profiles?.forEach(p => {
          profileMap.set(p.user_id, { email: p.email, full_name: p.full_name });
        });
      }

      const enrichedLogs = (logsData || []).map(log => ({
        ...log,
        user_email: log.user_id ? profileMap.get(log.user_id)?.email || "Unknown" : "System",
        user_name: log.user_id ? profileMap.get(log.user_id)?.full_name || "Unknown User" : "System",
      }));

      setLogs(enrichedLogs);
    } catch (error) {
      console.error("Error fetching access logs:", error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    navigate("/");
  };

  const filteredLogs = logs.filter(log => {
    const matchesSearch =
      log.user_email?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      log.user_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      log.resource.toLowerCase().includes(searchQuery.toLowerCase()) ||
      log.action.toLowerCase().includes(searchQuery.toLowerCase());

    const matchesAction = actionFilter === "all" || log.action === actionFilter;

    return matchesSearch && matchesAction;
  });

  const uniqueActions = [...new Set(logs.map(l => l.action))];

  // Calculate stats
  const todayLogs = logs.filter(l => {
    const logDate = new Date(l.created_at);
    const today = new Date();
    return logDate.toDateString() === today.toDateString();
  });

  const accessChanges = logs.filter(l => 
    l.action === "grant_access" || l.action === "revoke_access"
  );

  const failedActions = logs.filter(l => !l.success);

  if (roleLoading || isLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <Header userRole="admin" onLogout={handleLogout} />

      <main className="container py-8">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
          <div>
            <h1 className="text-3xl font-bold text-foreground flex items-center gap-3">
              <Shield className="w-8 h-8 text-primary" />
              Access Logs
            </h1>
            <p className="text-muted-foreground mt-1">
              Security audit trail of all administrative actions
            </p>
          </div>
          <Button variant="outline" onClick={fetchLogs}>
            <RefreshCw className="w-4 h-4 mr-2" />
            Refresh
          </Button>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Total Logs</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{logs.length}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Today's Activity</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-primary">{todayLogs.length}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Access Changes</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-blue-600">{accessChanges.length}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Failed Actions</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-destructive">{failedActions.length}</div>
            </CardContent>
          </Card>
        </div>

        {/* Filters */}
        <div className="flex flex-col sm:flex-row gap-4 mb-6">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              placeholder="Search by user, action, or resource..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10"
            />
          </div>
          <Select value={actionFilter} onValueChange={setActionFilter}>
            <SelectTrigger className="w-[200px]">
              <SelectValue placeholder="Filter by action" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Actions</SelectItem>
              {uniqueActions.map(action => (
                <SelectItem key={action} value={action}>
                  {actionLabels[action] || action}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Logs Table */}
        <Card>
          <CardHeader>
            <CardTitle>Activity Timeline</CardTitle>
            <CardDescription>
              Showing {filteredLogs.length} of {logs.length} log entries
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Time</TableHead>
                  <TableHead>User</TableHead>
                  <TableHead>Action</TableHead>
                  <TableHead>Resource</TableHead>
                  <TableHead>Details</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredLogs.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center py-12">
                      <Shield className="w-12 h-12 text-muted-foreground/50 mx-auto mb-4" />
                      <p className="text-muted-foreground">No logs found</p>
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredLogs.map((log) => {
                    const ActionIcon = actionIcons[log.action] || Shield;
                    return (
                      <TableRow key={log.id}>
                        <TableCell>
                          <div>
                            <p className="text-sm font-medium">
                              {format(new Date(log.created_at), "MMM d, yyyy")}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              {format(new Date(log.created_at), "HH:mm:ss")}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              {formatDistanceToNow(new Date(log.created_at), { addSuffix: true })}
                            </p>
                          </div>
                        </TableCell>
                        <TableCell>
                          <div>
                            <p className="font-medium">{log.user_name}</p>
                            <p className="text-xs text-muted-foreground">{log.user_email}</p>
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge 
                            variant="outline" 
                            className={`gap-1 ${actionColors[log.action] || ""}`}
                          >
                            <ActionIcon className="w-3 h-3" />
                            {actionLabels[log.action] || log.action}
                          </Badge>
                        </TableCell>
                        <TableCell className="font-mono text-sm">
                          {log.resource}
                        </TableCell>
                        <TableCell className="max-w-xs">
                          {log.details ? (
                            <div className="text-xs text-muted-foreground truncate">
                              {Object.entries(log.details).slice(0, 2).map(([key, value]) => (
                                <div key={key}>
                                  <span className="font-medium">{key}:</span> {String(value)}
                                </div>
                              ))}
                            </div>
                          ) : (
                            <span className="text-muted-foreground">-</span>
                          )}
                        </TableCell>
                        <TableCell>
                          {log.success ? (
                            <Badge variant="outline" className="bg-green-500/10 text-green-600 border-green-500/20">
                              Success
                            </Badge>
                          ) : (
                            <Badge variant="outline" className="bg-red-500/10 text-red-600 border-red-500/20">
                              Failed
                            </Badge>
                          )}
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        {/* Security Notice */}
        <Card className="mt-6 border-primary/20 bg-primary/5">
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <Shield className="w-5 h-5 text-primary" />
              About Access Logs
            </CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground space-y-2">
            <p>• All administrative actions are automatically logged for security audit purposes.</p>
            <p>• Logs include user identity, action type, affected resources, and timestamps.</p>
            <p>• Failed actions are highlighted and should be investigated promptly.</p>
            <p>• Access logs are retained for compliance and can be exported if needed.</p>
            <p>• Only administrators can view this page.</p>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
