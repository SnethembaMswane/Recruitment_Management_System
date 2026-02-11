import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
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
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Mail,
  Plus,
  Pencil,
  Trash2,
  Eye,
  Save,
  Loader2,
  FileText,
  Copy,
} from "lucide-react";
import { toast } from "sonner";
import { format } from "date-fns";
import DOMPurify from "dompurify";

type EmailTemplate = {
  id: string;
  name: string;
  subject: string;
  html_content: string;
  template_type: string;
  created_at: string;
  updated_at: string;
};

const TEMPLATE_VARIABLES = [
  { key: "{{candidateName}}", description: "Candidate's full name" },
  { key: "{{vacancyTitle}}", description: "Position title" },
  { key: "{{interviewDate}}", description: "Interview date" },
  { key: "{{interviewTime}}", description: "Interview time" },
  { key: "{{meetingLink}}", description: "Meeting URL" },
  { key: "{{companyName}}", description: "Company name" },
];

const DEFAULT_TEMPLATES = [
  {
    name: "Application Received",
    type: "application_received",
    subject: "Application Received - {{vacancyTitle}}",
    html: `<h2>Thank you for applying, {{candidateName}}!</h2>
<p>We've received your application for <strong>{{vacancyTitle}}</strong>.</p>
<p>Our team will review your application and get back to you soon.</p>
<p>Best regards,<br>{{companyName}} Team</p>`,
  },
  {
    name: "Interview Invitation",
    type: "interview_scheduled",
    subject: "Interview Scheduled - {{vacancyTitle}}",
    html: `<h2>Interview Scheduled!</h2>
<p>Hi {{candidateName}},</p>
<p>Your interview for <strong>{{vacancyTitle}}</strong> has been scheduled.</p>
<p><strong>Date:</strong> {{interviewDate}}<br>
<strong>Time:</strong> {{interviewTime}}</p>
<p>{{meetingLink}}</p>
<p>Good luck!</p>`,
  },
  {
    name: "Offer Letter",
    type: "offer",
    subject: "🎉 Congratulations - Job Offer",
    html: `<h2>Congratulations, {{candidateName}}!</h2>
<p>We're thrilled to extend you an offer for the <strong>{{vacancyTitle}}</strong> position.</p>
<p>Please review the attached offer details and let us know your decision.</p>
<p>Welcome to the team!</p>`,
  },
];

export function EmailTemplateEditor() {
  const [templates, setTemplates] = useState<EmailTemplate[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [editingTemplate, setEditingTemplate] = useState<EmailTemplate | null>(null);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [previewMode, setPreviewMode] = useState(false);

  const [formData, setFormData] = useState({
    name: "",
    subject: "",
    html_content: "",
    template_type: "custom",
  });

  useEffect(() => {
    fetchTemplates();
  }, []);

  const fetchTemplates = async () => {
    try {
      const { data, error } = await supabase
        .from("email_templates")
        .select("*")
        .order("created_at", { ascending: false });

      if (error) throw error;
      setTemplates(data || []);
    } catch (error) {
      console.error("Error fetching templates:", error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSave = async () => {
    if (!formData.name || !formData.subject || !formData.html_content) {
      toast.error("Please fill in all required fields");
      return;
    }

    setIsSaving(true);
    try {
      if (editingTemplate) {
        const { error } = await supabase
          .from("email_templates")
          .update({
            name: formData.name,
            subject: formData.subject,
            html_content: formData.html_content,
            template_type: formData.template_type,
          })
          .eq("id", editingTemplate.id);

        if (error) throw error;
        toast.success("Template updated successfully");
      } else {
        const { error } = await supabase.from("email_templates").insert({
          name: formData.name,
          subject: formData.subject,
          html_content: formData.html_content,
          template_type: formData.template_type,
        });

        if (error) throw error;
        toast.success("Template created successfully");
      }

      fetchTemplates();
      setIsDialogOpen(false);
      resetForm();
    } catch (error) {
      console.error("Error saving template:", error);
      toast.error("Failed to save template");
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Are you sure you want to delete this template?")) return;

    try {
      const { error } = await supabase
        .from("email_templates")
        .delete()
        .eq("id", id);

      if (error) throw error;
      toast.success("Template deleted");
      fetchTemplates();
    } catch (error) {
      console.error("Error deleting template:", error);
      toast.error("Failed to delete template");
    }
  };

  const handleEdit = (template: EmailTemplate) => {
    setEditingTemplate(template);
    setFormData({
      name: template.name,
      subject: template.subject,
      html_content: template.html_content,
      template_type: template.template_type,
    });
    setIsDialogOpen(true);
  };

  const handleCreateFromDefault = (template: typeof DEFAULT_TEMPLATES[0]) => {
    setEditingTemplate(null);
    setFormData({
      name: template.name,
      subject: template.subject,
      html_content: template.html,
      template_type: template.type,
    });
    setIsDialogOpen(true);
  };

  const resetForm = () => {
    setEditingTemplate(null);
    setFormData({
      name: "",
      subject: "",
      html_content: "",
      template_type: "custom",
    });
    setPreviewMode(false);
  };

  const insertVariable = (variable: string) => {
    setFormData((prev) => ({
      ...prev,
      html_content: prev.html_content + variable,
    }));
  };

  const getPreviewHtml = () => {
    const rawHtml = formData.html_content
      .replace(/{{candidateName}}/g, "John Doe")
      .replace(/{{vacancyTitle}}/g, "Software Engineer")
      .replace(/{{interviewDate}}/g, "January 15, 2026")
      .replace(/{{interviewTime}}/g, "10:00 AM")
      .replace(/{{meetingLink}}/g, '<a href="#">Join Meeting</a>')
      .replace(/{{companyName}}/g, "TalentFlow");
    
    // Sanitize HTML to prevent XSS attacks
    return DOMPurify.sanitize(rawHtml, {
      ALLOWED_TAGS: ['h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'p', 'br', 'strong', 'em', 'u', 'a', 'ul', 'ol', 'li', 'span', 'div', 'table', 'tr', 'td', 'th', 'thead', 'tbody', 'img'],
      ALLOWED_ATTR: ['href', 'src', 'alt', 'style', 'class', 'target'],
      FORBID_TAGS: ['script', 'iframe', 'object', 'embed', 'form', 'input'],
      FORBID_ATTR: ['onerror', 'onload', 'onclick', 'onmouseover', 'onfocus', 'onblur']
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-semibold text-foreground flex items-center gap-2">
            <Mail className="w-5 h-5 text-primary" />
            Email Templates
          </h2>
          <p className="text-sm text-muted-foreground mt-1">
            Create and manage email templates for candidate communications
          </p>
        </div>
        <Dialog open={isDialogOpen} onOpenChange={(open) => {
          setIsDialogOpen(open);
          if (!open) resetForm();
        }}>
          <DialogTrigger asChild>
            <Button>
              <Plus className="w-4 h-4 mr-2" />
              New Template
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>
                {editingTemplate ? "Edit Template" : "Create Email Template"}
              </DialogTitle>
            </DialogHeader>

            <Tabs defaultValue="editor" className="mt-4">
              <TabsList className="grid w-full grid-cols-2">
                <TabsTrigger value="editor">Editor</TabsTrigger>
                <TabsTrigger value="preview">Preview</TabsTrigger>
              </TabsList>

              <TabsContent value="editor" className="space-y-4 mt-4">
                <div className="grid md:grid-cols-2 gap-4">
                  <div>
                    <Label>Template Name</Label>
                    <Input
                      value={formData.name}
                      onChange={(e) =>
                        setFormData((prev) => ({ ...prev, name: e.target.value }))
                      }
                      placeholder="e.g., Welcome Email"
                      className="mt-1.5"
                    />
                  </div>
                  <div>
                    <Label>Template Type</Label>
                    <Select
                      value={formData.template_type}
                      onValueChange={(value) =>
                        setFormData((prev) => ({ ...prev, template_type: value }))
                      }
                    >
                      <SelectTrigger className="mt-1.5">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="custom">Custom</SelectItem>
                        <SelectItem value="application_received">Application Received</SelectItem>
                        <SelectItem value="status_update">Status Update</SelectItem>
                        <SelectItem value="interview_scheduled">Interview Scheduled</SelectItem>
                        <SelectItem value="interview_reminder">Interview Reminder</SelectItem>
                        <SelectItem value="offer">Offer Letter</SelectItem>
                        <SelectItem value="rejection">Rejection</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div>
                  <Label>Subject Line</Label>
                  <Input
                    value={formData.subject}
                    onChange={(e) =>
                      setFormData((prev) => ({ ...prev, subject: e.target.value }))
                    }
                    placeholder="e.g., Application Received - {{vacancyTitle}}"
                    className="mt-1.5"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <Label>Email Body (HTML)</Label>
                    <div className="flex gap-1">
                      {TEMPLATE_VARIABLES.slice(0, 4).map((v) => (
                        <Button
                          key={v.key}
                          variant="outline"
                          size="sm"
                          className="h-7 text-xs"
                          onClick={() => insertVariable(v.key)}
                        >
                          {v.key.replace(/[{}]/g, "")}
                        </Button>
                      ))}
                    </div>
                  </div>
                  <Textarea
                    value={formData.html_content}
                    onChange={(e) =>
                      setFormData((prev) => ({ ...prev, html_content: e.target.value }))
                    }
                    placeholder="Write your email content with HTML..."
                    className="min-h-[300px] font-mono text-sm"
                  />
                </div>

                <div className="bg-muted/50 rounded-lg p-4">
                  <p className="text-sm font-medium mb-2">Available Variables:</p>
                  <div className="flex flex-wrap gap-2">
                    {TEMPLATE_VARIABLES.map((v) => (
                      <Badge
                        key={v.key}
                        variant="secondary"
                        className="cursor-pointer hover:bg-primary/20"
                        onClick={() => insertVariable(v.key)}
                      >
                        <Copy className="w-3 h-3 mr-1" />
                        {v.key} - {v.description}
                      </Badge>
                    ))}
                  </div>
                </div>
              </TabsContent>

              <TabsContent value="preview" className="mt-4">
                <div className="border border-border rounded-lg overflow-hidden">
                  <div className="bg-muted px-4 py-2 border-b border-border">
                    <p className="text-sm">
                      <span className="text-muted-foreground">Subject:</span>{" "}
                      <span className="font-medium">
                        {formData.subject
                          .replace(/{{candidateName}}/g, "John Doe")
                          .replace(/{{vacancyTitle}}/g, "Software Engineer")}
                      </span>
                    </p>
                  </div>
                  <div
                    className="p-6 bg-white prose prose-sm max-w-none"
                    dangerouslySetInnerHTML={{ __html: getPreviewHtml() }}
                  />
                </div>
              </TabsContent>
            </Tabs>

            <div className="flex justify-end gap-3 mt-6">
              <Button variant="outline" onClick={() => setIsDialogOpen(false)}>
                Cancel
              </Button>
              <Button onClick={handleSave} disabled={isSaving}>
                {isSaving ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Saving...
                  </>
                ) : (
                  <>
                    <Save className="w-4 h-4 mr-2" />
                    Save Template
                  </>
                )}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      {/* Quick Start Templates */}
      <div className="bg-card border border-border/50 rounded-xl p-4">
        <p className="text-sm font-medium text-foreground mb-3">Quick Start Templates</p>
        <div className="flex flex-wrap gap-2">
          {DEFAULT_TEMPLATES.map((template) => (
            <Button
              key={template.type}
              variant="outline"
              size="sm"
              onClick={() => handleCreateFromDefault(template)}
            >
              <FileText className="w-4 h-4 mr-1" />
              {template.name}
            </Button>
          ))}
        </div>
      </div>

      {/* Templates List */}
      {isLoading ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="w-6 h-6 animate-spin text-primary" />
        </div>
      ) : templates.length === 0 ? (
        <div className="bg-card border border-border/50 rounded-xl p-12 text-center">
          <Mail className="w-12 h-12 text-muted-foreground/50 mx-auto mb-4" />
          <p className="text-muted-foreground">No templates created yet</p>
          <p className="text-sm text-muted-foreground mt-1">
            Create your first template or use a quick start template above
          </p>
        </div>
      ) : (
        <div className="grid gap-4">
          {templates.map((template) => (
            <div
              key={template.id}
              className="bg-card border border-border/50 rounded-xl p-4 flex items-center justify-between"
            >
              <div className="flex items-center gap-4">
                <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
                  <Mail className="w-5 h-5 text-primary" />
                </div>
                <div>
                  <p className="font-medium text-foreground">{template.name}</p>
                  <p className="text-sm text-muted-foreground">{template.subject}</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Badge variant="secondary">{template.template_type}</Badge>
                <span className="text-sm text-muted-foreground">
                  {format(new Date(template.updated_at), "MMM d, yyyy")}
                </span>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => handleEdit(template)}
                >
                  <Pencil className="w-4 h-4" />
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => handleDelete(template.id)}
                >
                  <Trash2 className="w-4 h-4 text-destructive" />
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
