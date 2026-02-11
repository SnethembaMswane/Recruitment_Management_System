import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Users, Briefcase, FileText, TrendingUp } from "lucide-react";

type Stats = {
  totalVacancies: number;
  openVacancies: number;
  totalApplications: number;
  totalCandidates: number;
};

export function StatsCards() {
  const [stats, setStats] = useState<Stats>({
    totalVacancies: 0,
    openVacancies: 0,
    totalApplications: 0,
    totalCandidates: 0,
  });
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    fetchStats();
  }, []);

  const fetchStats = async () => {
    try {
      const [
        { count: totalVacancies },
        { count: openVacancies },
        { count: totalApplications },
        { count: totalCandidates },
      ] = await Promise.all([
        supabase.from("vacancies").select("*", { count: "exact", head: true }),
        supabase.from("vacancies").select("*", { count: "exact", head: true }).eq("status", "open"),
        supabase.from("applications").select("*", { count: "exact", head: true }),
        supabase.from("candidates").select("*", { count: "exact", head: true }),
      ]);

      setStats({
        totalVacancies: totalVacancies || 0,
        openVacancies: openVacancies || 0,
        totalApplications: totalApplications || 0,
        totalCandidates: totalCandidates || 0,
      });
    } catch (error) {
      console.error("Error fetching stats:", error);
    } finally {
      setIsLoading(false);
    }
  };

  const cards = [
    {
      title: "Open Vacancies",
      value: stats.openVacancies,
      total: stats.totalVacancies,
      icon: Briefcase,
      color: "text-primary",
      bgColor: "bg-primary/10",
    },
    {
      title: "Total Applications",
      value: stats.totalApplications,
      icon: FileText,
      color: "text-accent",
      bgColor: "bg-accent/10",
    },
    {
      title: "Candidates",
      value: stats.totalCandidates,
      icon: Users,
      color: "text-success",
      bgColor: "bg-success/10",
    },
    {
      title: "Conversion Rate",
      value: stats.totalApplications > 0 
        ? Math.round((stats.totalCandidates / stats.totalApplications) * 100) 
        : 0,
      suffix: "%",
      icon: TrendingUp,
      color: "text-warning",
      bgColor: "bg-warning/10",
    },
  ];

  return (
    <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {cards.map((card, index) => (
        <div
          key={index}
          className="bg-card border border-border/50 rounded-xl p-6 hover:shadow-md transition-shadow"
        >
          <div className="flex items-start justify-between">
            <div>
              <p className="text-sm text-muted-foreground">{card.title}</p>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-3xl font-bold text-foreground">
                  {isLoading ? "-" : card.value}
                  {card.suffix}
                </span>
                {card.total !== undefined && (
                  <span className="text-sm text-muted-foreground">
                    / {card.total}
                  </span>
                )}
              </div>
            </div>
            <div className={`w-10 h-10 rounded-lg ${card.bgColor} flex items-center justify-center`}>
              <card.icon className={`w-5 h-5 ${card.color}`} />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
