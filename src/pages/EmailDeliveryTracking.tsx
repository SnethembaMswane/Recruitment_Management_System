import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Header } from "@/components/Header";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Loader2,
  Search,
  Mail,
  CheckCircle,
  XCircle,
  Clock,
  Send,
  RefreshCw,
  TrendingUp,
  AlertCircle,
} from "lucide-react";
import { format } from "date-fns";
import { toast } from "sonner";

type EmailNotification = {
  id: string;
  recipient_email: string;
  subject: string;
  template_type: string;
  status: string;
  delivery_status: string;
  error_message: string | null;
  sent_at: string;
  delivered_at: string | null;
  opened_at: string | null;
  retry_count: number;
  metadata: {
    candidateName?: string;
    vacancyTitle?: string;
  } | null;
};

const deliveryStatusConfig: Record<string, { color: string; icon: React.ReactNode; label: string }> = {
  pending: { color: "bg-yellow-500/10 text-yellow-600 border-yellow-500/20", icon: <Clock className="w-3 h-3" />, label: "Pending" },
  sent: { color: "bg-blue-500/10 text-blue-600 border-blue-500/20", icon: <Send className="w-3 h-3" />, label: "Sent" },
  delivered: { color: "bg-green-500/10 text-green-600 border-green-500/20", icon: <CheckCircle className="w-3 h-3" />, label: "Delivered" },
  failed: { color: "bg-red-500/10 text-red-600 border-red-500/20", icon: <XCircle className="w-3 h-3" />, label: "Failed" },
  opened: { color: "bg-emerald-500/10 text-emerald-600 border-emerald-500/20", icon: <Mail className="w-3 h-3" />, label: "Opened" },
};

const templateTypeLabels: Record<string, string> = {
  application_received: "Application Confirmation",
  status_update: "Status Update",
  interview_scheduled: "Interview Scheduled",
  interview_reminder: "Interview Reminder",
  interview_rescheduled: "Interview Rescheduled",
  bulk_email: "Bulk Email",
};

export default function EmailDeliveryTracking() {
  const navigate = useNavigate();
  const [emails, setEmails] = useState<EmailNotification[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [typeFilter, setTypeFilter] = useState("all");
  const [stats, setStats] = useState({
    total: 0,
    sent: 0,
    delivered: 0,
    failed: 0,
    pending: 0,
  });

  useEffect(() => {
    checkAuthAndFetch();
  }, []);

  const checkAuthAndFetch = async () => {
    const { data: { session } } = await supabase.auth.getSession();
    
    if (!session) {
      navigate("/auth?returnTo=/email-tracking");
      return;
    }

    const { data: roleData } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", session.user.id)
      .in("role", ["admin", "hr"])
      .maybeSingle();

    if (!roleData) {
      navigate("/");
      return;
    }

    fetchEmails();
  };

  const fetchEmails = async () => {
    setIsLoading(true);
    try {
      const { data, error } = await supabase
        .from("email_notifications")
        .select("*")
        .order("sent_at", { ascending: false })
        .limit(500);

      if (error) throw error;

      const formattedData = (data || []).map((email: any) => ({
        ...email,
        delivery_status: email.delivery_status || email.status || "sent",
      }));

      setEmails(formattedData);

      // Calculate stats
      const statsData = {
        total: formattedData.length,
        sent: formattedData.filter((e: EmailNotification) => e.delivery_status === "sent").length,
        delivered: formattedData.filter((e: EmailNotification) => e.delivery_status === "delivered").length,
        failed: formattedData.filter((e: EmailNotification) => e.delivery_status === "failed").length,
        pending: formattedData.filter((e: EmailNotification) => e.delivery_status === "pending").length,
      };
      setStats(statsData);
    } catch (error) {
      console.error("Error fetching emails:", error);
      toast.error("Failed to load email logs");
    } finally {
      setIsLoading(false);
    }
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    navigate("/");
  };

  const filteredEmails = emails.filter((email) => {
    const matchesSearch =
      email.recipient_email.toLowerCase().includes(searchQuery.toLowerCase()) ||
      email.subject.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (email.metadata?.candidateName?.toLowerCase().includes(searchQuery.toLowerCase()) ?? false);
    const matchesStatus = statusFilter === "all" || email.delivery_status === statusFilter;
    const matchesType = typeFilter === "all" || email.template_type === typeFilter;
    return matchesSearch && matchesStatus && matchesType;
  });

  if (isLoading) {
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
            <h1 className="text-3xl font-bold text-foreground">Email Delivery Tracking</h1>
            <p className="text-muted-foreground mt-1">
              Monitor email delivery status and performance
            </p>
          </div>
          <Button onClick={fetchEmails} variant="outline">
            <RefreshCw className="w-4 h-4 mr-2" />
            Refresh
          </Button>
        </div>

        {/* Stats Cards */}
        <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-4 mb-8">
          <Card>
            <CardHeader className="pb-2">
              <CardDescription>Total Sent</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex items-center gap-2">
                <Mail className="w-5 h-5 text-primary" />
                <span className="text-2xl font-bold">{stats.total}</span>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardDescription>In Transit</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex items-center gap-2">
                <Send className="w-5 h-5 text-blue-500" />
                <span className="text-2xl font-bold">{stats.sent}</span>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardDescription>Delivered</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex items-center gap-2">
                <CheckCircle className="w-5 h-5 text-green-500" />
                <span className="text-2xl font-bold">{stats.delivered}</span>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardDescription>Failed</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex items-center gap-2">
                <XCircle className="w-5 h-5 text-red-500" />
                <span className="text-2xl font-bold">{stats.failed}</span>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardDescription>Success Rate</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex items-center gap-2">
                <TrendingUp className="w-5 h-5 text-emerald-500" />
                <span className="text-2xl font-bold">
                  {stats.total > 0 
                    ? Math.round(((stats.sent + stats.delivered) / stats.total) * 100) 
                    : 0}%
                </span>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Filters */}
        <div className="bg-card border border-border/50 rounded-2xl p-4 mb-6">
          <div className="flex flex-col md:flex-row gap-4">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                placeholder="Search by email, subject, or candidate..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10"
              />
            </div>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-full md:w-[160px]">
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Status</SelectItem>
                <SelectItem value="pending">Pending</SelectItem>
                <SelectItem value="sent">Sent</SelectItem>
                <SelectItem value="delivered">Delivered</SelectItem>
                <SelectItem value="failed">Failed</SelectItem>
              </SelectContent>
            </Select>
            <Select value={typeFilter} onValueChange={setTypeFilter}>
              <SelectTrigger className="w-full md:w-[200px]">
                <SelectValue placeholder="Email Type" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Types</SelectItem>
                <SelectItem value="application_received">Application Confirmation</SelectItem>
                <SelectItem value="status_update">Status Update</SelectItem>
                <SelectItem value="interview_scheduled">Interview Scheduled</SelectItem>
                <SelectItem value="interview_reminder">Interview Reminder</SelectItem>
                <SelectItem value="interview_rescheduled">Interview Rescheduled</SelectItem>
                <SelectItem value="bulk_email">Bulk Email</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Table */}
        <div className="bg-card border border-border/50 rounded-2xl overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Recipient</TableHead>
                <TableHead>Subject</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Sent At</TableHead>
                <TableHead>Details</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredEmails.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center py-12">
                    <Mail className="w-10 h-10 text-muted-foreground/50 mx-auto mb-3" />
                    <p className="text-muted-foreground">No emails found</p>
                  </TableCell>
                </TableRow>
              ) : (
                filteredEmails.map((email) => {
                  const statusConfig = deliveryStatusConfig[email.delivery_status] || deliveryStatusConfig.sent;
                  return (
                    <TableRow key={email.id}>
                      <TableCell>
                        <div>
                          <p className="font-medium text-foreground">{email.recipient_email}</p>
                          {email.metadata?.candidateName && (
                            <p className="text-sm text-muted-foreground">
                              {email.metadata.candidateName}
                            </p>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        <p className="font-medium text-foreground max-w-[250px] truncate">
                          {email.subject}
                        </p>
                        {email.metadata?.vacancyTitle && (
                          <p className="text-sm text-muted-foreground">
                            {email.metadata.vacancyTitle}
                          </p>
                        )}
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className="text-xs">
                          {templateTypeLabels[email.template_type] || email.template_type}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className={`${statusConfig.color} flex items-center gap-1 w-fit`}>
                          {statusConfig.icon}
                          {statusConfig.label}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        {format(new Date(email.sent_at), "MMM d, yyyy HH:mm")}
                      </TableCell>
                      <TableCell>
                        {email.error_message ? (
                          <div className="flex items-center gap-1 text-red-500">
                            <AlertCircle className="w-4 h-4" />
                            <span className="text-xs max-w-[150px] truncate" title={email.error_message}>
                              {email.error_message}
                            </span>
                          </div>
                        ) : email.retry_count > 0 ? (
                          <span className="text-xs text-muted-foreground">
                            Retries: {email.retry_count}
                          </span>
                        ) : (
                          <span className="text-xs text-muted-foreground">—</span>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </div>

        <p className="text-sm text-muted-foreground mt-4">
          Showing {filteredEmails.length} of {emails.length} emails
        </p>
      </main>
    </div>
  );
}
