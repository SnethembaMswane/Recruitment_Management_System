import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Badge } from "@/components/ui/badge";
import { formatDistanceToNow } from "date-fns";

type Application = {
  id: string;
  status: string;
  applied_at: string;
  candidates: {
    full_name: string;
    email: string;
  } | null;
  vacancies: {
    title: string;
    department: string;
  } | null;
};

const statusColors: Record<string, string> = {
  pending: "bg-muted-foreground/20 text-muted-foreground",
  reviewing: "bg-primary/20 text-primary",
  interview: "bg-accent/20 text-accent",
  offer: "bg-warning/20 text-warning",
  hired: "bg-success/20 text-success",
  rejected: "bg-destructive/20 text-destructive",
};

export function RecentApplications() {
  const [applications, setApplications] = useState<Application[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    fetchApplications();
  }, []);

  const fetchApplications = async () => {
    try {
      const { data, error } = await supabase
        .from("applications")
        .select(`
          id,
          status,
          applied_at,
          candidates (
            full_name,
            email
          ),
          vacancies (
            title,
            department
          )
        `)
        .order("applied_at", { ascending: false })
        .limit(5);

      if (error) throw error;
      setApplications(data || []);
    } catch (error) {
      console.error("Error fetching applications:", error);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="bg-card border border-border/50 rounded-xl p-6">
      <div className="flex items-center justify-between mb-6">
        <h3 className="text-lg font-semibold text-foreground">
          Recent Applications
        </h3>
      </div>

      {isLoading ? (
        <div className="h-40 flex items-center justify-center text-muted-foreground">
          Loading...
        </div>
      ) : applications.length === 0 ? (
        <div className="h-40 flex items-center justify-center text-muted-foreground">
          No applications yet
        </div>
      ) : (
        <div className="space-y-4">
          {applications.map((app) => (
            <div
              key={app.id}
              className="flex items-center justify-between p-4 rounded-lg bg-muted/30 hover:bg-muted/50 transition-colors"
            >
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <p className="font-medium text-foreground truncate">
                    {app.candidates?.full_name || "Unknown"}
                  </p>
                  <Badge className={statusColors[app.status]} variant="secondary">
                    {app.status}
                  </Badge>
                </div>
                <p className="text-sm text-muted-foreground truncate mt-1">
                  Applied for {app.vacancies?.title || "Unknown Position"} •{" "}
                  {app.vacancies?.department}
                </p>
              </div>
              <div className="text-right ml-4">
                <p className="text-sm text-muted-foreground">
                  {formatDistanceToNow(new Date(app.applied_at), { addSuffix: true })}
                </p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
