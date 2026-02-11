import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  FileDown,
  Loader2,
  Search,
  FileText,
  User,
  CheckCircle,
  Download,
} from "lucide-react";
import { toast } from "sonner";
import { useAccessLog } from "@/hooks/useAccessLog";

type Candidate = {
  id: string;
  full_name: string;
  email: string;
  resume_url: string | null;
};

export function BulkResumeExport() {
  const [isOpen, setIsOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [searchQuery, setSearchQuery] = useState("");
  const [exportProgress, setExportProgress] = useState(0);
  const { logAction } = useAccessLog();

  const fetchCandidates = async () => {
    setIsLoading(true);
    const { data, error } = await supabase
      .from("candidates")
      .select("id, full_name, email, resume_url")
      .not("resume_url", "is", null)
      .order("full_name");

    if (error) {
      console.error("Error fetching candidates:", error);
      toast.error("Failed to load candidates");
    } else {
      setCandidates(data || []);
    }
    setIsLoading(false);
  };

  const handleOpenChange = (open: boolean) => {
    setIsOpen(open);
    if (open) {
      fetchCandidates();
      setSelectedIds(new Set());
      setSearchQuery("");
      setExportProgress(0);
    }
  };

  const toggleCandidate = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const toggleAll = () => {
    if (selectedIds.size === filteredCandidates.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(filteredCandidates.map((c) => c.id)));
    }
  };

  const filteredCandidates = candidates.filter(
    (c) =>
      c.full_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.email.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleExport = async () => {
    if (selectedIds.size === 0) {
      toast.error("Please select at least one candidate");
      return;
    }

    setIsExporting(true);
    setExportProgress(0);

    const selectedCandidates = candidates.filter((c) => selectedIds.has(c.id));
    const totalCount = selectedCandidates.length;
    let downloadedCount = 0;

    try {
      for (const candidate of selectedCandidates) {
        if (!candidate.resume_url) continue;

        // Extract the file path from the URL
        const urlParts = candidate.resume_url.split("/");
        const fileName = urlParts[urlParts.length - 1];
        const filePath = `${candidate.id}/${fileName}`;

        // Get signed URL for download
        const { data: signedUrlData, error: signedUrlError } = await supabase.storage
          .from("resumes")
          .createSignedUrl(filePath, 60);

        if (signedUrlError) {
          console.error(`Error getting signed URL for ${candidate.full_name}:`, signedUrlError);
          continue;
        }

        // Download the file
        const response = await fetch(signedUrlData.signedUrl);
        const blob = await response.blob();

        // Create download link
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = `${candidate.full_name.replace(/\s+/g, "_")}_resume${fileName.substring(fileName.lastIndexOf("."))}`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);

        // Log the download
        await logAction("download_resume", `candidate/${candidate.id}`, {
          candidate_name: candidate.full_name,
          bulk_export: true,
        });

        downloadedCount++;
        setExportProgress(Math.round((downloadedCount / totalCount) * 100));

        // Small delay between downloads
        await new Promise((resolve) => setTimeout(resolve, 500));
      }

      toast.success(`Successfully exported ${downloadedCount} resume(s)`);
      setIsOpen(false);
    } catch (error) {
      console.error("Export error:", error);
      toast.error("Failed to export some resumes");
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <Button variant="outline">
          <FileDown className="w-4 h-4 mr-2" />
          Export Resumes
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileDown className="w-5 h-5 text-primary" />
            Bulk Resume Export
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4 mt-4">
          {/* Search */}
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              placeholder="Search candidates..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10"
            />
          </div>

          {/* Select All */}
          <div className="flex items-center justify-between py-2 border-b">
            <div className="flex items-center gap-2">
              <Checkbox
                id="select-all"
                checked={selectedIds.size === filteredCandidates.length && filteredCandidates.length > 0}
                onCheckedChange={toggleAll}
              />
              <Label htmlFor="select-all" className="text-sm font-medium">
                Select All ({filteredCandidates.length})
              </Label>
            </div>
            <Badge variant="secondary">
              {selectedIds.size} selected
            </Badge>
          </div>

          {/* Candidate List */}
          <ScrollArea className="h-[300px]">
            {isLoading ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="w-6 h-6 animate-spin text-primary" />
              </div>
            ) : filteredCandidates.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                <FileText className="w-12 h-12 mx-auto mb-2 opacity-50" />
                <p>No candidates with resumes found</p>
              </div>
            ) : (
              <div className="space-y-2">
                {filteredCandidates.map((candidate) => (
                  <div
                    key={candidate.id}
                    className={`flex items-center gap-3 p-3 rounded-lg cursor-pointer transition-colors ${
                      selectedIds.has(candidate.id)
                        ? "bg-primary/10 border border-primary/20"
                        : "bg-muted/50 hover:bg-muted"
                    }`}
                    onClick={() => toggleCandidate(candidate.id)}
                  >
                    <Checkbox
                      checked={selectedIds.has(candidate.id)}
                      onCheckedChange={() => toggleCandidate(candidate.id)}
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <User className="w-4 h-4 text-muted-foreground" />
                        <span className="font-medium text-sm truncate">
                          {candidate.full_name}
                        </span>
                      </div>
                      <p className="text-xs text-muted-foreground truncate">
                        {candidate.email}
                      </p>
                    </div>
                    {selectedIds.has(candidate.id) && (
                      <CheckCircle className="w-4 h-4 text-primary" />
                    )}
                  </div>
                ))}
              </div>
            )}
          </ScrollArea>

          {/* Export Progress */}
          {isExporting && (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">Exporting...</span>
                <span className="font-medium">{exportProgress}%</span>
              </div>
              <div className="w-full bg-muted rounded-full h-2">
                <div
                  className="bg-primary h-2 rounded-full transition-all duration-300"
                  style={{ width: `${exportProgress}%` }}
                />
              </div>
            </div>
          )}

          {/* Export Button */}
          <Button
            className="w-full"
            onClick={handleExport}
            disabled={isExporting || selectedIds.size === 0}
          >
            {isExporting ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Exporting...
              </>
            ) : (
              <>
                <Download className="w-4 h-4 mr-2" />
                Export {selectedIds.size} Resume(s)
              </>
            )}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
