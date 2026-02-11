import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Download, Loader2 } from "lucide-react";
import { toast } from "sonner";

type ResumeDownloadButtonProps = {
  resumePath: string;
};

export function ResumeDownloadButton({ resumePath }: ResumeDownloadButtonProps) {
  const [isLoading, setIsLoading] = useState(false);

  const handleDownload = async () => {
    setIsLoading(true);
    try {
      // Generate a signed URL with 1 hour expiration for secure access
      const { data, error } = await supabase.storage
        .from("resumes")
        .createSignedUrl(resumePath, 3600); // 1 hour expiration

      if (error) {
        console.error("Error generating signed URL:", error);
        toast.error("Failed to access resume. Please try again.");
        return;
      }

      if (data?.signedUrl) {
        // Open the signed URL in a new tab
        window.open(data.signedUrl, "_blank", "noopener,noreferrer");
      }
    } catch (error) {
      console.error("Error downloading resume:", error);
      toast.error("Failed to download resume");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div>
      <Label className="text-muted-foreground text-sm">Resume</Label>
      <Button
        variant="ghost"
        className="mt-2 inline-flex items-center gap-2 px-4 py-2 bg-primary/10 text-primary rounded-lg hover:bg-primary/20 transition-colors"
        onClick={handleDownload}
        disabled={isLoading}
      >
        {isLoading ? (
          <Loader2 className="w-4 h-4 animate-spin" />
        ) : (
          <Download className="w-4 h-4" />
        )}
        Download Resume
      </Button>
    </div>
  );
}
