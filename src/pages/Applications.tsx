import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Header } from "@/components/Header";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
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
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Loader2,
  Search,
  Eye,
  FileText,
  Calendar,
  Download,
  ExternalLink,
  Star,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { format } from "date-fns";
import { toast } from "sonner";
import { ScheduleInterviewDialog } from "@/components/admin/ScheduleInterviewDialog";
import { BulkEmailDialog } from "@/components/admin/BulkEmailDialog";
import { CandidateScoreCard } from "@/components/admin/CandidateScoreCard";
import { CandidateComparison } from "@/components/admin/CandidateComparison";
import { DataExport } from "@/components/admin/DataExport";
import { BulkResumeExport } from "@/components/admin/BulkResumeExport";
import { ResumeDownloadButton } from "@/components/admin/ResumeDownloadButton";

type Application = {
  id: string;
  status: string;
  cover_letter: string | null;
  notes: string | null;
  applied_at: string;
  vacancy: {
    id: string;
    title: string;
    department: string;
  };
  candidate: {
    id: string;
    full_name: string;
    email: string;
    phone: string | null;
    linkedin_url: string | null;
    resume_url: string | null;
  };
};

const statusColors: Record<string, string> = {
  pending: "bg-yellow-500/10 text-yellow-600 border-yellow-500/20",
  reviewing: "bg-blue-500/10 text-blue-600 border-blue-500/20",
  interview: "bg-cyan-500/10 text-cyan-600 border-cyan-500/20",
  offer: "bg-green-500/10 text-green-600 border-green-500/20",
  rejected: "bg-red-500/10 text-red-600 border-red-500/20",
  hired: "bg-emerald-500/10 text-emerald-600 border-emerald-500/20",
};

export default function Applications() {
  const navigate = useNavigate();
  const [applications, setApplications] = useState<Application[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [selectedApp, setSelectedApp] = useState<Application | null>(null);
  const [notes, setNotes] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [interviewDialogOpen, setInterviewDialogOpen] = useState(false);
  const [selectedForInterview, setSelectedForInterview] = useState<Application | null>(null);
  const [scoreCardOpen, setScoreCardOpen] = useState(false);
  const [selectedForScoring, setSelectedForScoring] = useState<Application | null>(null);

  useEffect(() => {
    checkAuthAndFetch();
  }, []);

  const checkAuthAndFetch = async () => {
    const { data: { session } } = await supabase.auth.getSession();
    
    if (!session) {
      navigate("/auth?returnTo=/applications");
      return;
    }

    // Check admin role
    const { data: roleData } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", session.user.id)
      .eq("role", "admin")
      .maybeSingle();

    if (!roleData) {
      navigate("/");
      return;
    }

    setIsAdmin(true);
    fetchApplications();
  };

  const fetchApplications = async () => {
    try {
      const { data, error } = await supabase
        .from("applications")
        .select(`
          id,
          status,
          cover_letter,
          notes,
          applied_at,
          vacancy:vacancies!inner(id, title, department),
          candidate:candidates!inner(id, full_name, email, phone, linkedin_url, resume_url)
        `)
        .order("applied_at", { ascending: false });

      if (error) throw error;

      const formattedData = (data || []).map((app: any) => ({
        ...app,
        vacancy: app.vacancy,
        candidate: app.candidate,
      }));

      setApplications(formattedData);
    } catch (error) {
      console.error("Error fetching applications:", error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleStatusChange = async (appId: string, newStatus: "pending" | "reviewing" | "interview" | "offer" | "hired" | "rejected") => {
    const app = applications.find(a => a.id === appId);
    if (!app) return;

    try {
      const { error } = await supabase
        .from("applications")
        .update({ status: newStatus })
        .eq("id", appId);

      if (error) throw error;

      // Create application event
      await supabase.from("application_events").insert({
        application_id: appId,
        event_type: "status_change",
        description: `Status changed to ${newStatus}`,
      });

      // Send notification email
      try {
        await supabase.functions.invoke("send-notification", {
          body: {
            type: "status_update",
            to: app.candidate.email,
            candidateName: app.candidate.full_name,
            vacancyTitle: app.vacancy.title,
            status: newStatus,
            applicationId: appId,
          },
        });
      } catch (emailError) {
        console.error("Failed to send status notification:", emailError);
      }

      setApplications((prev) =>
        prev.map((a) =>
          a.id === appId ? { ...a, status: newStatus } : a
        )
      );
      toast.success("Status updated and candidate notified");
    } catch (error) {
      console.error("Error updating status:", error);
      toast.error("Failed to update status");
    }
  };

  const handleSaveNotes = async () => {
    if (!selectedApp) return;
    setIsSaving(true);

    try {
      const { error } = await supabase
        .from("applications")
        .update({ notes })
        .eq("id", selectedApp.id);

      if (error) throw error;

      setApplications((prev) =>
        prev.map((app) =>
          app.id === selectedApp.id ? { ...app, notes } : app
        )
      );
      toast.success("Notes saved");
      setSelectedApp(null);
    } catch (error) {
      console.error("Error saving notes:", error);
      toast.error("Failed to save notes");
    } finally {
      setIsSaving(false);
    }
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    navigate("/");
  };

  const filteredApps = applications.filter((app) => {
    const matchesSearch =
      app.candidate.full_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      app.candidate.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
      app.vacancy.title.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesStatus = statusFilter === "all" || app.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  if (isLoading) {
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
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
          <div>
            <h1 className="text-3xl font-bold text-foreground">Applications</h1>
            <p className="text-muted-foreground mt-1">
              Manage and review candidate applications
            </p>
          </div>
          <div className="flex gap-2">
            <CandidateComparison />
            <BulkResumeExport />
            <DataExport />
            <BulkEmailDialog 
              candidates={applications.map(app => ({
                id: app.candidate.id,
                full_name: app.candidate.full_name,
                email: app.candidate.email,
              }))}
            />
          </div>
        </div>

        {/* Filters */}
        <div className="bg-card border border-border/50 rounded-2xl p-4 mb-6">
          <div className="flex flex-col md:flex-row gap-4">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                placeholder="Search by name, email, or position..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10"
              />
            </div>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-full md:w-[180px]">
                <SelectValue placeholder="Filter by status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Statuses</SelectItem>
                <SelectItem value="pending">Pending</SelectItem>
                <SelectItem value="reviewing">Reviewing</SelectItem>
                <SelectItem value="interview">Interview</SelectItem>
                <SelectItem value="offer">Offer</SelectItem>
                <SelectItem value="hired">Hired</SelectItem>
                <SelectItem value="rejected">Rejected</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Table */}
        <div className="bg-card border border-border/50 rounded-2xl overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Candidate</TableHead>
                <TableHead>Position</TableHead>
                <TableHead>Applied</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredApps.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="text-center py-12">
                    <FileText className="w-10 h-10 text-muted-foreground/50 mx-auto mb-3" />
                    <p className="text-muted-foreground">No applications found</p>
                  </TableCell>
                </TableRow>
              ) : (
                filteredApps.map((app) => (
                  <TableRow key={app.id}>
                    <TableCell>
                      <div>
                        <p className="font-medium text-foreground">
                          {app.candidate.full_name}
                        </p>
                        <p className="text-sm text-muted-foreground">
                          {app.candidate.email}
                        </p>
                      </div>
                    </TableCell>
                    <TableCell>
                      <div>
                        <p className="font-medium text-foreground">
                          {app.vacancy.title}
                        </p>
                        <p className="text-sm text-muted-foreground">
                          {app.vacancy.department}
                        </p>
                      </div>
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {format(new Date(app.applied_at), "MMM d, yyyy")}
                    </TableCell>
                    <TableCell>
                      <Select
                        value={app.status}
                        onValueChange={(value) => handleStatusChange(app.id, value as "pending" | "reviewing" | "interview" | "offer" | "hired" | "rejected")}
                      >
                        <SelectTrigger className="w-[130px]">
                          <Badge
                            variant="outline"
                            className={statusColors[app.status] || ""}
                          >
                            {app.status}
                          </Badge>
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="pending">Pending</SelectItem>
                          <SelectItem value="reviewing">Reviewing</SelectItem>
                          <SelectItem value="interview">Interview</SelectItem>
                          <SelectItem value="offer">Offer</SelectItem>
                          <SelectItem value="hired">Hired</SelectItem>
                          <SelectItem value="rejected">Rejected</SelectItem>
                        </SelectContent>
                      </Select>
                    </TableCell>
                    <TableCell className="text-right space-x-1">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setSelectedForInterview(app);
                          setInterviewDialogOpen(true);
                        }}
                      >
                        <Calendar className="w-4 h-4 mr-1" />
                        Schedule
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setSelectedForScoring(app);
                          setScoreCardOpen(true);
                        }}
                      >
                        <Star className="w-4 h-4 mr-1" />
                        Evaluate
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setSelectedApp(app);
                          setNotes(app.notes || "");
                        }}
                      >
                        <Eye className="w-4 h-4 mr-1" />
                        View
                      </Button>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>

        {/* Results count */}
        <p className="text-sm text-muted-foreground mt-4">
          Showing {filteredApps.length} of {applications.length} applications
        </p>
      </main>

      {/* Application Detail Dialog */}
      <Dialog open={!!selectedApp} onOpenChange={() => setSelectedApp(null)}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          {selectedApp && (
            <>
              <DialogHeader>
                <DialogTitle>Application Details</DialogTitle>
              </DialogHeader>

              <div className="space-y-6 mt-4">
                {/* Candidate Info */}
                <div className="grid md:grid-cols-2 gap-4">
                  <div>
                    <Label className="text-muted-foreground text-sm">Name</Label>
                    <p className="font-medium">{selectedApp.candidate.full_name}</p>
                  </div>
                  <div>
                    <Label className="text-muted-foreground text-sm">Email</Label>
                    <p className="font-medium">{selectedApp.candidate.email}</p>
                  </div>
                  {selectedApp.candidate.phone && (
                    <div>
                      <Label className="text-muted-foreground text-sm">Phone</Label>
                      <p className="font-medium">{selectedApp.candidate.phone}</p>
                    </div>
                  )}
                  {selectedApp.candidate.linkedin_url && (
                    <div>
                      <Label className="text-muted-foreground text-sm">LinkedIn</Label>
                      <a
                        href={selectedApp.candidate.linkedin_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-primary hover:underline flex items-center gap-1"
                      >
                        <ExternalLink className="w-3 h-3" />
                        View Profile
                      </a>
                    </div>
                  )}
                </div>

                {/* Resume */}
                {selectedApp.candidate.resume_url && (
                  <ResumeDownloadButton resumePath={selectedApp.candidate.resume_url} />
                )}

                {/* Position */}
                <div>
                  <Label className="text-muted-foreground text-sm">Position</Label>
                  <p className="font-medium">
                    {selectedApp.vacancy.title} - {selectedApp.vacancy.department}
                  </p>
                </div>

                {/* Cover Letter */}
                {selectedApp.cover_letter && (
                  <div>
                    <Label className="text-muted-foreground text-sm">Cover Letter</Label>
                    <div className="mt-2 p-4 bg-muted/50 rounded-lg">
                      <p className="text-sm whitespace-pre-wrap">
                        {selectedApp.cover_letter}
                      </p>
                    </div>
                  </div>
                )}

                {/* Internal Notes */}
                <div>
                  <Label className="text-muted-foreground text-sm">
                    Internal Notes (not visible to candidate)
                  </Label>
                  <Textarea
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Add notes about this candidate..."
                    className="mt-2 min-h-[100px]"
                  />
                </div>

                <div className="flex justify-end gap-3">
                  <Button variant="outline" onClick={() => setSelectedApp(null)}>
                    Close
                  </Button>
                  <Button onClick={handleSaveNotes} disabled={isSaving}>
                    {isSaving ? (
                      <>
                        <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                        Saving...
                      </>
                    ) : (
                      "Save Notes"
                    )}
                  </Button>
                </div>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Schedule Interview Dialog */}
      {selectedForInterview && (
        <ScheduleInterviewDialog
          open={interviewDialogOpen}
          onOpenChange={setInterviewDialogOpen}
          applicationId={selectedForInterview.id}
          candidateName={selectedForInterview.candidate.full_name}
          candidateEmail={selectedForInterview.candidate.email}
          vacancyTitle={selectedForInterview.vacancy.title}
          onScheduled={() => {
            fetchApplications();
            setSelectedForInterview(null);
          }}
        />
      )}

      {/* Candidate Score Card */}
      {selectedForScoring && (
        <CandidateScoreCard
          open={scoreCardOpen}
          onOpenChange={setScoreCardOpen}
          applicationId={selectedForScoring.id}
          candidateName={selectedForScoring.candidate.full_name}
          existingNotes={selectedForScoring.notes}
          onSave={(newNotes) => {
            setApplications((prev) =>
              prev.map((app) =>
                app.id === selectedForScoring.id ? { ...app, notes: newNotes } : app
              )
            );
            setSelectedForScoring(null);
          }}
        />
      )}
    </div>
  );
}
