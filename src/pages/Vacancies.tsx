import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Header } from "@/components/Header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { VacancyCard } from "@/components/vacancies/VacancyCard";
import { VacancyFilters } from "@/components/vacancies/VacancyFilters";
import { Search, Loader2, Briefcase } from "lucide-react";

type Vacancy = {
  id: string;
  title: string;
  department: string;
  location: string;
  job_type: string;
  salary_range: string | null;
  description: string | null;
  requirements: string[] | null;
  created_at: string;
};

export default function Vacancies() {
  const navigate = useNavigate();
  const [vacancies, setVacancies] = useState<Vacancy[]>([]);
  const [filteredVacancies, setFilteredVacancies] = useState<Vacancy[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedDepartment, setSelectedDepartment] = useState<string>("all");
  const [selectedLocation, setSelectedLocation] = useState<string>("all");
  const [selectedJobType, setSelectedJobType] = useState<string>("all");

  useEffect(() => {
    fetchVacancies();
  }, []);

  useEffect(() => {
    filterVacancies();
  }, [vacancies, searchQuery, selectedDepartment, selectedLocation, selectedJobType]);

  const fetchVacancies = async () => {
    try {
      const { data, error } = await supabase
        .from("vacancies")
        .select("*")
        .eq("status", "open")
        .order("created_at", { ascending: false });

      if (error) throw error;
      setVacancies(data || []);
    } catch (error) {
      console.error("Error fetching vacancies:", error);
    } finally {
      setIsLoading(false);
    }
  };

  const filterVacancies = () => {
    let filtered = [...vacancies];

    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      filtered = filtered.filter(
        (v) =>
          v.title.toLowerCase().includes(query) ||
          v.department.toLowerCase().includes(query) ||
          v.location.toLowerCase().includes(query)
      );
    }

    if (selectedDepartment !== "all") {
      filtered = filtered.filter((v) => v.department === selectedDepartment);
    }

    if (selectedLocation !== "all") {
      filtered = filtered.filter((v) => v.location === selectedLocation);
    }

    if (selectedJobType !== "all") {
      filtered = filtered.filter((v) => v.job_type === selectedJobType);
    }

    setFilteredVacancies(filtered);
  };

  const departments = [...new Set(vacancies.map((v) => v.department))];
  const locations = [...new Set(vacancies.map((v) => v.location))];
  const jobTypes = [...new Set(vacancies.map((v) => v.job_type))];

  return (
    <div className="min-h-screen bg-background">
      <Header />
      
      <main className="container py-8">
        {/* Header Section */}
        <div className="text-center max-w-2xl mx-auto mb-12">
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-primary/10 text-primary text-sm font-medium mb-4">
            <Briefcase className="w-4 h-4" />
            Open Positions
          </div>
          <h1 className="text-3xl md:text-4xl font-bold text-foreground mb-4">
            Find Your Next Opportunity
          </h1>
          <p className="text-muted-foreground">
            Explore our current job openings and find the perfect role for your career.
          </p>
        </div>

        {/* Search and Filters */}
        <div className="bg-card border border-border/50 rounded-2xl p-6 mb-8 shadow-sm">
          <div className="flex flex-col lg:flex-row gap-4">
            {/* Search */}
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                placeholder="Search by title, department, or location..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10"
              />
            </div>

            {/* Filters */}
            <VacancyFilters
              departments={departments}
              locations={locations}
              jobTypes={jobTypes}
              selectedDepartment={selectedDepartment}
              selectedLocation={selectedLocation}
              selectedJobType={selectedJobType}
              onDepartmentChange={setSelectedDepartment}
              onLocationChange={setSelectedLocation}
              onJobTypeChange={setSelectedJobType}
            />
          </div>
        </div>

        {/* Results */}
        {isLoading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="w-8 h-8 animate-spin text-primary" />
          </div>
        ) : filteredVacancies.length === 0 ? (
          <div className="text-center py-12">
            <Briefcase className="w-12 h-12 text-muted-foreground/50 mx-auto mb-4" />
            <h3 className="text-lg font-semibold text-foreground mb-2">
              No vacancies found
            </h3>
            <p className="text-muted-foreground mb-6">
              {vacancies.length === 0
                ? "There are currently no open positions."
                : "Try adjusting your search or filters."}
            </p>
            <Button variant="outline" onClick={() => navigate("/chat?role=applicant")}>
              Chat with RecruitBot
            </Button>
          </div>
        ) : (
          <>
            <p className="text-sm text-muted-foreground mb-4">
              Showing {filteredVacancies.length} of {vacancies.length} positions
            </p>
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredVacancies.map((vacancy) => (
                <VacancyCard
                  key={vacancy.id}
                  vacancy={vacancy}
                  onApply={() => navigate(`/vacancy/${vacancy.id}`)}
                />
              ))}
            </div>
          </>
        )}
      </main>

      {/* Footer */}
      <footer className="border-t border-border/40 py-8 mt-12">
        <div className="container text-center text-sm text-muted-foreground">
          <p>© 2026 Initium Venture Solutions. Built with AI for smarter recruitment.</p>
        </div>
      </footer>
    </div>
  );
}
