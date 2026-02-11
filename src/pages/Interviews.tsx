import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Header } from "@/components/Header";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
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
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Loader2,
  Search,
  Calendar,
  Clock,
  Video,
  MapPin,
  Phone,
  User,
  CheckCircle,
  XCircle,
  AlertCircle,
  CalendarDays,
  List,
  RefreshCw,
} from "lucide-react";
import { format, isToday, isTomorrow, isPast, addDays } from "date-fns";
import { toast } from "sonner";
import { InterviewCalendar } from "@/components/interviews/InterviewCalendar";
import { RescheduleInterviewDialog } from "@/components/admin/RescheduleInterviewDialog";

type Interview = {
  id: string;
  scheduled_at: string;
  duration_minutes: number;
  interview_type: string;
  location: string | null;
  meeting_link: string | null;
  status: string;
  interviewer_notes: string | null;
  candidate_notes: string | null;
  application: {
    id: string;
    vacancy: {
      title: string;
      department: string;
    };
    candidate: {
      full_name: string;
      email: string;
      phone: string | null;
    };
  };
};

const statusColors: Record<string, string> = {
  scheduled: "bg-blue-500/10 text-blue-600 border-blue-500/20",
  completed: "bg-green-500/10 text-green-600 border-green-500/20",
  cancelled: "bg-red-500/10 text-red-600 border-red-500/20",
  no_show: "bg-yellow-500/10 text-yellow-600 border-yellow-500/20",
};

const typeIcons: Record<string, React.ReactNode> = {
  video: <Video className="w-4 h-4" />,
  phone: <Phone className="w-4 h-4" />,
  in_person: <MapPin className="w-4 h-4" />,
};

export default function Interviews() {
  const navigate = useNavigate();
  const [interviews, setInterviews] = useState<Interview[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [dateFilter, setDateFilter] = useState("upcoming");
  const [selectedInterview, setSelectedInterview] = useState<Interview | null>(null);
  const [rescheduleInterview, setRescheduleInterview] = useState<Interview | null>(null);
  const [notes, setNotes] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    checkAuthAndFetch();
  }, []);

  const checkAuthAndFetch = async () => {
    const { data: { session } } = await supabase.auth.getSession();
    
    if (!session) {
      navigate("/auth?returnTo=/interviews");
      return;
    }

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

    fetchInterviews();
  };

  const fetchInterviews = async () => {
    try {
      const { data, error } = await supabase
        .from("interviews")
        .select(`
          id,
          scheduled_at,
          duration_minutes,
          interview_type,
          location,
          meeting_link,
          status,
          interviewer_notes,
          candidate_notes,
          application:applications!inner(
            id,
            vacancy:vacancies!inner(title, department),
            candidate:candidates!inner(full_name, email, phone)
          )
        `)
        .order("scheduled_at", { ascending: true });

      if (error) throw error;

      const formattedData = (data || []).map((interview: any) => ({
        ...interview,
        application: {
          id: interview.application.id,
          vacancy: interview.application.vacancy,
          candidate: interview.application.candidate,
        },
      }));

      setInterviews(formattedData);
    } catch (error) {
      console.error("Error fetching interviews:", error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleStatusChange = async (interviewId: string, newStatus: string) => {
    try {
      const { error } = await supabase
        .from("interviews")
        .update({ status: newStatus })
        .eq("id", interviewId);

      if (error) throw error;

      setInterviews((prev) =>
        prev.map((i) =>
          i.id === interviewId ? { ...i, status: newStatus } : i
        )
      );
      toast.success("Interview status updated");
    } catch (error) {
      console.error("Error updating interview:", error);
      toast.error("Failed to update interview");
    }
  };

  const handleSaveNotes = async () => {
    if (!selectedInterview) return;
    setIsSaving(true);

    try {
      const { error } = await supabase
        .from("interviews")
        .update({ interviewer_notes: notes })
        .eq("id", selectedInterview.id);

      if (error) throw error;

      setInterviews((prev) =>
        prev.map((i) =>
          i.id === selectedInterview.id ? { ...i, interviewer_notes: notes } : i
        )
      );
      toast.success("Notes saved");
      setSelectedInterview(null);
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

  const getDateLabel = (date: Date) => {
    if (isToday(date)) return "Today";
    if (isTomorrow(date)) return "Tomorrow";
    return format(date, "EEE, MMM d");
  };

  const filteredInterviews = interviews.filter((interview) => {
    const matchesSearch =
      interview.application.candidate.full_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      interview.application.candidate.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
      interview.application.vacancy.title.toLowerCase().includes(searchQuery.toLowerCase());
    
    const matchesStatus = statusFilter === "all" || interview.status === statusFilter;
    
    const interviewDate = new Date(interview.scheduled_at);
    const now = new Date();
    let matchesDate = true;
    
    if (dateFilter === "upcoming") {
      matchesDate = interviewDate >= now;
    } else if (dateFilter === "today") {
      matchesDate = isToday(interviewDate);
    } else if (dateFilter === "week") {
      matchesDate = interviewDate >= now && interviewDate <= addDays(now, 7);
    } else if (dateFilter === "past") {
      matchesDate = interviewDate < now;
    }
    
    return matchesSearch && matchesStatus && matchesDate;
  });

  // Group interviews by date
  const groupedInterviews = filteredInterviews.reduce((groups, interview) => {
    const date = format(new Date(interview.scheduled_at), "yyyy-MM-dd");
    if (!groups[date]) {
      groups[date] = [];
    }
    groups[date].push(interview);
    return groups;
  }, {} as Record<string, Interview[]>);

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
            <h1 className="text-3xl font-bold text-foreground">Interviews</h1>
            <p className="text-muted-foreground mt-1">
              Manage scheduled interviews and track outcomes
            </p>
          </div>
          <div className="flex gap-2">
            <Badge variant="outline" className="bg-blue-500/10 text-blue-600">
              {filteredInterviews.filter(i => i.status === "scheduled").length} Scheduled
            </Badge>
            <Badge variant="outline" className="bg-green-500/10 text-green-600">
              {filteredInterviews.filter(i => i.status === "completed").length} Completed
            </Badge>
          </div>
        </div>

        <Tabs defaultValue="calendar" className="space-y-6">
          <TabsList>
            <TabsTrigger value="calendar" className="flex items-center gap-2">
              <CalendarDays className="w-4 h-4" />
              Calendar View
            </TabsTrigger>
            <TabsTrigger value="list" className="flex items-center gap-2">
              <List className="w-4 h-4" />
              List View
            </TabsTrigger>
          </TabsList>

          <TabsContent value="calendar">
            <InterviewCalendar interviews={interviews} />
          </TabsContent>

          <TabsContent value="list">

        {/* Filters */}
        <div className="bg-card border border-border/50 rounded-2xl p-4 mb-6">
          <div className="flex flex-col md:flex-row gap-4">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                placeholder="Search by candidate or position..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10"
              />
            </div>
            <Select value={dateFilter} onValueChange={setDateFilter}>
              <SelectTrigger className="w-full md:w-[150px]">
                <SelectValue placeholder="Date range" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="upcoming">Upcoming</SelectItem>
                <SelectItem value="today">Today</SelectItem>
                <SelectItem value="week">This Week</SelectItem>
                <SelectItem value="past">Past</SelectItem>
                <SelectItem value="all">All Time</SelectItem>
              </SelectContent>
            </Select>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-full md:w-[150px]">
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Status</SelectItem>
                <SelectItem value="scheduled">Scheduled</SelectItem>
                <SelectItem value="completed">Completed</SelectItem>
                <SelectItem value="cancelled">Cancelled</SelectItem>
                <SelectItem value="no_show">No Show</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Interviews List */}
        <div className="space-y-6">
          {Object.keys(groupedInterviews).length === 0 ? (
            <div className="bg-card border border-border/50 rounded-2xl p-12 text-center">
              <Calendar className="w-12 h-12 text-muted-foreground/50 mx-auto mb-4" />
              <p className="text-muted-foreground">No interviews found</p>
            </div>
          ) : (
            Object.entries(groupedInterviews).map(([date, dayInterviews]) => (
              <div key={date}>
                <h3 className="text-sm font-semibold text-muted-foreground mb-3 flex items-center gap-2">
                  <Calendar className="w-4 h-4" />
                  {getDateLabel(new Date(date))}
                  <Badge variant="secondary" className="ml-2">
                    {dayInterviews.length} interview{dayInterviews.length > 1 ? "s" : ""}
                  </Badge>
                </h3>
                <div className="space-y-3">
                  {dayInterviews.map((interview) => (
                    <div
                      key={interview.id}
                      className="bg-card border border-border/50 rounded-xl p-4 hover:shadow-md transition-shadow"
                    >
                      <div className="flex flex-col md:flex-row md:items-center gap-4">
                        <div className="flex-1">
                          <div className="flex items-center gap-3 mb-2">
                            <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
                              <User className="w-5 h-5 text-primary" />
                            </div>
                            <div>
                              <p className="font-semibold text-foreground">
                                {interview.application.candidate.full_name}
                              </p>
                              <p className="text-sm text-muted-foreground">
                                {interview.application.vacancy.title} • {interview.application.vacancy.department}
                              </p>
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-4 text-sm">
                          <div className="flex items-center gap-1 text-muted-foreground">
                            <Clock className="w-4 h-4" />
                            {format(new Date(interview.scheduled_at), "h:mm a")}
                          </div>
                          <div className="flex items-center gap-1 text-muted-foreground">
                            {typeIcons[interview.interview_type]}
                            <span className="capitalize">{interview.interview_type.replace("_", " ")}</span>
                          </div>
                          <Badge
                            variant="outline"
                            className={statusColors[interview.status] || ""}
                          >
                            {interview.status}
                          </Badge>
                        </div>

                        <div className="flex items-center gap-2">
                          {interview.meeting_link && (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => window.open(interview.meeting_link!, "_blank")}
                            >
                              <Video className="w-4 h-4 mr-1" />
                              Join
                            </Button>
                          )}
                          <Select
                            value={interview.status}
                            onValueChange={(value) => handleStatusChange(interview.id, value)}
                          >
                            <SelectTrigger className="w-[130px]">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="scheduled">Scheduled</SelectItem>
                              <SelectItem value="completed">
                                <span className="flex items-center gap-1">
                                  <CheckCircle className="w-3 h-3" /> Completed
                                </span>
                              </SelectItem>
                              <SelectItem value="cancelled">
                                <span className="flex items-center gap-1">
                                  <XCircle className="w-3 h-3" /> Cancelled
                                </span>
                              </SelectItem>
                              <SelectItem value="no_show">
                                <span className="flex items-center gap-1">
                                  <AlertCircle className="w-3 h-3" /> No Show
                                </span>
                              </SelectItem>
                            </SelectContent>
                          </Select>
                          {interview.status === "scheduled" && (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => setRescheduleInterview(interview)}
                            >
                              <RefreshCw className="w-4 h-4 mr-1" />
                              Reschedule
                            </Button>
                          )}
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => {
                              setSelectedInterview(interview);
                              setNotes(interview.interviewer_notes || "");
                            }}
                          >
                            Add Notes
                          </Button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))
          )}
        </div>
          </TabsContent>
        </Tabs>
      </main>

      {/* Notes Dialog */}
      <Dialog open={!!selectedInterview} onOpenChange={() => setSelectedInterview(null)}>
        <DialogContent className="max-w-lg">
          {selectedInterview && (
            <>
              <DialogHeader>
                <DialogTitle>Interview Notes</DialogTitle>
              </DialogHeader>
              <div className="space-y-4 mt-4">
                <div>
                  <p className="font-medium">{selectedInterview.application.candidate.full_name}</p>
                  <p className="text-sm text-muted-foreground">
                    {selectedInterview.application.vacancy.title}
                  </p>
                </div>
                <div>
                  <Label className="text-muted-foreground text-sm">Interviewer Notes</Label>
                  <Textarea
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Add your observations, feedback, and recommendations..."
                    className="mt-2 min-h-[150px]"
                  />
                </div>
                <div className="flex justify-end gap-3">
                  <Button variant="outline" onClick={() => setSelectedInterview(null)}>
                    Cancel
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

      {/* Reschedule Dialog */}
      <RescheduleInterviewDialog
        open={!!rescheduleInterview}
        onOpenChange={(open) => !open && setRescheduleInterview(null)}
        interview={rescheduleInterview}
        onRescheduled={() => {
          fetchInterviews();
          setRescheduleInterview(null);
        }}
      />
    </div>
  );
}
