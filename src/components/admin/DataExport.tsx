import { useState } from "react";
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
import { Label } from "@/components/ui/label";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  Download,
  FileSpreadsheet,
  FileText,
  Calendar as CalendarIcon,
  Loader2,
  CheckCircle,
  Users,
  Briefcase,
  BarChart3,
} from "lucide-react";
import { format, subDays } from "date-fns";
import { toast } from "sonner";

type ExportType = "applications" | "candidates" | "vacancies" | "analytics";
type ExportFormat = "csv" | "json";

const EXPORT_OPTIONS = [
  {
    type: "applications" as ExportType,
    label: "Applications",
    description: "Export all application data with candidate info",
    icon: FileText,
  },
  {
    type: "candidates" as ExportType,
    label: "Candidates",
    description: "Export candidate profiles and contact info",
    icon: Users,
  },
  {
    type: "vacancies" as ExportType,
    label: "Vacancies",
    description: "Export job postings and their details",
    icon: Briefcase,
  },
  {
    type: "analytics" as ExportType,
    label: "Analytics Report",
    description: "Export recruitment metrics and statistics",
    icon: BarChart3,
  },
];

export function DataExport() {
  const [isOpen, setIsOpen] = useState(false);
  const [exportType, setExportType] = useState<ExportType>("applications");
  const [exportFormat, setExportFormat] = useState<ExportFormat>("csv");
  const [dateRange, setDateRange] = useState<{ from: Date; to: Date }>({
    from: subDays(new Date(), 30),
    to: new Date(),
  });
  const [isExporting, setIsExporting] = useState(false);
  const [includeOptions, setIncludeOptions] = useState({
    personal_info: true,
    contact_info: true,
    application_details: true,
    interview_history: true,
    notes: false,
  });

  const downloadFile = (content: string, filename: string, type: string) => {
    const blob = new Blob([content], { type });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const convertToCSV = (data: any[], headers: string[]) => {
    const csvRows = [];
    csvRows.push(headers.join(","));

    for (const row of data) {
      const values = headers.map((header) => {
        const value = row[header];
        if (value === null || value === undefined) return "";
        const stringValue = String(value);
        // Escape quotes and wrap in quotes if contains comma or quote
        if (stringValue.includes(",") || stringValue.includes('"') || stringValue.includes("\n")) {
          return `"${stringValue.replace(/"/g, '""')}"`;
        }
        return stringValue;
      });
      csvRows.push(values.join(","));
    }

    return csvRows.join("\n");
  };

  const handleExport = async () => {
    setIsExporting(true);
    try {
      let data: any[] = [];
      let headers: string[] = [];
      let filename = "";

      const dateFrom = dateRange.from.toISOString();
      const dateTo = dateRange.to.toISOString();

      switch (exportType) {
        case "applications": {
          const { data: apps, error } = await supabase
            .from("applications")
            .select(`
              id,
              status,
              cover_letter,
              notes,
              applied_at,
              updated_at,
              vacancy:vacancies(title, department, location),
              candidate:candidates(full_name, email, phone, linkedin_url)
            `)
            .gte("applied_at", dateFrom)
            .lte("applied_at", dateTo)
            .order("applied_at", { ascending: false });

          if (error) throw error;

          data = (apps || []).map((app: any) => ({
            application_id: app.id,
            candidate_name: app.candidate?.full_name || "",
            candidate_email: includeOptions.contact_info ? app.candidate?.email || "" : "[REDACTED]",
            candidate_phone: includeOptions.contact_info ? app.candidate?.phone || "" : "[REDACTED]",
            linkedin_url: app.candidate?.linkedin_url || "",
            position: app.vacancy?.title || "",
            department: app.vacancy?.department || "",
            location: app.vacancy?.location || "",
            status: app.status,
            applied_at: format(new Date(app.applied_at), "yyyy-MM-dd HH:mm"),
            updated_at: format(new Date(app.updated_at), "yyyy-MM-dd HH:mm"),
            cover_letter: includeOptions.application_details ? (app.cover_letter || "").substring(0, 200) : "",
            notes: includeOptions.notes ? app.notes || "" : "",
          }));

          headers = [
            "application_id",
            "candidate_name",
            "candidate_email",
            "candidate_phone",
            "linkedin_url",
            "position",
            "department",
            "location",
            "status",
            "applied_at",
            "updated_at",
            "cover_letter",
            "notes",
          ];
          filename = `applications_${format(new Date(), "yyyy-MM-dd")}`;
          break;
        }

        case "candidates": {
          const { data: candidates, error } = await supabase
            .from("candidates")
            .select("*")
            .gte("created_at", dateFrom)
            .lte("created_at", dateTo)
            .order("created_at", { ascending: false });

          if (error) throw error;

          data = (candidates || []).map((c) => ({
            candidate_id: c.id,
            full_name: c.full_name,
            email: includeOptions.contact_info ? c.email : "[REDACTED]",
            phone: includeOptions.contact_info ? c.phone || "" : "[REDACTED]",
            linkedin_url: c.linkedin_url || "",
            resume_url: c.resume_url || "",
            created_at: format(new Date(c.created_at), "yyyy-MM-dd HH:mm"),
          }));

          headers = ["candidate_id", "full_name", "email", "phone", "linkedin_url", "resume_url", "created_at"];
          filename = `candidates_${format(new Date(), "yyyy-MM-dd")}`;
          break;
        }

        case "vacancies": {
          const { data: vacancies, error } = await supabase
            .from("vacancies")
            .select("*")
            .gte("created_at", dateFrom)
            .lte("created_at", dateTo)
            .order("created_at", { ascending: false });

          if (error) throw error;

          data = (vacancies || []).map((v) => ({
            vacancy_id: v.id,
            title: v.title,
            department: v.department,
            location: v.location,
            job_type: v.job_type,
            salary_range: v.salary_range || "",
            status: v.status,
            created_at: format(new Date(v.created_at), "yyyy-MM-dd"),
            closes_at: v.closes_at ? format(new Date(v.closes_at), "yyyy-MM-dd") : "",
          }));

          headers = ["vacancy_id", "title", "department", "location", "job_type", "salary_range", "status", "created_at", "closes_at"];
          filename = `vacancies_${format(new Date(), "yyyy-MM-dd")}`;
          break;
        }

        case "analytics": {
          const { data: apps } = await supabase
            .from("applications")
            .select("status, applied_at, vacancy:vacancies(department)")
            .gte("applied_at", dateFrom)
            .lte("applied_at", dateTo);

          const statusCounts = (apps || []).reduce((acc: any, app: any) => {
            acc[app.status] = (acc[app.status] || 0) + 1;
            return acc;
          }, {});

          const deptCounts = (apps || []).reduce((acc: any, app: any) => {
            const dept = (app.vacancy as any)?.department || "Unknown";
            acc[dept] = (acc[dept] || 0) + 1;
            return acc;
          }, {});

          data = [
            { metric: "Total Applications", value: apps?.length || 0 },
            { metric: "Pending", value: statusCounts.pending || 0 },
            { metric: "Reviewing", value: statusCounts.reviewing || 0 },
            { metric: "Interview", value: statusCounts.interview || 0 },
            { metric: "Offer", value: statusCounts.offer || 0 },
            { metric: "Hired", value: statusCounts.hired || 0 },
            { metric: "Rejected", value: statusCounts.rejected || 0 },
            { metric: "Conversion Rate", value: `${Math.round(((statusCounts.hired || 0) / (apps?.length || 1)) * 100)}%` },
            { metric: "---", value: "---" },
            ...Object.entries(deptCounts).map(([dept, count]) => ({
              metric: `Applications - ${dept}`,
              value: count,
            })),
          ];

          headers = ["metric", "value"];
          filename = `analytics_report_${format(new Date(), "yyyy-MM-dd")}`;
          break;
        }
      }

      if (exportFormat === "csv") {
        const csv = convertToCSV(data, headers);
        downloadFile(csv, `${filename}.csv`, "text/csv");
      } else {
        const json = JSON.stringify(data, null, 2);
        downloadFile(json, `${filename}.json`, "application/json");
      }

      toast.success(`${exportType} exported successfully!`);
      setIsOpen(false);
    } catch (error) {
      console.error("Export error:", error);
      toast.error("Failed to export data");
    } finally {
      setIsExporting(false);
    }
  };

  const selectedOption = EXPORT_OPTIONS.find((o) => o.type === exportType);

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        <Button variant="outline">
          <Download className="w-4 h-4 mr-2" />
          Export Data
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Download className="w-5 h-5 text-primary" />
            Export Data
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-6 mt-4">
          {/* Export Type Selection */}
          <div>
            <Label className="text-sm font-medium mb-3 block">What to export</Label>
            <div className="grid grid-cols-2 gap-2">
              {EXPORT_OPTIONS.map((option) => {
                const Icon = option.icon;
                return (
                  <div
                    key={option.type}
                    onClick={() => setExportType(option.type)}
                    className={`p-3 border rounded-xl cursor-pointer transition-all ${
                      exportType === option.type
                        ? "border-primary bg-primary/5"
                        : "border-border/50 hover:border-primary/50"
                    }`}
                  >
                    <div className="flex items-center gap-2 mb-1">
                      <Icon className={`w-4 h-4 ${exportType === option.type ? "text-primary" : "text-muted-foreground"}`} />
                      <span className="font-medium text-foreground">{option.label}</span>
                    </div>
                    <p className="text-xs text-muted-foreground">{option.description}</p>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Date Range */}
          <div>
            <Label className="text-sm font-medium mb-2 block">Date Range</Label>
            <div className="flex gap-2">
              <Popover>
                <PopoverTrigger asChild>
                  <Button variant="outline" className="flex-1 justify-start">
                    <CalendarIcon className="w-4 h-4 mr-2" />
                    {format(dateRange.from, "MMM d, yyyy")}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <Calendar
                    mode="single"
                    selected={dateRange.from}
                    onSelect={(date) => date && setDateRange((prev) => ({ ...prev, from: date }))}
                    initialFocus
                  />
                </PopoverContent>
              </Popover>
              <span className="flex items-center text-muted-foreground">to</span>
              <Popover>
                <PopoverTrigger asChild>
                  <Button variant="outline" className="flex-1 justify-start">
                    <CalendarIcon className="w-4 h-4 mr-2" />
                    {format(dateRange.to, "MMM d, yyyy")}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <Calendar
                    mode="single"
                    selected={dateRange.to}
                    onSelect={(date) => date && setDateRange((prev) => ({ ...prev, to: date }))}
                    initialFocus
                  />
                </PopoverContent>
              </Popover>
            </div>
          </div>

          {/* Format Selection */}
          <div>
            <Label className="text-sm font-medium mb-2 block">Export Format</Label>
            <div className="flex gap-2">
              <Button
                variant={exportFormat === "csv" ? "default" : "outline"}
                className="flex-1"
                onClick={() => setExportFormat("csv")}
              >
                <FileSpreadsheet className="w-4 h-4 mr-2" />
                CSV
              </Button>
              <Button
                variant={exportFormat === "json" ? "default" : "outline"}
                className="flex-1"
                onClick={() => setExportFormat("json")}
              >
                <FileText className="w-4 h-4 mr-2" />
                JSON
              </Button>
            </div>
          </div>

          {/* Privacy Options */}
          {(exportType === "applications" || exportType === "candidates") && (
            <div>
              <Label className="text-sm font-medium mb-2 block">Include in export</Label>
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <Checkbox
                    id="contact"
                    checked={includeOptions.contact_info}
                    onCheckedChange={(checked) =>
                      setIncludeOptions((prev) => ({ ...prev, contact_info: !!checked }))
                    }
                  />
                  <label htmlFor="contact" className="text-sm">
                    Contact information (email, phone)
                  </label>
                </div>
                {exportType === "applications" && (
                  <>
                    <div className="flex items-center gap-2">
                      <Checkbox
                        id="details"
                        checked={includeOptions.application_details}
                        onCheckedChange={(checked) =>
                          setIncludeOptions((prev) => ({ ...prev, application_details: !!checked }))
                        }
                      />
                      <label htmlFor="details" className="text-sm">
                        Application details (cover letter)
                      </label>
                    </div>
                    <div className="flex items-center gap-2">
                      <Checkbox
                        id="notes"
                        checked={includeOptions.notes}
                        onCheckedChange={(checked) =>
                          setIncludeOptions((prev) => ({ ...prev, notes: !!checked }))
                        }
                      />
                      <label htmlFor="notes" className="text-sm">
                        Internal notes
                      </label>
                    </div>
                  </>
                )}
              </div>
            </div>
          )}

          {/* Export Button */}
          <Button
            className="w-full"
            onClick={handleExport}
            disabled={isExporting}
          >
            {isExporting ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Exporting...
              </>
            ) : (
              <>
                <Download className="w-4 h-4 mr-2" />
                Export {selectedOption?.label}
              </>
            )}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
