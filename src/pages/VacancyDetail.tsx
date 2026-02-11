import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Header } from "@/components/Header";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ApplyDialog } from "@/components/vacancies/ApplyDialog";
import {
  Briefcase,
  MapPin,
  Clock,
  DollarSign,
  Building2,
  ArrowLeft,
  Loader2,
  CheckCircle2,
} from "lucide-react";
import { format } from "date-fns";

type Vacancy = {
  id: string;
  title: string;
  department: string;
  location: string;
  job_type: string;
  salary_range: string | null;
  description: string | null;
  requirements: string[] | null;
  responsibilities: string[] | null;
  created_at: string;
  status: string;
};

export default function VacancyDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [vacancy, setVacancy] = useState<Vacancy | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [showApplyDialog, setShowApplyDialog] = useState(false);

  useEffect(() => {
    if (id) fetchVacancy();
  }, [id]);

  const fetchVacancy = async () => {
    try {
      const { data, error } = await supabase
        .from("vacancies")
        .select("*")
        .eq("id", id)
        .maybeSingle();

      if (error) throw error;
      setVacancy(data);
    } catch (error) {
      console.error("Error fetching vacancy:", error);
    } finally {
      setIsLoading(false);
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!vacancy) {
    return (
      <div className="min-h-screen bg-background">
        <Header />
        <main className="container py-12 text-center">
          <h1 className="text-2xl font-bold text-foreground mb-4">Vacancy Not Found</h1>
          <p className="text-muted-foreground mb-6">
            This position may have been filled or removed.
          </p>
          <Button onClick={() => navigate("/vacancies")}>Browse Open Positions</Button>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <Header />

      <main className="container py-8">
        {/* Back Button */}
        <Button
          variant="ghost"
          className="mb-6 gap-2"
          onClick={() => navigate("/vacancies")}
        >
          <ArrowLeft className="w-4 h-4" />
          Back to all positions
        </Button>

        <div className="grid lg:grid-cols-3 gap-8">
          {/* Main Content */}
          <div className="lg:col-span-2 space-y-8">
            {/* Header */}
            <div>
              <div className="flex items-start justify-between gap-4 mb-4">
                <div>
                  <Badge variant="secondary" className="mb-3">
                    {vacancy.department}
                  </Badge>
                  <h1 className="text-3xl font-bold text-foreground">
                    {vacancy.title}
                  </h1>
                </div>
              </div>

              <div className="flex flex-wrap gap-4 text-muted-foreground">
                <span className="flex items-center gap-2">
                  <MapPin className="w-4 h-4" />
                  {vacancy.location}
                </span>
                <span className="flex items-center gap-2">
                  <Clock className="w-4 h-4" />
                  {vacancy.job_type}
                </span>
                {vacancy.salary_range && (
                  <span className="flex items-center gap-2">
                    <DollarSign className="w-4 h-4" />
                    {vacancy.salary_range}
                  </span>
                )}
              </div>
            </div>

            {/* Description */}
            {vacancy.description && (
              <div className="bg-card border border-border/50 rounded-2xl p-6">
                <h2 className="text-lg font-semibold text-foreground mb-4">
                  About the Role
                </h2>
                <p className="text-muted-foreground leading-relaxed whitespace-pre-wrap">
                  {vacancy.description}
                </p>
              </div>
            )}

            {/* Requirements */}
            {vacancy.requirements && vacancy.requirements.length > 0 && (
              <div className="bg-card border border-border/50 rounded-2xl p-6">
                <h2 className="text-lg font-semibold text-foreground mb-4">
                  Requirements
                </h2>
                <ul className="space-y-3">
                  {vacancy.requirements.map((req, index) => (
                    <li key={index} className="flex items-start gap-3">
                      <CheckCircle2 className="w-5 h-5 text-primary mt-0.5 flex-shrink-0" />
                      <span className="text-muted-foreground">{req}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Responsibilities */}
            {vacancy.responsibilities && vacancy.responsibilities.length > 0 && (
              <div className="bg-card border border-border/50 rounded-2xl p-6">
                <h2 className="text-lg font-semibold text-foreground mb-4">
                  Responsibilities
                </h2>
                <ul className="space-y-3">
                  {vacancy.responsibilities.map((resp, index) => (
                    <li key={index} className="flex items-start gap-3">
                      <CheckCircle2 className="w-5 h-5 text-primary mt-0.5 flex-shrink-0" />
                      <span className="text-muted-foreground">{resp}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          {/* Sidebar */}
          <div className="lg:col-span-1">
            <div className="bg-card border border-border/50 rounded-2xl p-6 sticky top-24">
              <h3 className="font-semibold text-foreground mb-4">
                Interested in this role?
              </h3>
              <p className="text-sm text-muted-foreground mb-6">
                Submit your application and our HR team will review your profile.
              </p>

              <Button
                className="w-full mb-4"
                size="lg"
                onClick={() => setShowApplyDialog(true)}
              >
                Apply Now
              </Button>

              <Button
                variant="outline"
                className="w-full"
                onClick={() => navigate("/chat?role=applicant")}
              >
                Ask RecruitBot
              </Button>

              <div className="mt-6 pt-6 border-t border-border/50">
                <div className="space-y-3 text-sm">
                  <div className="flex items-center gap-2 text-muted-foreground">
                    <Building2 className="w-4 h-4" />
                    <span>{vacancy.department}</span>
                  </div>
                  <div className="flex items-center gap-2 text-muted-foreground">
                    <Briefcase className="w-4 h-4" />
                    <span>Posted {format(new Date(vacancy.created_at), "MMM d, yyyy")}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>

      <ApplyDialog
        open={showApplyDialog}
        onOpenChange={setShowApplyDialog}
        vacancyId={vacancy.id}
        vacancyTitle={vacancy.title}
      />
    </div>
  );
}
