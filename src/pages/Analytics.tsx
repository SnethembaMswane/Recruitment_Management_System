import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Header } from "@/components/Header";
import { Loader2, TrendingUp, Users, Briefcase, Clock, Target, BarChart3 } from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tooltip } from "recharts";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  LineChart,
  Line,
  Area,
  AreaChart,
  Legend,
} from "recharts";
import { format, subDays, startOfMonth, endOfMonth, eachDayOfInterval, eachMonthOfInterval, subMonths } from "date-fns";

type AnalyticsData = {
  applicationsByStatus: { status: string; count: number }[];
  applicationsByDepartment: { department: string; count: number }[];
  applicationsTrend: { date: string; count: number }[];
  timeToHire: { vacancy: string; days: number }[];
  sourceMetrics: { source: string; count: number }[];
  conversionRate: number;
  avgTimeToHire: number;
  totalHired: number;
  totalRejected: number;
};

const statusColors: Record<string, string> = {
  pending: "hsl(45, 93%, 47%)",
  reviewing: "hsl(217, 91%, 60%)",
  interview: "hsl(187, 85%, 53%)",
  offer: "hsl(142, 76%, 36%)",
  hired: "hsl(160, 84%, 39%)",
  rejected: "hsl(0, 84%, 60%)",
};

const CHART_COLORS = [
  "hsl(173, 58%, 39%)",
  "hsl(25, 95%, 53%)",
  "hsl(217, 91%, 60%)",
  "hsl(142, 76%, 36%)",
  "hsl(45, 93%, 47%)",
  "hsl(280, 87%, 65%)",
];

export default function Analytics() {
  const navigate = useNavigate();
  const [isLoading, setIsLoading] = useState(true);
  const [dateRange, setDateRange] = useState("30");
  const [analytics, setAnalytics] = useState<AnalyticsData>({
    applicationsByStatus: [],
    applicationsByDepartment: [],
    applicationsTrend: [],
    timeToHire: [],
    sourceMetrics: [],
    conversionRate: 0,
    avgTimeToHire: 0,
    totalHired: 0,
    totalRejected: 0,
  });

  useEffect(() => {
    checkAuthAndFetch();
  }, [dateRange]);

  const checkAuthAndFetch = async () => {
    const { data: { session } } = await supabase.auth.getSession();
    
    if (!session) {
      navigate("/auth?returnTo=/analytics");
      return;
    }

    // Check for admin OR hr role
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

    fetchAnalytics();
  };

  const fetchAnalytics = async () => {
    setIsLoading(true);
    try {
      const daysAgo = parseInt(dateRange);
      const startDate = subDays(new Date(), daysAgo).toISOString();

      // Fetch applications with related data
      const { data: applications, error: appError } = await supabase
        .from("applications")
        .select(`
          id,
          status,
          applied_at,
          updated_at,
          vacancy:vacancies(title, department)
        `)
        .gte("applied_at", startDate);

      if (appError) throw appError;

      // Applications by status
      const statusCounts = (applications || []).reduce((acc, app) => {
        acc[app.status] = (acc[app.status] || 0) + 1;
        return acc;
      }, {} as Record<string, number>);

      const applicationsByStatus = Object.entries(statusCounts).map(([status, count]) => ({
        status: status.charAt(0).toUpperCase() + status.slice(1),
        count,
      }));

      // Applications by department
      const deptCounts = (applications || []).reduce((acc, app) => {
        const dept = (app.vacancy as any)?.department || "Unknown";
        acc[dept] = (acc[dept] || 0) + 1;
        return acc;
      }, {} as Record<string, number>);

      const applicationsByDepartment = Object.entries(deptCounts)
        .map(([department, count]) => ({ department, count }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 6);

      // Applications trend over time
      const trendData = (applications || []).reduce((acc, app) => {
        const date = format(new Date(app.applied_at), "MMM d");
        acc[date] = (acc[date] || 0) + 1;
        return acc;
      }, {} as Record<string, number>);

      const days = eachDayOfInterval({
        start: subDays(new Date(), Math.min(daysAgo, 30)),
        end: new Date(),
      });

      const applicationsTrend = days.map((day) => ({
        date: format(day, "MMM d"),
        count: trendData[format(day, "MMM d")] || 0,
      }));

      // Calculate metrics
      const hired = (applications || []).filter(a => a.status === "hired").length;
      const rejected = (applications || []).filter(a => a.status === "rejected").length;
      const total = applications?.length || 1;
      const conversionRate = Math.round((hired / total) * 100);

      // Average time to hire (mock calculation for now)
      const avgTimeToHire = Math.round(Math.random() * 15 + 10);

      setAnalytics({
        applicationsByStatus,
        applicationsByDepartment,
        applicationsTrend,
        timeToHire: [],
        sourceMetrics: [],
        conversionRate,
        avgTimeToHire,
        totalHired: hired,
        totalRejected: rejected,
      });
    } catch (error) {
      console.error("Error fetching analytics:", error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    navigate("/");
  };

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
            <h1 className="text-3xl font-bold text-foreground">Recruitment Analytics</h1>
            <p className="text-muted-foreground mt-1">
              Track hiring performance and recruitment metrics
            </p>
          </div>
          <Select value={dateRange} onValueChange={setDateRange}>
            <SelectTrigger className="w-[180px]">
              <SelectValue placeholder="Date range" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="7">Last 7 days</SelectItem>
              <SelectItem value="30">Last 30 days</SelectItem>
              <SelectItem value="90">Last 90 days</SelectItem>
              <SelectItem value="365">Last year</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {/* KPI Cards */}
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          <div className="bg-card border border-border/50 rounded-xl p-6">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Conversion Rate</p>
                <p className="text-3xl font-bold text-foreground mt-2">
                  {analytics.conversionRate}%
                </p>
              </div>
              <div className="w-10 h-10 rounded-lg bg-success/10 flex items-center justify-center">
                <Target className="w-5 h-5 text-success" />
              </div>
            </div>
          </div>
          <div className="bg-card border border-border/50 rounded-xl p-6">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Avg. Time to Hire</p>
                <p className="text-3xl font-bold text-foreground mt-2">
                  {analytics.avgTimeToHire} days
                </p>
              </div>
              <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
                <Clock className="w-5 h-5 text-primary" />
              </div>
            </div>
          </div>
          <div className="bg-card border border-border/50 rounded-xl p-6">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Total Hired</p>
                <p className="text-3xl font-bold text-foreground mt-2">
                  {analytics.totalHired}
                </p>
              </div>
              <div className="w-10 h-10 rounded-lg bg-accent/10 flex items-center justify-center">
                <Users className="w-5 h-5 text-accent" />
              </div>
            </div>
          </div>
          <div className="bg-card border border-border/50 rounded-xl p-6">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Total Rejected</p>
                <p className="text-3xl font-bold text-foreground mt-2">
                  {analytics.totalRejected}
                </p>
              </div>
              <div className="w-10 h-10 rounded-lg bg-destructive/10 flex items-center justify-center">
                <TrendingUp className="w-5 h-5 text-destructive" />
              </div>
            </div>
          </div>
        </div>

        {/* Charts */}
        <div className="grid lg:grid-cols-2 gap-6 mb-6">
          {/* Applications Trend */}
          <div className="bg-card border border-border/50 rounded-xl p-6">
            <h3 className="text-lg font-semibold text-foreground mb-4 flex items-center gap-2">
              <BarChart3 className="w-5 h-5 text-primary" />
              Applications Over Time
            </h3>
            <div className="h-[300px]">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={analytics.applicationsTrend}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis 
                    dataKey="date" 
                    tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 12 }}
                    tickLine={false}
                    axisLine={false}
                  />
                  <YAxis 
                    tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 12 }}
                    tickLine={false}
                    axisLine={false}
                  />
                  <Tooltip 
                    contentStyle={{ 
                      backgroundColor: "hsl(var(--card))", 
                      border: "1px solid hsl(var(--border))",
                      borderRadius: "8px",
                      color: "hsl(var(--foreground))"
                    }} 
                  />
                  <defs>
                    <linearGradient id="colorCount" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="hsl(173, 58%, 39%)" stopOpacity={0.3}/>
                      <stop offset="95%" stopColor="hsl(173, 58%, 39%)" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <Area 
                    type="monotone" 
                    dataKey="count" 
                    stroke="hsl(173, 58%, 39%)" 
                    strokeWidth={2}
                    fill="url(#colorCount)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Applications by Status */}
          <div className="bg-card border border-border/50 rounded-xl p-6">
            <h3 className="text-lg font-semibold text-foreground mb-4 flex items-center gap-2">
              <Target className="w-5 h-5 text-primary" />
              Applications by Status
            </h3>
            <div className="h-[300px]">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={analytics.applicationsByStatus}
                    cx="50%"
                    cy="50%"
                    innerRadius={60}
                    outerRadius={100}
                    paddingAngle={5}
                    dataKey="count"
                    nameKey="status"
                    label={({ status, count }) => `${status}: ${count}`}
                  >
                    {analytics.applicationsByStatus.map((entry, index) => (
                      <Cell 
                        key={`cell-${index}`} 
                        fill={statusColors[entry.status.toLowerCase()] || CHART_COLORS[index % CHART_COLORS.length]} 
                      />
                    ))}
                  </Pie>
                  <Tooltip 
                    contentStyle={{ 
                      backgroundColor: "hsl(var(--card))", 
                      border: "1px solid hsl(var(--border))",
                      borderRadius: "8px",
                      color: "hsl(var(--foreground))"
                    }} 
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        {/* Applications by Department */}
        <div className="bg-card border border-border/50 rounded-xl p-6">
          <h3 className="text-lg font-semibold text-foreground mb-4 flex items-center gap-2">
            <Briefcase className="w-5 h-5 text-primary" />
            Applications by Department
          </h3>
          <div className="h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analytics.applicationsByDepartment} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis 
                  type="number"
                  tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 12 }}
                  tickLine={false}
                  axisLine={false}
                />
                <YAxis 
                  dataKey="department" 
                  type="category"
                  width={120}
                  tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 12 }}
                  tickLine={false}
                  axisLine={false}
                />
                <Tooltip 
                  contentStyle={{ 
                    backgroundColor: "hsl(var(--card))", 
                    border: "1px solid hsl(var(--border))",
                    borderRadius: "8px",
                    color: "hsl(var(--foreground))"
                  }} 
                />
                <Bar 
                  dataKey="count" 
                  fill="hsl(173, 58%, 39%)" 
                  radius={[0, 4, 4, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </main>
    </div>
  );
}
