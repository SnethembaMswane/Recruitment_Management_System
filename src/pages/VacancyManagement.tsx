import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Header } from "@/components/Header";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { CreateVacancyDialog } from "@/components/admin/CreateVacancyDialog";
import { EditVacancyDialog } from "@/components/admin/EditVacancyDialog";
import { DeleteVacancyDialog } from "@/components/admin/DeleteVacancyDialog";
import {
  Search,
  Loader2,
  Briefcase,
  MoreHorizontal,
  Pencil,
  Trash2,
  Eye,
  Users,
} from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { useUserRole } from "@/hooks/useUserRole";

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
  status: "draft" | "open" | "closed" | "filled";
  created_at: string;
  application_count?: number;
};

const statusVariants: Record<string, "default" | "secondary" | "destructive" | "outline"> = {
  open: "default",
  draft: "secondary",
  closed: "destructive",
  filled: "outline",
};

export default function VacancyManagement() {
  const navigate = useNavigate();
  const { user, isAdmin, isHR, isAdminOrHR, isLoading: roleLoading } = useUserRole();
  const [vacancies, setVacancies] = useState<Vacancy[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [editingVacancy, setEditingVacancy] = useState<Vacancy | null>(null);
  const [deletingVacancy, setDeletingVacancy] = useState<Vacancy | null>(null);

  useEffect(() => {
    if (!roleLoading) {
      if (!user) {
        navigate("/auth?returnTo=/manage-vacancies");
      } else if (!isAdminOrHR) {
        navigate("/");
      } else {
        fetchVacancies();
      }
    }
  }, [roleLoading, user, isAdminOrHR, navigate]);

  const fetchVacancies = async () => {
    setIsLoading(true);
    try {
      // Fetch vacancies
      const { data: vacanciesData, error: vacanciesError } = await supabase
        .from("vacancies")
        .select("*")
        .order("created_at", { ascending: false });

      if (vacanciesError) throw vacanciesError;

      // Fetch application counts for each vacancy
      const vacancyIds = vacanciesData?.map(v => v.id) || [];
      
      if (vacancyIds.length > 0) {
        const { data: appCounts } = await supabase
          .from("applications")
          .select("vacancy_id")
          .in("vacancy_id", vacancyIds);

        const countMap = (appCounts || []).reduce((acc, app) => {
          acc[app.vacancy_id] = (acc[app.vacancy_id] || 0) + 1;
          return acc;
        }, {} as Record<string, number>);

        const vacanciesWithCounts = (vacanciesData || []).map(v => ({
          ...v,
          application_count: countMap[v.id] || 0,
        }));

        setVacancies(vacanciesWithCounts);
      } else {
        setVacancies([]);
      }
    } catch (error) {
      console.error("Error fetching vacancies:", error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    navigate("/");
  };

  const filteredVacancies = vacancies.filter(vacancy => {
    const matchesSearch = 
      vacancy.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      vacancy.department.toLowerCase().includes(searchQuery.toLowerCase()) ||
      vacancy.location.toLowerCase().includes(searchQuery.toLowerCase());
    
    const matchesStatus = statusFilter === "all" || vacancy.status === statusFilter;
    
    return matchesSearch && matchesStatus;
  });

  if (roleLoading || isLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  const headerRole = isAdmin ? "admin" : isHR ? "hr" : undefined;

  return (
    <div className="min-h-screen bg-background">
      <Header userRole={headerRole} onLogout={handleLogout} />

      <main className="container py-8">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
          <div>
            <h1 className="text-3xl font-bold text-foreground flex items-center gap-3">
              <Briefcase className="w-8 h-8 text-primary" />
              Manage Vacancies
            </h1>
            <p className="text-muted-foreground mt-1">
              {isAdmin ? "Create, edit, and manage job postings" : "View and update job postings"}
            </p>
          </div>
          {isAdmin && <CreateVacancyDialog onVacancyCreated={fetchVacancies} />}
        </div>

        {/* HR Notice */}
        {isHR && !isAdmin && (
          <div className="bg-blue-500/10 border border-blue-500/20 rounded-xl p-4 mb-6">
            <p className="text-blue-600 text-sm">
              <Users className="w-4 h-4 inline mr-2" />
              As HR, you can view and update vacancies but cannot create or delete them.
            </p>
          </div>
        )}

        {/* Filters */}
        <div className="flex flex-col sm:flex-row gap-4 mb-6">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              placeholder="Search vacancies..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10"
            />
          </div>
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-[150px]">
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Status</SelectItem>
              <SelectItem value="open">Open</SelectItem>
              <SelectItem value="draft">Draft</SelectItem>
              <SelectItem value="closed">Closed</SelectItem>
              <SelectItem value="filled">Filled</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {/* Vacancies Table */}
        <div className="bg-card border border-border/50 rounded-xl overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Position</TableHead>
                <TableHead>Department</TableHead>
                <TableHead>Location</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-center">Applications</TableHead>
                <TableHead>Posted</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredVacancies.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={8} className="text-center py-12">
                    <Briefcase className="w-12 h-12 text-muted-foreground/50 mx-auto mb-4" />
                    <p className="text-muted-foreground">No vacancies found</p>
                  </TableCell>
                </TableRow>
              ) : (
                filteredVacancies.map((vacancy) => (
                  <TableRow key={vacancy.id}>
                    <TableCell className="font-medium">{vacancy.title}</TableCell>
                    <TableCell>{vacancy.department}</TableCell>
                    <TableCell>{vacancy.location}</TableCell>
                    <TableCell>{vacancy.job_type}</TableCell>
                    <TableCell>
                      <Badge variant={statusVariants[vacancy.status]}>
                        {vacancy.status.charAt(0).toUpperCase() + vacancy.status.slice(1)}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-center">
                      <div className="flex items-center justify-center gap-1">
                        <Users className="w-4 h-4 text-muted-foreground" />
                        {vacancy.application_count || 0}
                      </div>
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {formatDistanceToNow(new Date(vacancy.created_at), { addSuffix: true })}
                    </TableCell>
                    <TableCell className="text-right">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon">
                            <MoreHorizontal className="w-4 h-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem
                            onClick={() => navigate(`/vacancy/${vacancy.id}`)}
                          >
                            <Eye className="w-4 h-4 mr-2" />
                            View
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            onClick={() => setEditingVacancy(vacancy)}
                          >
                            <Pencil className="w-4 h-4 mr-2" />
                            Edit
                          </DropdownMenuItem>
                          {isAdmin && (
                            <DropdownMenuItem
                              onClick={() => setDeletingVacancy(vacancy)}
                              className="text-destructive focus:text-destructive"
                            >
                              <Trash2 className="w-4 h-4 mr-2" />
                              Delete
                            </DropdownMenuItem>
                          )}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>

        {/* Stats */}
        <div className="grid sm:grid-cols-4 gap-4 mt-6">
          <div className="bg-card border border-border/50 rounded-xl p-4">
            <p className="text-sm text-muted-foreground">Total</p>
            <p className="text-2xl font-bold text-foreground">{vacancies.length}</p>
          </div>
          <div className="bg-card border border-border/50 rounded-xl p-4">
            <p className="text-sm text-muted-foreground">Open</p>
            <p className="text-2xl font-bold text-primary">
              {vacancies.filter(v => v.status === "open").length}
            </p>
          </div>
          <div className="bg-card border border-border/50 rounded-xl p-4">
            <p className="text-sm text-muted-foreground">Closed</p>
            <p className="text-2xl font-bold text-destructive">
              {vacancies.filter(v => v.status === "closed").length}
            </p>
          </div>
          <div className="bg-card border border-border/50 rounded-xl p-4">
            <p className="text-sm text-muted-foreground">Filled</p>
            <p className="text-2xl font-bold text-green-600">
              {vacancies.filter(v => v.status === "filled").length}
            </p>
          </div>
        </div>
      </main>

      {/* Edit Dialog */}
      <EditVacancyDialog
        vacancy={editingVacancy}
        open={!!editingVacancy}
        onOpenChange={(open) => !open && setEditingVacancy(null)}
        onVacancyUpdated={fetchVacancies}
      />

      {/* Delete Dialog - Only for Admins */}
      {isAdmin && (
        <DeleteVacancyDialog
          vacancyId={deletingVacancy?.id || null}
          vacancyTitle={deletingVacancy?.title || ""}
          open={!!deletingVacancy}
          onOpenChange={(open) => !open && setDeletingVacancy(null)}
          onVacancyDeleted={fetchVacancies}
        />
      )}
    </div>
  );
}
