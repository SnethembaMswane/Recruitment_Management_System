import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Progress } from "@/components/ui/progress";
import {
  Users,
  Star,
  Mail,
  Phone,
  Briefcase,
  Download,
  ExternalLink,
  Loader2,
  X,
  TrendingUp,
  Award,
} from "lucide-react";
import { format } from "date-fns";

type Application = {
  id: string;
  status: string;
  applied_at: string;
  cover_letter: string | null;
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
  scores?: {
    technical_skills: number | null;
    communication: number | null;
    experience: number | null;
    cultural_fit: number | null;
    overall_score: number | null;
  };
};

type Vacancy = {
  id: string;
  title: string;
  department: string;
};

export function CandidateComparison() {
  const [isOpen, setIsOpen] = useState(false);
  const [vacancies, setVacancies] = useState<Vacancy[]>([]);
  const [selectedVacancy, setSelectedVacancy] = useState<string>("");
  const [applications, setApplications] = useState<Application[]>([]);
  const [selectedApps, setSelectedApps] = useState<string[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (isOpen) {
      fetchVacancies();
    }
  }, [isOpen]);

  useEffect(() => {
    if (selectedVacancy) {
      fetchApplications();
    }
  }, [selectedVacancy]);

  const fetchVacancies = async () => {
    const { data, error } = await supabase
      .from("vacancies")
      .select("id, title, department")
      .order("created_at", { ascending: false });

    if (!error && data) {
      setVacancies(data);
    }
  };

  const fetchApplications = async () => {
    setIsLoading(true);
    try {
      const { data, error } = await supabase
        .from("applications")
        .select(`
          id,
          status,
          applied_at,
          cover_letter,
          vacancy:vacancies!inner(id, title, department),
          candidate:candidates!inner(id, full_name, email, phone, linkedin_url, resume_url)
        `)
        .eq("vacancy_id", selectedVacancy)
        .order("applied_at", { ascending: false });

      if (error) throw error;

      // Fetch scores for applications
      const appIds = (data || []).map((app: any) => app.id);
      const { data: scoresData } = await supabase
        .from("candidate_scores")
        .select("*")
        .in("application_id", appIds);

      const appsWithScores = (data || []).map((app: any) => {
        const score = scoresData?.find((s) => s.application_id === app.id);
        return {
          ...app,
          vacancy: app.vacancy,
          candidate: app.candidate,
          scores: score
            ? {
                technical_skills: score.technical_skills,
                communication: score.communication,
                experience: score.experience,
                cultural_fit: score.cultural_fit,
                overall_score: score.overall_score,
              }
            : undefined,
        };
      });

      setApplications(appsWithScores);
    } catch (error) {
      console.error("Error fetching applications:", error);
    } finally {
      setIsLoading(false);
    }
  };

  const toggleAppSelection = (appId: string) => {
    setSelectedApps((prev) =>
      prev.includes(appId)
        ? prev.filter((id) => id !== appId)
        : prev.length < 4
        ? [...prev, appId]
        : prev
    );
  };

  const selectedApplications = applications.filter((app) =>
    selectedApps.includes(app.id)
  );

  const getScoreColor = (score: number | null | undefined) => {
    if (!score) return "bg-muted";
    if (score >= 8) return "bg-green-500";
    if (score >= 6) return "bg-yellow-500";
    return "bg-red-500";
  };

  const ScoreBar = ({ label, score }: { label: string; score: number | null | undefined }) => (
    <div className="space-y-1">
      <div className="flex justify-between text-sm">
        <span className="text-muted-foreground">{label}</span>
        <span className="font-medium">{score ?? "N/A"}/10</span>
      </div>
      <Progress value={score ? score * 10 : 0} className="h-2" />
    </div>
  );

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        <Button variant="outline">
          <Users className="w-4 h-4 mr-2" />
          Compare Candidates
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-6xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <TrendingUp className="w-5 h-5 text-primary" />
            Candidate Comparison Tool
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-6 mt-4">
          {/* Vacancy Selection */}
          <div className="flex gap-4 items-end">
            <div className="flex-1">
              <label className="text-sm font-medium text-foreground mb-1.5 block">
                Select Position
              </label>
              <Select value={selectedVacancy} onValueChange={setSelectedVacancy}>
                <SelectTrigger>
                  <SelectValue placeholder="Choose a position to compare candidates" />
                </SelectTrigger>
                <SelectContent>
                  {vacancies.map((vacancy) => (
                    <SelectItem key={vacancy.id} value={vacancy.id}>
                      {vacancy.title} - {vacancy.department}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            {selectedApps.length > 0 && (
              <Button variant="outline" onClick={() => setSelectedApps([])}>
                Clear Selection
              </Button>
            )}
          </div>

          {isLoading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="w-6 h-6 animate-spin text-primary" />
            </div>
          ) : selectedVacancy && applications.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              No applications for this position
            </div>
          ) : (
            <>
              {/* Candidate Selection */}
              {selectedVacancy && selectedApps.length < 4 && (
                <div className="bg-muted/50 rounded-xl p-4">
                  <p className="text-sm font-medium mb-3">
                    Select up to 4 candidates to compare ({selectedApps.length}/4 selected)
                  </p>
                  <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2">
                    {applications
                      .filter((app) => !selectedApps.includes(app.id))
                      .map((app) => (
                        <div
                          key={app.id}
                          onClick={() => toggleAppSelection(app.id)}
                          className="flex items-center gap-3 p-3 bg-card border border-border/50 rounded-lg cursor-pointer hover:border-primary/50 transition-colors"
                        >
                          <Checkbox checked={selectedApps.includes(app.id)} />
                          <div className="flex-1 min-w-0">
                            <p className="font-medium text-foreground truncate">
                              {app.candidate.full_name}
                            </p>
                            <p className="text-sm text-muted-foreground">
                              {app.scores?.overall_score
                                ? `Score: ${app.scores.overall_score}/10`
                                : "Not evaluated"}
                            </p>
                          </div>
                          <Badge variant="outline" className="shrink-0">
                            {app.status}
                          </Badge>
                        </div>
                      ))}
                  </div>
                </div>
              )}

              {/* Comparison Grid */}
              {selectedApplications.length > 0 && (
                <div className="overflow-x-auto">
                  <div
                    className="grid gap-4"
                    style={{
                      gridTemplateColumns: `repeat(${selectedApplications.length}, minmax(280px, 1fr))`,
                    }}
                  >
                    {selectedApplications.map((app) => (
                      <div
                        key={app.id}
                        className="bg-card border border-border/50 rounded-xl overflow-hidden"
                      >
                        {/* Header */}
                        <div className="bg-primary/5 p-4 border-b border-border/50 relative">
                          <Button
                            variant="ghost"
                            size="sm"
                            className="absolute top-2 right-2 h-6 w-6 p-0"
                            onClick={() => toggleAppSelection(app.id)}
                          >
                            <X className="w-4 h-4" />
                          </Button>
                          <div className="flex items-center gap-3 mb-3">
                            <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center">
                              <span className="text-lg font-bold text-primary">
                                {app.candidate.full_name.charAt(0)}
                              </span>
                            </div>
                            <div>
                              <p className="font-semibold text-foreground">
                                {app.candidate.full_name}
                              </p>
                              <p className="text-sm text-muted-foreground">
                                Applied {format(new Date(app.applied_at), "MMM d, yyyy")}
                              </p>
                            </div>
                          </div>
                          {app.scores?.overall_score && (
                            <div className="flex items-center gap-2">
                              <Award className="w-5 h-5 text-primary" />
                              <span className="text-2xl font-bold text-foreground">
                                {app.scores.overall_score}
                              </span>
                              <span className="text-muted-foreground">/10</span>
                            </div>
                          )}
                        </div>

                        {/* Contact Info */}
                        <div className="p-4 border-b border-border/50 space-y-2">
                          <div className="flex items-center gap-2 text-sm">
                            <Mail className="w-4 h-4 text-muted-foreground" />
                            <span className="truncate">{app.candidate.email}</span>
                          </div>
                          {app.candidate.phone && (
                            <div className="flex items-center gap-2 text-sm">
                              <Phone className="w-4 h-4 text-muted-foreground" />
                              <span>{app.candidate.phone}</span>
                            </div>
                          )}
                          <div className="flex gap-2 mt-3">
                            {app.candidate.resume_url && (
                              <Button variant="outline" size="sm" asChild>
                                <a
                                  href={app.candidate.resume_url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                >
                                  <Download className="w-4 h-4 mr-1" />
                                  Resume
                                </a>
                              </Button>
                            )}
                            {app.candidate.linkedin_url && (
                              <Button variant="outline" size="sm" asChild>
                                <a
                                  href={app.candidate.linkedin_url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                >
                                  <ExternalLink className="w-4 h-4 mr-1" />
                                  LinkedIn
                                </a>
                              </Button>
                            )}
                          </div>
                        </div>

                        {/* Scores */}
                        <div className="p-4 space-y-3">
                          <p className="text-sm font-medium text-foreground">Evaluation Scores</p>
                          {app.scores ? (
                            <>
                              <ScoreBar label="Technical Skills" score={app.scores.technical_skills} />
                              <ScoreBar label="Communication" score={app.scores.communication} />
                              <ScoreBar label="Experience" score={app.scores.experience} />
                              <ScoreBar label="Cultural Fit" score={app.scores.cultural_fit} />
                            </>
                          ) : (
                            <p className="text-sm text-muted-foreground italic">
                              Not yet evaluated
                            </p>
                          )}
                        </div>

                        {/* Status */}
                        <div className="p-4 border-t border-border/50">
                          <Badge
                            variant="outline"
                            className={
                              app.status === "hired"
                                ? "bg-green-500/10 text-green-600"
                                : app.status === "interview"
                                ? "bg-blue-500/10 text-blue-600"
                                : "bg-yellow-500/10 text-yellow-600"
                            }
                          >
                            {app.status}
                          </Badge>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {selectedApps.length === 0 && selectedVacancy && (
                <div className="text-center py-8 text-muted-foreground">
                  Select candidates above to start comparing
                </div>
              )}
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
