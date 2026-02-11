import { useState, useEffect } from "react";
import { useNavigate, Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Header } from "@/components/Header";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { NotificationPreferences } from "@/components/NotificationPreferences";
import {
  Loader2,
  FileText,
  Calendar,
  Clock,
  MapPin,
  Video,
  Building,
  User,
  Mail,
  Phone,
  ExternalLink,
  Briefcase,
  CheckCircle,
  Circle,
} from "lucide-react";
import { format, parseISO, isAfter } from "date-fns";

type Application = {
  id: string;
  status: string;
  applied_at: string;
  cover_letter: string | null;
  vacancy: {
    id: string;
    title: string;
    department: string;
    location: string;
    job_type: string;
  };
};

type Interview = {
  id: string;
  scheduled_at: string;
  duration_minutes: number;
  interview_type: string;
  location: string | null;
  meeting_link: string | null;
  status: string;
  candidate_notes: string | null;
  application: {
    vacancy: {
      title: string;
      department: string;
    };
  };
};

type Candidate = {
  id: string;
  full_name: string;
  email: string;
  phone: string | null;
  linkedin_url: string | null;
  resume_url: string | null;
};

type ApplicationEvent = {
  id: string;
  event_type: string;
  description: string | null;
  created_at: string;
};

const statusColors: Record<string, string> = {
  pending: "bg-yellow-500/10 text-yellow-600 border-yellow-500/20",
  reviewing: "bg-blue-500/10 text-blue-600 border-blue-500/20",
  interview: "bg-cyan-500/10 text-cyan-600 border-cyan-500/20",
  offer: "bg-green-500/10 text-green-600 border-green-500/20",
  rejected: "bg-red-500/10 text-red-600 border-red-500/20",
  hired: "bg-emerald-500/10 text-emerald-600 border-emerald-500/20",
};

const statusOrder = ["pending", "reviewing", "interview", "offer", "hired"];

export default function CandidatePortal() {
  const navigate = useNavigate();
  const [isLoading, setIsLoading] = useState(true);
  const [candidate, setCandidate] = useState<Candidate | null>(null);
  const [applications, setApplications] = useState<Application[]>([]);
  const [interviews, setInterviews] = useState<Interview[]>([]);
  const [selectedAppId, setSelectedAppId] = useState<string | null>(null);
  const [events, setEvents] = useState<ApplicationEvent[]>([]);

  useEffect(() => {
    checkAuthAndFetch();
  }, []);

  const checkAuthAndFetch = async () => {
    const { data: { session } } = await supabase.auth.getSession();
    
    if (!session) {
      navigate("/auth?role=candidate&returnTo=/portal");
      return;
    }

    // Get candidate profile
    const { data: candidateData, error: candidateError } = await supabase
      .from("candidates")
      .select("*")
      .eq("user_id", session.user.id)
      .maybeSingle();

    if (candidateError) {
      console.error("Error fetching candidate:", candidateError);
    }

    if (!candidateData) {
      // Create candidate profile if doesn't exist
      const { data: newCandidate, error: createError } = await supabase
        .from("candidates")
        .insert({
          user_id: session.user.id,
          email: session.user.email || "",
          full_name: session.user.user_metadata?.full_name || "New Candidate",
        })
        .select()
        .single();

      if (createError) {
        console.error("Error creating candidate:", createError);
        setIsLoading(false);
        return;
      }
      setCandidate(newCandidate);
    } else {
      setCandidate(candidateData);
    }

    // Fetch applications
    const { data: apps } = await supabase
      .from("applications")
      .select(`
        id, status, applied_at, cover_letter,
        vacancy:vacancies!inner(id, title, department, location, job_type)
      `)
      .eq("candidate_id", candidateData?.id || "")
      .order("applied_at", { ascending: false });

    setApplications((apps || []) as unknown as Application[]);

    // Fetch interviews
    const { data: interviewData } = await supabase
      .from("interviews")
      .select(`
        id, scheduled_at, duration_minutes, interview_type, location, meeting_link, status, candidate_notes,
        application:applications!inner(
          vacancy:vacancies!inner(title, department)
        )
      `)
      .order("scheduled_at", { ascending: true });

    setInterviews((interviewData || []) as unknown as Interview[]);
    setIsLoading(false);
  };

  const fetchEvents = async (applicationId: string) => {
    const { data } = await supabase
      .from("application_events")
      .select("*")
      .eq("application_id", applicationId)
      .order("created_at", { ascending: false });

    setEvents((data || []) as ApplicationEvent[]);
    setSelectedAppId(applicationId);
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    navigate("/");
  };

  const upcomingInterviews = interviews.filter(
    (i) => i.status === "scheduled" && isAfter(parseISO(i.scheduled_at), new Date())
  );

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <Header userRole="applicant" onLogout={handleLogout} />

      <main className="container py-8">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-foreground">Candidate Portal</h1>
          <p className="text-muted-foreground mt-1">
            Track your applications and upcoming interviews
          </p>
        </div>

        <div className="grid lg:grid-cols-3 gap-6">
          {/* Left Column - Profile & Quick Stats */}
          <div className="space-y-6">
            {/* Profile Card */}
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle className="flex items-center gap-2">
                  <User className="w-5 h-5" />
                  Your Profile
                </CardTitle>
                <Link to="/settings">
                  <Button variant="ghost" size="sm">Edit</Button>
                </Link>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex items-center gap-2 text-sm">
                  <User className="w-4 h-4 text-muted-foreground" />
                  <span className="font-medium">{candidate?.full_name}</span>
                </div>
                <div className="flex items-center gap-2 text-sm">
                  <Mail className="w-4 h-4 text-muted-foreground" />
                  <span>{candidate?.email}</span>
                </div>
                {candidate?.phone && (
                  <div className="flex items-center gap-2 text-sm">
                    <Phone className="w-4 h-4 text-muted-foreground" />
                    <span>{candidate.phone}</span>
                  </div>
                )}
                {candidate?.linkedin_url && (
                  <a
                    href={candidate.linkedin_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-2 text-sm text-primary hover:underline"
                  >
                    <ExternalLink className="w-4 h-4" />
                    LinkedIn Profile
                  </a>
                )}
                {candidate?.resume_url && (
                  <a
                    href={candidate.resume_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-2 text-sm text-primary hover:underline"
                  >
                    <FileText className="w-4 h-4" />
                    View Resume
                  </a>
                )}
              </CardContent>
            </Card>

            {/* Quick Stats */}
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Application Summary</CardTitle>
              </CardHeader>
              <CardContent className="grid grid-cols-2 gap-4">
                <div className="text-center p-3 bg-muted/50 rounded-lg">
                  <p className="text-2xl font-bold text-primary">{applications.length}</p>
                  <p className="text-xs text-muted-foreground">Total Applications</p>
                </div>
                <div className="text-center p-3 bg-muted/50 rounded-lg">
                  <p className="text-2xl font-bold text-cyan-600">{upcomingInterviews.length}</p>
                  <p className="text-xs text-muted-foreground">Upcoming Interviews</p>
                </div>
              </CardContent>
            </Card>

            {/* Upcoming Interviews */}
            {upcomingInterviews.length > 0 && (
              <Card className="border-cyan-500/30 bg-cyan-500/5">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-cyan-600">
                    <Calendar className="w-5 h-5" />
                    Upcoming Interviews
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  {upcomingInterviews.map((interview) => (
                    <div
                      key={interview.id}
                      className="p-3 bg-background rounded-lg border"
                    >
                      <p className="font-medium text-sm">
                        {interview.application.vacancy.title}
                      </p>
                      <div className="flex items-center gap-2 text-xs text-muted-foreground mt-1">
                        <Calendar className="w-3 h-3" />
                        {format(parseISO(interview.scheduled_at), "MMM d, yyyy")}
                        <Clock className="w-3 h-3 ml-2" />
                        {format(parseISO(interview.scheduled_at), "h:mm a")}
                      </div>
                      <div className="flex items-center gap-2 text-xs text-muted-foreground mt-1">
                        {interview.interview_type === "video" ? (
                          <Video className="w-3 h-3" />
                        ) : (
                          <MapPin className="w-3 h-3" />
                        )}
                        {interview.interview_type === "video"
                          ? "Video Call"
                          : interview.location || "On-site"}
                      </div>
                      {interview.meeting_link && (
                        <a
                          href={interview.meeting_link}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-xs text-primary hover:underline mt-2"
                        >
                          <Video className="w-3 h-3" />
                          Join Meeting
                        </a>
                      )}
                    </div>
                  ))}
                </CardContent>
              </Card>
            )}

            <Link to="/vacancies">
              <Button className="w-full">
                <Briefcase className="w-4 h-4 mr-2" />
                Browse Open Positions
              </Button>
            </Link>

            {/* Notification Preferences */}
            <NotificationPreferences />
          </div>

          {/* Right Column - Applications */}
          <div className="lg:col-span-2">
            <Card>
              <CardHeader>
                <CardTitle>Your Applications</CardTitle>
              </CardHeader>
              <CardContent>
                {applications.length === 0 ? (
                  <div className="text-center py-12">
                    <FileText className="w-12 h-12 text-muted-foreground/50 mx-auto mb-4" />
                    <h3 className="font-medium text-foreground mb-2">
                      No applications yet
                    </h3>
                    <p className="text-muted-foreground text-sm mb-4">
                      Start by browsing our open positions and applying
                    </p>
                    <Link to="/vacancies">
                      <Button>Browse Jobs</Button>
                    </Link>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {applications.map((app) => (
                      <div
                        key={app.id}
                        className={`p-4 border rounded-xl transition-colors cursor-pointer ${
                          selectedAppId === app.id
                            ? "border-primary bg-primary/5"
                            : "hover:border-primary/50"
                        }`}
                        onClick={() => fetchEvents(app.id)}
                      >
                        <div className="flex items-start justify-between gap-4">
                          <div className="flex-1">
                            <h3 className="font-semibold text-foreground">
                              {app.vacancy.title}
                            </h3>
                            <div className="flex flex-wrap items-center gap-3 text-sm text-muted-foreground mt-1">
                              <span className="flex items-center gap-1">
                                <Building className="w-3 h-3" />
                                {app.vacancy.department}
                              </span>
                              <span className="flex items-center gap-1">
                                <MapPin className="w-3 h-3" />
                                {app.vacancy.location}
                              </span>
                            </div>
                            <p className="text-xs text-muted-foreground mt-2">
                              Applied on {format(parseISO(app.applied_at), "MMMM d, yyyy")}
                            </p>
                          </div>
                          <Badge
                            variant="outline"
                            className={statusColors[app.status] || ""}
                          >
                            {app.status}
                          </Badge>
                        </div>

                        {/* Progress Bar */}
                        <div className="mt-4">
                          <div className="flex items-center justify-between">
                            {statusOrder.map((status, index) => {
                              const currentIndex = statusOrder.indexOf(app.status);
                              const isCompleted = index <= currentIndex;
                              const isCurrent = status === app.status;
                              const isRejected = app.status === "rejected";

                              return (
                                <div
                                  key={status}
                                  className="flex flex-col items-center flex-1"
                                >
                                  <div
                                    className={`w-6 h-6 rounded-full flex items-center justify-center ${
                                      isRejected && status !== "pending"
                                        ? "bg-muted text-muted-foreground"
                                        : isCompleted
                                        ? "bg-primary text-primary-foreground"
                                        : "bg-muted text-muted-foreground"
                                    }`}
                                  >
                                    {isCompleted && !isRejected ? (
                                      <CheckCircle className="w-4 h-4" />
                                    ) : (
                                      <Circle className="w-4 h-4" />
                                    )}
                                  </div>
                                  <span
                                    className={`text-[10px] mt-1 capitalize ${
                                      isCurrent
                                        ? "text-primary font-medium"
                                        : "text-muted-foreground"
                                    }`}
                                  >
                                    {status}
                                  </span>
                                </div>
                              );
                            })}
                          </div>
                        </div>

                        {/* Timeline (shown when selected) */}
                        {selectedAppId === app.id && events.length > 0 && (
                          <div className="mt-4 pt-4 border-t">
                            <h4 className="text-sm font-medium mb-3">
                              Activity Timeline
                            </h4>
                            <div className="space-y-2">
                              {events.map((event) => (
                                <div
                                  key={event.id}
                                  className="flex items-start gap-3 text-sm"
                                >
                                  <div className="w-2 h-2 rounded-full bg-primary mt-1.5" />
                                  <div>
                                    <p className="text-foreground">
                                      {event.description || event.event_type}
                                    </p>
                                    <p className="text-xs text-muted-foreground">
                                      {format(
                                        parseISO(event.created_at),
                                        "MMM d, yyyy 'at' h:mm a"
                                      )}
                                    </p>
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      </main>
    </div>
  );
}
