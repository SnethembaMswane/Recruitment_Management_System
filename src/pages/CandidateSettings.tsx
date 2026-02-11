import { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Header } from "@/components/Header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { NotificationPreferences } from "@/components/NotificationPreferences";
import {
  Loader2,
  User,
  Mail,
  Phone,
  Linkedin,
  FileText,
  Save,
  Upload,
  Check,
  ArrowLeft,
  AlertCircle,
} from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";

// Validation schema
const profileSchema = z.object({
  full_name: z.string().trim().min(1, "Name is required").max(100, "Name must be less than 100 characters"),
  phone: z.string().trim().max(20, "Phone number too long").optional().or(z.literal("")),
  linkedin_url: z.string().trim().url("Invalid LinkedIn URL").optional().or(z.literal("")),
});

type Candidate = {
  id: string;
  full_name: string;
  email: string;
  phone: string | null;
  linkedin_url: string | null;
  resume_url: string | null;
  user_id: string | null;
};

export default function CandidateSettings() {
  const navigate = useNavigate();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [candidate, setCandidate] = useState<Candidate | null>(null);
  const [formData, setFormData] = useState({
    full_name: "",
    phone: "",
    linkedin_url: "",
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [hasChanges, setHasChanges] = useState(false);

  useEffect(() => {
    checkAuthAndFetch();
  }, []);

  const checkAuthAndFetch = async () => {
    const { data: { session } } = await supabase.auth.getSession();
    
    if (!session) {
      navigate("/auth?role=candidate&returnTo=/settings");
      return;
    }

    const { data: candidateData, error } = await supabase
      .from("candidates")
      .select("*")
      .eq("user_id", session.user.id)
      .maybeSingle();

    if (error) {
      console.error("Error fetching candidate:", error);
      toast.error("Failed to load profile");
      setIsLoading(false);
      return;
    }

    if (!candidateData) {
      // Create candidate profile if doesn't exist
      const { data: newCandidate, error: createError } = await supabase
        .from("candidates")
        .insert({
          user_id: session.user.id,
          email: session.user.email || "",
          full_name: session.user.user_metadata?.full_name || "New Candidate",
        })
        .select()
        .single();

      if (createError) {
        console.error("Error creating candidate:", createError);
        toast.error("Failed to create profile");
        setIsLoading(false);
        return;
      }
      setCandidate(newCandidate);
      setFormData({
        full_name: newCandidate.full_name,
        phone: newCandidate.phone || "",
        linkedin_url: newCandidate.linkedin_url || "",
      });
    } else {
      setCandidate(candidateData);
      setFormData({
        full_name: candidateData.full_name,
        phone: candidateData.phone || "",
        linkedin_url: candidateData.linkedin_url || "",
      });
    }
    setIsLoading(false);
  };

  const handleInputChange = (field: string, value: string) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    setHasChanges(true);
    // Clear error when user starts typing
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: "" }));
    }
  };

  const validateForm = () => {
    try {
      profileSchema.parse(formData);
      setErrors({});
      return true;
    } catch (err) {
      if (err instanceof z.ZodError) {
        const newErrors: Record<string, string> = {};
        err.errors.forEach((error) => {
          if (error.path[0]) {
            newErrors[error.path[0] as string] = error.message;
          }
        });
        setErrors(newErrors);
      }
      return false;
    }
  };

  const handleSave = async () => {
    if (!candidate) return;
    if (!validateForm()) return;

    setIsSaving(true);
    try {
      const { error } = await supabase
        .from("candidates")
        .update({
          full_name: formData.full_name.trim(),
          phone: formData.phone.trim() || null,
          linkedin_url: formData.linkedin_url.trim() || null,
        })
        .eq("id", candidate.id);

      if (error) throw error;

      setCandidate((prev) =>
        prev ? { ...prev, ...formData } : prev
      );
      setHasChanges(false);
      toast.success("Profile updated successfully!");
    } catch (error) {
      console.error("Error saving profile:", error);
      toast.error("Failed to save profile");
    } finally {
      setIsSaving(false);
    }
  };

  const handleResumeUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file || !candidate) return;

    // Validate file
    const allowedTypes = ["application/pdf", "application/msword", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"];
    const allowedExtensions = [".pdf", ".doc", ".docx"];
    const maxSize = 5 * 1024 * 1024; // 5MB

    const fileExtension = file.name.toLowerCase().substring(file.name.lastIndexOf("."));
    
    if (!allowedExtensions.includes(fileExtension)) {
      toast.error("Please upload a PDF or Word document");
      return;
    }

    if (!allowedTypes.includes(file.type) && file.type !== "") {
      toast.error("Invalid file type. Please upload a PDF or Word document");
      return;
    }

    if (file.size > maxSize) {
      toast.error("File size must be less than 5MB");
      return;
    }

    if (file.size === 0) {
      toast.error("File appears to be empty");
      return;
    }

    setIsUploading(true);
    try {
      const filePath = `${candidate.id}/${Date.now()}_${file.name}`;
      
      const { error: uploadError } = await supabase.storage
        .from("resumes")
        .upload(filePath, file, {
          cacheControl: "3600",
          upsert: false,
        });

      if (uploadError) throw uploadError;

      // Update candidate with new resume URL
      const { error: updateError } = await supabase
        .from("candidates")
        .update({ resume_url: filePath })
        .eq("id", candidate.id);

      if (updateError) throw updateError;

      setCandidate((prev) =>
        prev ? { ...prev, resume_url: filePath } : prev
      );
      toast.success("Resume uploaded successfully!");
    } catch (error: any) {
      console.error("Error uploading resume:", error);
      toast.error(error.message || "Failed to upload resume");
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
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
      <Header userRole="applicant" onLogout={handleLogout} />

      <main className="container py-8 max-w-3xl">
        <div className="mb-8">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => navigate("/portal")}
            className="mb-4"
          >
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back to Portal
          </Button>
          <h1 className="text-3xl font-bold text-foreground">Account Settings</h1>
          <p className="text-muted-foreground mt-1">
            Manage your profile and preferences
          </p>
        </div>

        <div className="space-y-6">
          {/* Profile Information */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <User className="w-5 h-5 text-primary" />
                Profile Information
              </CardTitle>
              <CardDescription>
                Update your personal details
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="email" className="flex items-center gap-2">
                  <Mail className="w-4 h-4 text-muted-foreground" />
                  Email Address
                </Label>
                <Input
                  id="email"
                  value={candidate?.email || ""}
                  disabled
                  className="bg-muted"
                />
                <p className="text-xs text-muted-foreground">
                  Email cannot be changed. Contact support if you need assistance.
                </p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="full_name" className="flex items-center gap-2">
                  <User className="w-4 h-4 text-muted-foreground" />
                  Full Name
                </Label>
                <Input
                  id="full_name"
                  value={formData.full_name}
                  onChange={(e) => handleInputChange("full_name", e.target.value)}
                  placeholder="Your full name"
                  className={errors.full_name ? "border-destructive" : ""}
                />
                {errors.full_name && (
                  <p className="text-xs text-destructive flex items-center gap-1">
                    <AlertCircle className="w-3 h-3" />
                    {errors.full_name}
                  </p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="phone" className="flex items-center gap-2">
                  <Phone className="w-4 h-4 text-muted-foreground" />
                  Phone Number
                </Label>
                <Input
                  id="phone"
                  value={formData.phone}
                  onChange={(e) => handleInputChange("phone", e.target.value)}
                  placeholder="+1 (555) 123-4567"
                  className={errors.phone ? "border-destructive" : ""}
                />
                {errors.phone && (
                  <p className="text-xs text-destructive flex items-center gap-1">
                    <AlertCircle className="w-3 h-3" />
                    {errors.phone}
                  </p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="linkedin" className="flex items-center gap-2">
                  <Linkedin className="w-4 h-4 text-muted-foreground" />
                  LinkedIn Profile
                </Label>
                <Input
                  id="linkedin"
                  value={formData.linkedin_url}
                  onChange={(e) => handleInputChange("linkedin_url", e.target.value)}
                  placeholder="https://linkedin.com/in/yourprofile"
                  className={errors.linkedin_url ? "border-destructive" : ""}
                />
                {errors.linkedin_url && (
                  <p className="text-xs text-destructive flex items-center gap-1">
                    <AlertCircle className="w-3 h-3" />
                    {errors.linkedin_url}
                  </p>
                )}
              </div>

              <Button
                onClick={handleSave}
                disabled={isSaving || !hasChanges}
                className="w-full"
              >
                {isSaving ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Saving...
                  </>
                ) : hasChanges ? (
                  <>
                    <Save className="w-4 h-4 mr-2" />
                    Save Changes
                  </>
                ) : (
                  <>
                    <Check className="w-4 h-4 mr-2" />
                    Saved
                  </>
                )}
              </Button>
            </CardContent>
          </Card>

          {/* Resume Upload */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <FileText className="w-5 h-5 text-primary" />
                Resume
              </CardTitle>
              <CardDescription>
                Upload or update your resume (PDF or Word, max 5MB)
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {candidate?.resume_url && (
                <div className="flex items-center gap-3 p-3 bg-muted/50 rounded-lg">
                  <FileText className="w-5 h-5 text-primary" />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">
                      Current Resume
                    </p>
                    <p className="text-xs text-muted-foreground truncate">
                      {candidate.resume_url.split("/").pop()}
                    </p>
                  </div>
                  <Check className="w-4 h-4 text-green-600" />
                </div>
              )}

              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                onChange={handleResumeUpload}
                className="hidden"
              />

              <Button
                variant="outline"
                className="w-full"
                onClick={() => fileInputRef.current?.click()}
                disabled={isUploading}
              >
                {isUploading ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Uploading...
                  </>
                ) : (
                  <>
                    <Upload className="w-4 h-4 mr-2" />
                    {candidate?.resume_url ? "Upload New Resume" : "Upload Resume"}
                  </>
                )}
              </Button>
            </CardContent>
          </Card>

          {/* Notification Preferences */}
          <NotificationPreferences />
        </div>
      </main>
    </div>
  );
}
