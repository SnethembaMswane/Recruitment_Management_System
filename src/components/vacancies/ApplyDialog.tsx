import { useState, useRef } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Loader2, CheckCircle, Upload, FileText, X } from "lucide-react";

const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5MB
const ACCEPTED_FILE_TYPES = [
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
];
const ACCEPTED_EXTENSIONS = [".pdf", ".doc", ".docx"];

const getFileExtension = (filename: string): string => {
  return filename.toLowerCase().slice(filename.lastIndexOf('.'));
};

const applicationSchema = z.object({
  full_name: z.string().min(2, "Name must be at least 2 characters"),
  email: z.string().email("Please enter a valid email"),
  phone: z.string().optional(),
  linkedin_url: z.string().url("Please enter a valid URL").optional().or(z.literal("")),
  cover_letter: z.string().min(50, "Cover letter must be at least 50 characters"),
});

type ApplicationFormValues = z.infer<typeof applicationSchema>;

type ApplyDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  vacancyId: string;
  vacancyTitle: string;
};

export function ApplyDialog({
  open,
  onOpenChange,
  vacancyId,
  vacancyTitle,
}: ApplyDialogProps) {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [resumeFile, setResumeFile] = useState<File | null>(null);
  const [isUploadingResume, setIsUploadingResume] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const form = useForm<ApplicationFormValues>({
    resolver: zodResolver(applicationSchema),
    defaultValues: {
      full_name: "",
      email: "",
      phone: "",
      linkedin_url: "",
      cover_letter: "",
    },
  });

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Check file extension
    const extension = getFileExtension(file.name);
    if (!ACCEPTED_EXTENSIONS.includes(extension)) {
      toast.error("Invalid file type. Please upload a PDF or Word document (.pdf, .doc, .docx)");
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }

    // Check MIME type
    if (!ACCEPTED_FILE_TYPES.includes(file.type) && file.type !== "") {
      toast.error("Invalid file format. Please upload a valid PDF or Word document");
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }

    // Check file size
    if (file.size > MAX_FILE_SIZE) {
      toast.error("File too large. Maximum size is 5MB");
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }

    // Check minimum file size (to detect empty files)
    if (file.size < 1024) { // Less than 1KB
      toast.error("File appears to be empty or corrupted");
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }

    setResumeFile(file);
    toast.success(`Resume "${file.name}" selected successfully`);
  };

  const removeFile = () => {
    setResumeFile(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const uploadResume = async (candidateId: string): Promise<string | null> => {
    if (!resumeFile) return null;

    setIsUploadingResume(true);
    try {
      const fileExt = resumeFile.name.split(".").pop();
      // Store only the file path, not the full URL - signed URLs will be generated on-demand
      const filePath = `${candidateId}/${Date.now()}.${fileExt}`;

      const { error: uploadError } = await supabase.storage
        .from("resumes")
        .upload(filePath, resumeFile, {
          cacheControl: "3600",
          upsert: false,
        });

      if (uploadError) throw uploadError;

      // Return only the file path - signed URLs will be generated when viewing
      return filePath;
    } catch (error) {
      console.error("Error uploading resume:", error);
      return null;
    } finally {
      setIsUploadingResume(false);
    }
  };

  const onSubmit = async (values: ApplicationFormValues) => {
    setIsSubmitting(true);
    try {
      // First, create or get candidate
      const { data: existingCandidate } = await supabase
        .from("candidates")
        .select("id, resume_url")
        .eq("email", values.email)
        .maybeSingle();

      let candidateId: string;
      let resumeUrl: string | null = null;

      if (existingCandidate) {
        candidateId = existingCandidate.id;
        
        // Upload resume if provided
        if (resumeFile) {
          resumeUrl = await uploadResume(candidateId);
        }

        // Update candidate info
        await supabase
          .from("candidates")
          .update({
            full_name: values.full_name,
            phone: values.phone || null,
            linkedin_url: values.linkedin_url || null,
            ...(resumeUrl && { resume_url: resumeUrl }),
          })
          .eq("id", candidateId);
      } else {
        // Create new candidate first to get ID
        const { data: newCandidate, error: candidateError } = await supabase
          .from("candidates")
          .insert({
            full_name: values.full_name,
            email: values.email,
            phone: values.phone || null,
            linkedin_url: values.linkedin_url || null,
          })
          .select("id")
          .single();

        if (candidateError) throw candidateError;
        candidateId = newCandidate.id;

        // Upload resume if provided
        if (resumeFile) {
          resumeUrl = await uploadResume(candidateId);
          if (resumeUrl) {
            await supabase
              .from("candidates")
              .update({ resume_url: resumeUrl })
              .eq("id", candidateId);
          }
        }
      }

      // Check if already applied
      const { data: existingApp } = await supabase
        .from("applications")
        .select("id")
        .eq("candidate_id", candidateId)
        .eq("vacancy_id", vacancyId)
        .maybeSingle();

      if (existingApp) {
        toast.error("You have already applied to this position");
        setIsSubmitting(false);
        return;
      }

      // Create application
      const { data: newApp, error: appError } = await supabase.from("applications").insert({
        vacancy_id: vacancyId,
        candidate_id: candidateId,
        cover_letter: values.cover_letter,
        status: "pending",
      }).select("id").single();

      if (appError) throw appError;

      // Create application event
      await supabase.from("application_events").insert({
        application_id: newApp.id,
        event_type: "application_submitted",
        description: "Application submitted",
      });

      // Send confirmation email
      try {
        await supabase.functions.invoke("send-notification", {
          body: {
            type: "application_received",
            to: values.email,
            candidateName: values.full_name,
            vacancyTitle,
            applicationId: newApp.id,
          },
        });
      } catch (emailError) {
        console.error("Failed to send confirmation email:", emailError);
      }

      setIsSuccess(true);
      toast.success("Application submitted successfully!");
    } catch (error) {
      console.error("Error submitting application:", error);
      toast.error("Failed to submit application. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleClose = () => {
    if (!isSubmitting) {
      onOpenChange(false);
      // Reset after animation
      setTimeout(() => {
        setIsSuccess(false);
        setResumeFile(null);
        form.reset();
      }, 300);
    }
  };

  if (isSuccess) {
    return (
      <Dialog open={open} onOpenChange={handleClose}>
        <DialogContent className="max-w-md">
          <div className="text-center py-8">
            <div className="w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-4">
              <CheckCircle className="w-8 h-8 text-primary" />
            </div>
            <h2 className="text-xl font-semibold text-foreground mb-2">
              Application Submitted!
            </h2>
            <p className="text-muted-foreground mb-6">
              Thank you for applying to <strong>{vacancyTitle}</strong>. Our HR team
              will review your application and get back to you soon.
            </p>
            <Button onClick={handleClose}>Close</Button>
          </div>
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-xl">Apply for {vacancyTitle}</DialogTitle>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-5 mt-4">
            <FormField
              control={form.control}
              name="full_name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Full Name *</FormLabel>
                  <FormControl>
                    <Input placeholder="John Doe" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="grid md:grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="email"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Email *</FormLabel>
                    <FormControl>
                      <Input type="email" placeholder="john@example.com" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="phone"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Phone (optional)</FormLabel>
                    <FormControl>
                      <Input type="tel" placeholder="+1 (555) 123-4567" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <FormField
              control={form.control}
              name="linkedin_url"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>LinkedIn Profile (optional)</FormLabel>
                  <FormControl>
                    <Input
                      type="url"
                      placeholder="https://linkedin.com/in/yourprofile"
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* Resume Upload */}
            <div className="space-y-2">
              <FormLabel>Resume/CV (optional)</FormLabel>
              <div className="border-2 border-dashed border-border rounded-lg p-4">
                {resumeFile ? (
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <FileText className="w-5 h-5 text-primary" />
                      <div>
                        <p className="text-sm font-medium">{resumeFile.name}</p>
                        <p className="text-xs text-muted-foreground">
                          {(resumeFile.size / 1024 / 1024).toFixed(2)} MB
                        </p>
                      </div>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={removeFile}
                    >
                      <X className="w-4 h-4" />
                    </Button>
                  </div>
                ) : (
                  <label className="flex flex-col items-center cursor-pointer py-4">
                    <Upload className="w-8 h-8 text-muted-foreground mb-2" />
                    <span className="text-sm text-muted-foreground">
                      Click to upload your resume
                    </span>
                    <span className="text-xs text-muted-foreground mt-1">
                      PDF or Word document, max 5MB
                    </span>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".pdf,.doc,.docx"
                      onChange={handleFileChange}
                      className="hidden"
                    />
                  </label>
                )}
              </div>
            </div>

            <FormField
              control={form.control}
              name="cover_letter"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Cover Letter *</FormLabel>
                  <FormControl>
                    <Textarea
                      placeholder="Tell us why you're interested in this role and what makes you a great fit..."
                      className="min-h-[150px]"
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="flex justify-end gap-3 pt-4">
              <Button
                type="button"
                variant="outline"
                onClick={handleClose}
                disabled={isSubmitting}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Submitting...
                  </>
                ) : (
                  "Submit Application"
                )}
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
