import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

type PipelineData = {
  pending: number;
  reviewing: number;
  interview: number;
  offer: number;
  hired: number;
  rejected: number;
};

const stages = [
  { key: "pending", label: "Pending", color: "bg-muted-foreground" },
  { key: "reviewing", label: "Reviewing", color: "bg-primary" },
  { key: "interview", label: "Interview", color: "bg-accent" },
  { key: "offer", label: "Offer", color: "bg-warning" },
  { key: "hired", label: "Hired", color: "bg-success" },
  { key: "rejected", label: "Rejected", color: "bg-destructive" },
] as const;

export function PipelineOverview() {
  const [data, setData] = useState<PipelineData>({
    pending: 0,
    reviewing: 0,
    interview: 0,
    offer: 0,
    hired: 0,
    rejected: 0,
  });
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    fetchPipelineData();
  }, []);

  const fetchPipelineData = async () => {
    try {
      const { data: applications, error } = await supabase
        .from("applications")
        .select("status");

      if (error) throw error;

      const counts: PipelineData = {
        pending: 0,
        reviewing: 0,
        interview: 0,
        offer: 0,
        hired: 0,
        rejected: 0,
      };

      applications?.forEach((app) => {
        if (app.status in counts) {
          counts[app.status as keyof PipelineData]++;
        }
      });

      setData(counts);
    } catch (error) {
      console.error("Error fetching pipeline data:", error);
    } finally {
      setIsLoading(false);
    }
  };

  const total = Object.values(data).reduce((sum, val) => sum + val, 0);

  return (
    <div className="bg-card border border-border/50 rounded-xl p-6">
      <h3 className="text-lg font-semibold text-foreground mb-6">
        Recruitment Pipeline
      </h3>

      {isLoading ? (
        <div className="h-40 flex items-center justify-center text-muted-foreground">
          Loading...
        </div>
      ) : total === 0 ? (
        <div className="h-40 flex items-center justify-center text-muted-foreground">
          No applications yet
        </div>
      ) : (
        <div className="space-y-6">
          {/* Visual Pipeline */}
          <div className="flex h-4 rounded-full overflow-hidden bg-muted">
            {stages.map((stage) => {
              const value = data[stage.key];
              const percentage = (value / total) * 100;
              if (percentage === 0) return null;
              
              return (
                <div
                  key={stage.key}
                  className={`${stage.color} transition-all duration-500`}
                  style={{ width: `${percentage}%` }}
                  title={`${stage.label}: ${value}`}
                />
              );
            })}
          </div>

          {/* Legend */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
            {stages.map((stage) => (
              <div key={stage.key} className="flex items-center gap-3">
                <div className={`w-3 h-3 rounded-full ${stage.color}`} />
                <div>
                  <p className="text-sm font-medium text-foreground">
                    {data[stage.key]}
                  </p>
                  <p className="text-xs text-muted-foreground">{stage.label}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
